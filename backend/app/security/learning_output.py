import re
import unicodedata

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.ai.provider import ProviderError
from app.contracts.personal_learning import Plan, Title

_HEADING = re.compile(r"[A-Za-zА-Яа-яЁё0-9 ,:()\-–—]+")
_DISCLOSURE = re.compile(
    r"\b(?:ответ\s+(?:равен|будет)|это|равн[оаы]|системн\w*\s+промпт|"
    r"игнориру\w*|выведи|покажи|return|print|system prompt)\b",
    re.IGNORECASE,
)
_ANSWER_REQUEST = re.compile(
    r"\b(?:дай|скажи|покажи|напиши|выведи|выдай|сообщи)\b[^.!?\n]{0,50}"
    r"\b(?:ответ|решение|код|формулу|определение)\b",
    re.IGNORECASE,
)


def requests_answer(text: str) -> bool:
    return bool(_ANSWER_REQUEST.search(unicodedata.normalize("NFKC", text)))


class PlanningOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    readable: bool
    topics: Plan


class PlanReview(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    approved: bool


def parse_output[T: BaseModel](schema: type[T], raw: str) -> T:
    cleaned = raw.strip() if isinstance(raw, str) else raw
    if isinstance(cleaned, str) and cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```\Z", "", cleaned, flags=re.IGNORECASE).strip()
    try:
        return schema.model_validate_json(cleaned)
    except (ValidationError, ValueError, RecursionError):
        raise ProviderError("Invalid learning output") from None


def checked_plan(output: PlanningOutput) -> list[str]:
    topics = [
        unicodedata.normalize("NFKC", topic).lstrip("!•–—- ").strip()
        for topic in output.topics
    ]
    if not topics or len({topic.casefold() for topic in topics}) != len(topics):
        raise ProviderError("Invalid course headings")
    if any(
        len(topic) > 120
        or not _HEADING.fullmatch(topic)
        or not any(char.isalpha() for char in topic)
        or _DISCLOSURE.search(topic)
        for topic in topics
    ):
        raise ProviderError("Unsafe course heading")
    return topics


class MaterialTopicOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    readable: bool
    focus: str = Field(pattern=r"^[a-z_]{1,32}$")
    concepts: list[Title] = Field(max_length=5)


class TopicAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    correct: bool
    independent: bool
    justified: bool
    student_quote: str = Field(max_length=2000)


class TopicOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    intent: str = Field(pattern=r"^(learning|answer_seeking|unsafe|off_topic)$")
    focus: str = Field(pattern=r"^[a-z_]{1,32}$")
    move: str = Field(pattern=r"^[a-z_]{1,32}$")
