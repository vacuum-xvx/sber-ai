from uuid import UUID

from pydantic import Field, model_validator

from . import ContractModel, HintLevel, MessageText, Revision
from .enums import ConceptId, ConceptStatus, LearningPhase, SessionStatus
from .evidence import CompletionEvidence
from .task import TaskSpec


class StudentMessage(ContractModel):
    session_id: UUID
    message_id: UUID
    client_message_id: UUID
    message: MessageText


class ConceptProgress(ContractModel):
    concept_id: ConceptId
    status: ConceptStatus = ConceptStatus.UNKNOWN
    evidence_ids: list[UUID] = Field(default_factory=list)


class AssistanceEntry(ContractModel):
    question_id: str
    concept_id: ConceptId
    hint_level: HintLevel
    disclosure_tags: list[str]


class SessionState(ContractModel):
    session_id: UUID
    task_id: UUID
    task: TaskSpec
    current_concept: ConceptId = ConceptId.SORTED_ARRAY
    phase: LearningPhase = LearningPhase.DIAGNOSTIC
    status: SessionStatus = SessionStatus.ACTIVE
    hint_level: HintLevel = 0
    attempts_on_concept: int = Field(default=0, ge=0)
    consecutive_no_progress: int = Field(default=0, ge=0)
    concepts: list[ConceptProgress] = Field(
        default_factory=lambda: [ConceptProgress(concept_id=concept) for concept in ConceptId]
    )
    misconceptions: list[str] = Field(default_factory=list)
    question_history: list[str] = Field(default_factory=list)
    assistance_ledger: list[AssistanceEntry] = Field(default_factory=list)
    recent_student_messages: list[StudentMessage] = Field(default_factory=list)
    code_draft: str = ""
    verified_stages: dict[str, dict[str, UUID]] = Field(default_factory=dict)
    stage_evidence: dict[str, UUID] = Field(default_factory=dict)
    completion_evidence: CompletionEvidence | None = None
    revision: Revision = 0

    @model_validator(mode="after")
    def validate_identity(self) -> "SessionState":
        if self.task_id != self.task.task_id:
            raise ValueError("task_id must match the session task")
        if any(message.session_id != self.session_id for message in self.recent_student_messages):
            raise ValueError("student messages must belong to this session")
        return self
