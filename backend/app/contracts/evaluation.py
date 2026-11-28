from typing import Annotated

from pydantic import Field

from . import ContractModel
from .enums import AnswerQuality, EvaluationIntent


class Evaluation(ContractModel):
    intent: EvaluationIntent
    answer_quality: AnswerQuality
    misconception: str | None
    confidence: Annotated[float, Field(ge=0, le=1)]
