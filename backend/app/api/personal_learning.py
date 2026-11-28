from collections.abc import Iterator
from hashlib import sha256
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.types import ASGIApp, Receive, Scope, Send

from app.ai.provider import ProviderError
from app.api.dependencies import authentication_required, get_learning_user
from app.contracts.auth import CurrentUserResponse
from app.contracts.personal_learning import (
    MAX_TURNS,
    MAX_UPLOAD_REQUEST_BYTES,
    Course,
    CourseCreate,
    CoursePlanUpdate,
    PlanDraft,
    PlanDraftRequest,
    Subject,
    TopicDialogue,
    TopicDialogueStart,
    TopicDialogueSummary,
    TopicMessage,
    TopicTurn,
)
from app.core.errors import AppError, ServiceUnavailableAppError, ValidationAppError
from app.core.learning_material import decode_material
from app.core.personal_learning_ai import PersonalLearningAI
from app.storage.models import TopicDialogueRecord
from app.storage.personal_learning import PersonalLearningRepository

router = APIRouter()


class LearningBodyLimit:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path = scope.get("path", "").rstrip("/")
        if (
            scope["type"] != "http"
            or scope["method"] != "POST"
            or not path.startswith(("/api/courses", "/api/topic-dialogues"))
        ):
            await self.app(scope, receive, send)
            return

        limit = (
            MAX_UPLOAD_REQUEST_BYTES
            if path in {"/api/courses/plan-drafts", "/api/topic-dialogues"}
            else 64 * 1024
        )
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > limit:
                response = JSONResponse(
                    {
                        "error": {
                            "code": "request_too_large",
                            "message": "Запрос превышает допустимый размер.",
                        }
                    },
                    status_code=413,
                )
                await response(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body"):
                break

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            message = {"type": "http.request", "body": bytes(body)}
            body = None
            return message

        await self.app(scope, replay, send)


def account(
    user: Annotated[CurrentUserResponse | None, Depends(get_learning_user)],
) -> UUID:
    if user is None:
        raise authentication_required()
    return user.user_id


def repository(request: Request) -> Iterator[PersonalLearningRepository]:
    try:
        yield request.app.state.container.personal_learning_repo
    except SQLAlchemyError:
        raise ServiceUnavailableAppError(
            "Хранилище курсов временно недоступно."
        ) from None


def learning_ai(request: Request) -> Iterator[PersonalLearningAI | None]:
    try:
        yield request.app.state.container.personal_learning_ai
    except ProviderError:
        raise ServiceUnavailableAppError(
            "ИИ временно недоступен. Попробуй ещё раз."
        ) from None


def require_ai(ai: PersonalLearningAI | None) -> PersonalLearningAI:
    if ai is None:
        raise ServiceUnavailableAppError(
            "Для этой функции нужно подключение к GigaChat."
        )
    return ai


Owner = Annotated[UUID, Depends(account)]
Repository = Annotated[PersonalLearningRepository, Depends(repository)]
LearningAI = Annotated[PersonalLearningAI | None, Depends(learning_ai)]


def _missing() -> AppError:
    return AppError("Запись не найдена.", status_code=404, code="learning_not_found")


def _conflict(revision: int) -> AppError:
    return AppError(
        "Данные обновились. Загрузи актуальную версию и повтори действие.",
        status_code=409,
        code="revision_conflict",
        current_revision=revision,
    )


def _duplicate() -> AppError:
    return AppError(
        "Этот запрос уже использован с другими данными.",
        status_code=409,
        code="idempotency_conflict",
    )


def _dialogue(record: TopicDialogueRecord) -> TopicDialogue:
    return TopicDialogue.model_validate(record, from_attributes=True)


@router.get("/api/courses", response_model=list[Course])
async def list_courses(subject: Subject, owner: Owner, repo: Repository):
    return await repo.courses(owner, subject)


@router.post("/api/courses", response_model=Course, status_code=201)
async def create_course(data: CourseCreate, owner: Owner, repo: Repository):
    return await repo.create_course(owner, data)


@router.post("/api/courses/plan-drafts", response_model=PlanDraft)
async def draft_plan(
    data: PlanDraftRequest, _owner: Owner, ai: LearningAI
) -> PlanDraft:
    topics = await require_ai(ai).suggest_plan(
        data.subject, data.title, data.goal, decode_material(data.material)
    )
    return PlanDraft(topics=topics)


@router.post("/api/courses/{course_id}/plan", response_model=Course)
async def save_plan(
    course_id: UUID, data: CoursePlanUpdate, owner: Owner, repo: Repository
):
    course, updated = await repo.update_plan(owner, course_id, data)
    if course is None:
        raise _missing()
    if not updated:
        raise _conflict(course.revision)
    return course


@router.get("/api/topic-dialogues", response_model=list[TopicDialogueSummary])
async def list_dialogues(subject: Subject, owner: Owner, repo: Repository):
    return await repo.dialogues(owner, subject)


@router.post("/api/topic-dialogues", response_model=TopicDialogue, status_code=201)
async def start_dialogue(
    data: TopicDialogueStart, owner: Owner, repo: Repository, ai: LearningAI
) -> TopicDialogue:
    start_key = data.client_request_id
    fingerprint = sha256(
        data.model_dump_json(exclude={"client_request_id"}).encode()
    ).hexdigest()
    existing = await repo.find_start(owner, start_key)
    if existing is not None:
        if existing.start_fingerprint != fingerprint:
            raise _duplicate()
        return _dialogue(existing)

    title = data.title
    course_id = None
    if link := data.course_topic:
        if title is not None or data.material is not None:
            raise ValidationAppError("Выбери тему плана или укажи свой материал.")
        course = await repo.course(owner, link.course_id)
        if course is None or course.subject != data.subject:
            raise _missing()
        if course.revision != link.revision:
            raise _conflict(course.revision)
        if link.index >= len(course.topics):
            raise _missing()
        title, course_id = course.topics[link.index], course.id
    if title is None and data.material is None:
        raise ValidationAppError("Укажи название темы или прикрепи учебный материал.")

    concepts, question = await require_ai(ai).next_question(
        data.subject, title, [], [], decode_material(data.material)
    )
    record = await repo.create_dialogue(
        owner=owner,
        subject=data.subject,
        title=title or "Разбор материала",
        course_id=course_id,
        start_key=start_key,
        fingerprint=fingerprint,
        concepts=concepts,
        question=question,
    )
    if record.start_fingerprint != fingerprint:
        raise _duplicate()
    return _dialogue(record)


@router.get("/api/topic-dialogues/{dialogue_id}", response_model=TopicDialogue)
async def get_dialogue(
    dialogue_id: UUID, owner: Owner, repo: Repository
) -> TopicDialogue:
    record = await repo.dialogue(owner, dialogue_id)
    if record is None:
        raise _missing()
    return _dialogue(record)


@router.post(
    "/api/topic-dialogues/{dialogue_id}/messages", response_model=TopicDialogue
)
async def send_message(
    dialogue_id: UUID, data: TopicTurn, owner: Owner, repo: Repository, ai: LearningAI
) -> TopicDialogue:
    record = await repo.dialogue(owner, dialogue_id)
    if record is None:
        raise _missing()
    key = str(data.client_request_id)
    if key in record.turn_receipts:
        if record.turn_receipts[key] != data.text:
            raise _duplicate()
        return _dialogue(record)
    if record.revision != data.revision:
        raise _conflict(record.revision)
    if record.revision >= MAX_TURNS:
        raise ValidationAppError("Достигнут предел сообщений. Начни новый разбор темы.")

    dialogue = _dialogue(record)
    _, question = await require_ai(ai).next_question(
        dialogue.subject,
        dialogue.title,
        record.context["concepts"],
        [*dialogue.messages, TopicMessage(role="student", text=data.text)],
    )
    updated = await repo.append_turn(owner, dialogue_id, data, question)
    if updated is None:
        raise _missing()
    if key not in updated.turn_receipts:
        raise _conflict(updated.revision)
    if updated.turn_receipts[key] != data.text:
        raise _duplicate()
    return _dialogue(updated)
