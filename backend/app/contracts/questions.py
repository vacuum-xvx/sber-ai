from . import ContractModel, HintLevel
from .enums import ConceptId


class QuestionSpec(ContractModel):
    id: str
    concept_id: ConceptId
    hint_level: HintLevel
    question_type: str
    template: str
    disclosure_tags: list[str]
