from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from . import ContractModel, HintLevel, MessageText, Revision
from .dialogue import TutorMessage
from .enums import ConceptId, ConceptStatus, SessionStatus
from .task import PublicTaskSpec


class HealthResponse(ContractModel):
    status: Literal["ok"] = "ok"
    service: Literal["aporia-backend"] = "aporia-backend"


class CreateSessionRequest(ContractModel):
    topic_id: str | None = None
    seed: int | None = None


class PostMessageRequest(ContractModel):
    message: MessageText
    client_message_id: UUID


class PublicConcept(ContractModel):
    slot: int = Field(ge=1, le=7)
    concept_id: ConceptId | None = None
    label: str
    status: ConceptStatus


class Progress(ContractModel):
    completed: int = Field(ge=0, le=7)
    total: Literal[2, 7] = 7


class ProgressResponse(ContractModel):
    session_id: UUID
    current_concept: ConceptId | None
    hint_level: HintLevel
    status: SessionStatus
    progress: Progress
    concepts: list[PublicConcept]
    revision: Revision


class SessionResponse(ProgressResponse):
    task: PublicTaskSpec
    first_message: TutorMessage


class SecuritySummary(ContractModel):
    redirected: bool


class MessageResponse(ProgressResponse):
    message_id: UUID
    reply: str
    security: SecuritySummary


class HistoryItem(ContractModel):
    message_id: UUID
    role: Literal["student", "tutor"]
    text: str
    created_at: datetime


class HistoryResponse(ContractModel):
    session_id: UUID
    messages: list[HistoryItem]
    next_cursor: str | None


class ErrorDetail(ContractModel):
    code: str
    message: str
    current_revision: Revision | None = None


class ErrorResponse(ContractModel):
    error: ErrorDetail
