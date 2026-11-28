from uuid import UUID

from . import ContractModel
from .enums import ConceptId, DomainVerdict


class DomainEvidence(ContractModel):
    concept_id: ConceptId
    verdict: DomainVerdict
    evidence_ids: list[UUID]
    reason_code: str


class CompletionEvidence(ContractModel):
    solution_message_id: UUID
    transfer_message_id: UUID
    verified_concepts: list[ConceptId]
