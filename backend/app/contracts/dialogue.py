from uuid import UUID

from . import ContractModel, HintLevel
from .enums import ConceptId
from .session import SessionState


class TutorAction(ContractModel):
    question_id: str
    current_concept: ConceptId
    hint_level: HintLevel
    next_state: SessionState


class SecurityEvent(ContractModel):
    reason_code: str
    redirected: bool


class TutorReply(ContractModel):
    reply: str
    question_id: str
    security: SecurityEvent | None = None


class TurnResult(ContractModel):
    next_state: SessionState
    reply: TutorReply


class TutorMessage(ContractModel):
    message_id: UUID
    reply: str
