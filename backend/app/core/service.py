from uuid import UUID, uuid4

from app.ai.provider import StructuredProvider
from app.contracts.api import (
    HistoryResponse,
    MessageResponse,
    PostMessageRequest,
    ProgressResponse,
    SessionResponse,
)
from app.contracts.dialogue import TutorReply
from app.contracts.enums import LearningPhase, SessionStatus
from app.contracts.protocols import Domain, TurnRunner
from app.contracts.session import SessionState, StudentMessage
from app.core.errors import ServiceUnavailableAppError, ValidationAppError
from app.core.projections import (
    CONCEPT_LABELS,
    format_etag,
    parse_if_match,
    project_history_response,
    project_message_response,
    project_progress_response,
    project_session_response,
)
from app.orchestration.catalog import EXERCISES, CatalogRunner, Exercise, catalog_task
from app.storage.errors import (
    IdempotencyConflictError,
    InvalidCursorError,
    RevisionConflictError,
    SessionNotActiveError,
)
from app.storage.repositories import MessageRepository, SessionRepository


class SessionService:
    def __init__(
        self,
        *,
        session_repo: SessionRepository,
        message_repo: MessageRepository,
        domain: Domain | None = None,
        turn_runner: TurnRunner | None = None,
        catalog_provider: StructuredProvider | None = None,
    ) -> None:
        self._session_repo = session_repo
        self._message_repo = message_repo
        self._domain = domain
        self._turn_runner = turn_runner
        self._catalog_provider = catalog_provider
        self._catalog_runner = CatalogRunner(catalog_provider)

    def require_domain(self) -> Domain:
        if self._domain is None:
            raise ServiceUnavailableAppError("Обязательный учебный модуль не подключён")
        return self._domain

    def require_turn_runner(self) -> TurnRunner:
        if self._turn_runner is None:
            raise ServiceUnavailableAppError("Обязательный учебный модуль не подключён")
        return self._turn_runner

    async def create_session(
        self,
        seed: int | None = None,
        *,
        owner_id: UUID | None = None,
        topic_id: str | None = None,
    ) -> tuple[SessionResponse, str]:
        if topic_id in (None, "task-binary-search"):
            task = self.require_domain().generate_task(seed=seed)
            turn_runner = self.require_turn_runner()
        elif topic_id in EXERCISES:
            task = catalog_task(topic_id)
            turn_runner = self._catalog_runner
        else:
            raise ValidationAppError("Неизвестная тема занятия")
        session_id = uuid4()
        initial_state = SessionState(
            session_id=session_id,
            task_id=task.task_id,
            task=task,
            revision=0,
        )

        turn_result = await turn_runner.initialize_session(
            initial_state.model_copy(deep=True)
        )
        persisted_state = turn_result.next_state.model_copy(
            update={
                "session_id": session_id,
                "task_id": task.task_id,
                "revision": 0,
            }
        )

        first_message_id = uuid4()
        first_reply = turn_result.reply.reply
        stored = await self._session_repo.create_session(
            state=persisted_state,
            first_message_id=first_message_id,
            first_message_reply=first_reply,
            owner_id=owner_id,
        )
        response = project_session_response(
            stored.state,
            first_message_id=stored.first_message_id,
            first_message_reply=stored.first_message_reply,
        )
        return response, format_etag(stored.state.revision)

    async def get_session(
        self,
        session_id: UUID,
    ) -> tuple[SessionResponse, str]:
        stored = await self._session_repo.get_session(session_id)
        response = project_session_response(
            stored.state,
            first_message_id=stored.first_message_id,
            first_message_reply=stored.first_message_reply,
        )
        return response, format_etag(stored.state.revision)

    async def get_progress(
        self,
        session_id: UUID,
    ) -> tuple[ProgressResponse, str]:
        stored = await self._session_repo.get_session(session_id)
        response = project_progress_response(stored.state)
        return response, format_etag(stored.state.revision)

    async def get_history(
        self,
        session_id: UUID,
        *,
        cursor: str | None = None,
        limit: int = 50,
    ) -> HistoryResponse:
        try:
            page = await self._message_repo.list_messages(
                session_id,
                cursor=cursor,
                limit=limit,
            )
        except InvalidCursorError as exc:
            raise ValidationAppError("Некорректный курсор пагинации") from exc

        return project_history_response(
            session_id,
            items=page.items,
            next_cursor=page.next_cursor,
        )

    async def post_message(
        self,
        session_id: UUID,
        request: PostMessageRequest,
        *,
        if_match: str | None = None,
    ) -> tuple[MessageResponse, str]:
        expected_if_match = parse_if_match(if_match)
        stored = await self._session_repo.get_session(session_id)

        receipt = await self._session_repo.get_receipt(
            session_id,
            request.client_message_id,
        )
        if receipt is not None:
            if receipt.normalized_message == request.message:
                return (
                    MessageResponse.model_validate(receipt.response_payload),
                    receipt.response_etag,
                )
            raise IdempotencyConflictError(
                session_id,
                request.client_message_id,
            )

        if expected_if_match is not None and expected_if_match != stored.state.revision:
            raise RevisionConflictError(
                stored.state.revision,
                had_if_match=True,
            )

        if stored.state.status != SessionStatus.ACTIVE:
            raise SessionNotActiveError(session_id, stored.state.status)

        turn_runner = (
            self._catalog_runner
            if stored.state.task.public.topic_id in EXERCISES
            else self.require_turn_runner()
        )
        student_msg = StudentMessage(
            session_id=session_id,
            message_id=uuid4(),
            client_message_id=request.client_message_id,
            message=request.message,
        )
        turn_result = await turn_runner.run_turn(
            student_msg,
            stored.state.model_copy(deep=True),
        )

        new_revision = stored.state.revision + 1
        tutor_message_id = uuid4()
        final_state = turn_result.next_state.model_copy(
            update={
                "session_id": session_id,
                "task_id": stored.state.task_id,
                "revision": new_revision,
            }
        )
        final_reply = await self._maybe_enrich_reply(
            previous_state=stored.state,
            final_state=final_state,
            student_text=request.message,
            reply=turn_result.reply,
        )
        response = project_message_response(
            final_state,
            tutor_message_id=tutor_message_id,
            reply=final_reply,
        )
        etag = format_etag(new_revision)

        _, committed_receipt = await self._session_repo.commit_turn(
            session_id=session_id,
            expected_revision=stored.state.revision,
            had_if_match=(expected_if_match is not None),
            student_message=student_msg,
            tutor_message_id=tutor_message_id,
            tutor_reply_text=final_reply.reply,
            next_state=final_state,
            response_payload=response.model_dump(mode="json"),
            response_etag=etag,
        )
        return (
            MessageResponse.model_validate(committed_receipt.response_payload),
            committed_receipt.response_etag,
        )

    async def _maybe_enrich_reply(
        self,
        *,
        previous_state: SessionState,
        final_state: SessionState,
        student_text: str,
        reply: TutorReply,
    ) -> TutorReply:
        generator = getattr(self._catalog_provider, "generate_socratic_reply", None)
        if generator is None or reply.reply.startswith("[MOCK TEST DOUBLE]"):
            return reply
        if (
            final_state.status != SessionStatus.ACTIVE
            or (reply.security is not None and reply.security.redirected)
        ):
            return reply
        entered_transfer = (
            final_state.task.public.topic_id is not None
            and previous_state.phase != LearningPhase.TRANSFER
            and final_state.phase == LearningPhase.TRANSFER
        )
        if entered_transfer:
            return reply

        try:
            page = await self._message_repo.list_messages(
                final_state.session_id,
                limit=10,
            )
            history = [
                {"role": item.role, "text": item.text}
                for item in page.items[-8:]
            ]
        except Exception:
            history = []

        topic_id = final_state.task.public.topic_id
        exercise = EXERCISES.get(topic_id) if topic_id else None
        statement = final_state.task.public.statement
        forbidden: list[str] = []
        if isinstance(exercise, Exercise):
            statement = (
                exercise.transfer
                if final_state.phase == LearningPhase.TRANSFER
                else exercise.statement
            )
            forbidden.extend([str(exercise.answer), str(exercise.transfer_answer)])
        elif exercise is not None and final_state.phase == LearningPhase.TRANSFER:
            statement = exercise.transfer.statement

        concept_label = CONCEPT_LABELS.get(
            final_state.current_concept,
            final_state.current_concept.value,
        )
        array_info = (
            f" Массив: {final_state.task.public.array}, цель: {final_state.task.public.target}."
            if topic_id in (None, "task-binary-search") and final_state.task.public.array
            else ""
        )
        if topic_id in (None, "task-binary-search") and final_state.task.accepted_indices:
            forbidden.extend(str(i) for i in final_state.task.accepted_indices)

        stage_advanced = (
            final_state.current_concept != previous_state.current_concept
            or final_state.phase != previous_state.phase
        )
        if final_state.phase == LearningPhase.VERIFICATION and topic_id in (None, "task-binary-search"):
            advance_note = (
                "Все 7 навыков освоены! Сейчас этап ИТОГОВОЙ ПРОВЕРКИ: похвали ученика и "
                "попроси его назвать конкретный индекс искомого числа в текущем массиве (с нуля) "
                "или явно обосновать, почему его нет.\n"
            )
        elif final_state.phase == LearningPhase.TRANSFER and topic_id in (None, "task-binary-search"):
            advance_note = (
                "Итоговый ответ по массиву принят! Сейчас ПОСЛЕДНИЙ этап (перенос): похвали ученика и "
                "задай контрольный вопрос о том, как алгоритм ведёт себя на пустом массиве или при отсутствии цели.\n"
            )
        elif stage_advanced:
            advance_note = (
                "Ученик ТОЛЬКО ЧТО успешно прошёл предыдущий шаг! Кратко похвали его за верную мысль "
                "(1 предложение) и сразу задай наводящий вопрос по НОВОМУ фокусу.\n"
            )
        else:
            advance_note = ""
        system_prompt = (
            "Ты — Ифи, дружелюбный сократовский AI-тьютор платформы Aporia AI (Сбер.Тьютор).\n"
            f"Текущая задача этой сессии: {statement}{array_info}\n"
            f"Текущий этап: {final_state.phase.value}, фокус: {concept_label}, "
            f"уровень помощи: H{final_state.hint_level}.\n"
            f"{advance_note}"
            f"Опорный педагогический вопрос по текущему фокусу: «{reply.reply}».\n"
            "СТРОГИЕ ПРАВИЛА:\n"
            "1. Отвечай ТОЛЬКО в контексте текущей задачи, фокуса и истории этой сессии.\n"
            "2. В начале ответа кратко и по делу откликнись на то, что только что написал ученик "
            "(поддержи верную мысль или мягко уточни неточность в его словах), а затем задай "
            "ровно один наводящий вопрос (знак ? в конце), ведущий к текущему фокусу.\n"
            "3. В бинарном поиске НИКОГДА не проси считать количество элементов линейно — "
            "веди по границам [left, right], середине и делению пополам.\n"
            "4. Категорически запрещено давать готовый ответ, итоговое число, готовую формулу, "
            "разложение на множители или готовый код.\n"
            "5. Не говори прямо «неправильно» или «ошибка»."
        )
        live_text = await generator(
            system_prompt=system_prompt,
            history=history,
            student_message=student_text,
            fallback_question=reply.reply,
            forbidden_tokens=forbidden,
        )
        return reply.model_copy(update={"reply": live_text})
