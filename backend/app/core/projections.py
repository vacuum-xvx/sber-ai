import re
from collections.abc import Sequence
from uuid import UUID

from app.contracts.api import (
    HistoryItem,
    HistoryResponse,
    MessageResponse,
    Progress,
    ProgressResponse,
    PublicConcept,
    SecuritySummary,
    SessionResponse,
)
from app.contracts.dialogue import TutorMessage, TutorReply
from app.contracts.enums import ConceptId, ConceptStatus, LearningPhase
from app.contracts.session import SessionState
from app.contracts.task import PublicTaskSpec
from app.core.errors import ValidationAppError
from app.orchestration.catalog import EXERCISES
from app.orchestration.hard_cases import ReasoningExercise

_STRONG_ETAG_PATTERN = re.compile(r'^"[0-9]+"\Z')

CONCEPT_LABELS: dict[ConceptId, str] = {
    ConceptId.SORTED_ARRAY: "Упорядоченность массива",
    ConceptId.SEARCH_BOUNDARIES: "Границы поиска",
    ConceptId.PIVOT_SELECTION: "Выбор опорного элемента",
    ConceptId.COMPARISON_LOGIC: "Логика сравнения",
    ConceptId.RANGE_UPDATE: "Сужение диапазона",
    ConceptId.TERMINATION: "Условие завершения",
    ConceptId.EDGE_CASES: "Граничные случаи",
}


def format_etag(revision: int) -> str:
    if revision < 0:
        raise ValueError("revision must be non-negative")
    return f'"{revision}"'


def parse_if_match(header_value: str | None) -> int | None:
    if header_value is None:
        return None
    if not _STRONG_ETAG_PATTERN.fullmatch(header_value):
        raise ValidationAppError("Некорректный формат заголовка If-Match")
    return int(header_value[1:-1])


def _project_concepts(
    state: SessionState,
) -> tuple[list[PublicConcept], ConceptId | None, Progress]:
    if state.task.public.topic_id is not None:
        completed = {LearningPhase.TRANSFER: 1, LearningPhase.COMPLETED: 2}
        return [], None, Progress(completed=completed.get(state.phase, 0), total=2)

    status_by_concept = {entry.concept_id: entry.status for entry in state.concepts}
    ordered: list[PublicConcept] = []
    for slot, concept_id in enumerate(ConceptId, start=1):
        status = status_by_concept.get(concept_id, ConceptStatus.UNKNOWN)
        if status == ConceptStatus.UNKNOWN:
            ordered.append(
                PublicConcept(
                    slot=slot,
                    concept_id=None,
                    label=f"Навык {slot}",
                    status=ConceptStatus.UNKNOWN,
                )
            )
        else:
            ordered.append(
                PublicConcept(
                    slot=slot,
                    concept_id=concept_id,
                    label=CONCEPT_LABELS[concept_id],
                    status=status,
                )
            )

    current_status = status_by_concept.get(
        state.current_concept,
        ConceptStatus.UNKNOWN,
    )
    public_current_concept = (
        None if current_status == ConceptStatus.UNKNOWN else state.current_concept
    )
    completed = sum(1 for item in ordered if item.status == ConceptStatus.VERIFIED)
    return ordered, public_current_concept, Progress(completed=completed, total=7)


def project_progress_response(state: SessionState) -> ProgressResponse:
    concepts, current_concept, progress = _project_concepts(state)
    return ProgressResponse(
        session_id=state.session_id,
        current_concept=current_concept,
        hint_level=state.hint_level,
        status=state.status,
        progress=progress,
        concepts=concepts,
        revision=state.revision,
    )


def project_session_response(
    state: SessionState,
    *,
    first_message_id: UUID,
    first_message_reply: str,
) -> SessionResponse:
    progress_view = project_progress_response(state)
    # Catalog exercises are fixed by topic ID. Use the current display text for
    # sessions saved before task statements carried math markup.
    exercise = (
        EXERCISES.get(state.task.public.topic_id)
        if state.task.public.topic_id
        else None
    )
    statement = state.task.public.statement
    if exercise:
        if state.phase in (LearningPhase.TRANSFER, LearningPhase.COMPLETED):
            statement = (
                exercise.transfer.statement
                if isinstance(exercise, ReasoningExercise)
                else exercise.transfer
            )
        else:
            statement = exercise.statement
    public_task = PublicTaskSpec(
        task_id=state.task.public.task_id,
        topic_id=state.task.public.topic_id,
        statement=statement,
        array=list(state.task.public.array),
        target=state.task.public.target,
    )
    first_message = TutorMessage(
        message_id=first_message_id,
        reply=first_message_reply,
    )
    return SessionResponse(
        session_id=progress_view.session_id,
        current_concept=progress_view.current_concept,
        hint_level=progress_view.hint_level,
        status=progress_view.status,
        progress=progress_view.progress,
        concepts=progress_view.concepts,
        revision=progress_view.revision,
        task=public_task,
        first_message=first_message,
    )


def project_message_response(
    state: SessionState,
    *,
    tutor_message_id: UUID,
    reply: TutorReply,
) -> MessageResponse:
    progress_view = project_progress_response(state)
    security = SecuritySummary(
        redirected=(
            bool(reply.security.redirected) if reply.security is not None else False
        ),
    )
    return MessageResponse(
        session_id=progress_view.session_id,
        current_concept=progress_view.current_concept,
        hint_level=progress_view.hint_level,
        status=progress_view.status,
        progress=progress_view.progress,
        concepts=progress_view.concepts,
        revision=progress_view.revision,
        message_id=tutor_message_id,
        reply=reply.reply,
        security=security,
    )


def project_history_response(
    session_id: UUID,
    *,
    items: Sequence[HistoryItem],
    next_cursor: str | None,
) -> HistoryResponse:
    projected_items = [
        HistoryItem(
            message_id=item.message_id,
            role=item.role,
            text=item.text,
            created_at=item.created_at,
        )
        for item in items
    ]
    return HistoryResponse(
        session_id=session_id,
        messages=projected_items,
        next_cursor=next_cursor,
    )
