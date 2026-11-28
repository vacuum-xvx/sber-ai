from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints


def clean_text(value: object) -> object:
    if isinstance(value, str):
        if "\x00" in value:
            raise ValueError("NUL characters are not supported")
        return value.strip()
    return value


Subject = Literal["math", "physics", "cs"]
Title = Annotated[
    str, BeforeValidator(clean_text), StringConstraints(min_length=1, max_length=120)
]
StudyGoal = Annotated[
    str, BeforeValidator(clean_text), StringConstraints(max_length=1000)
]
StudentText = Annotated[
    str, BeforeValidator(clean_text), StringConstraints(min_length=1, max_length=2000)
]
Plan = Annotated[list[Title], Field(max_length=30)]
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_BASE64_LENGTH = 4 * ((MAX_FILE_BYTES + 2) // 3)
MAX_UPLOAD_REQUEST_BYTES = MAX_BASE64_LENGTH + 16 * 1024
MAX_TURNS = 100


class LearningInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Material(LearningInput):
    content_type: Literal[
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "image/jpeg",
        "image/png",
    ]
    data: str = Field(min_length=4, max_length=MAX_BASE64_LENGTH)


class CourseCreate(LearningInput):
    subject: Subject
    title: Title
    material: Material | None = None


class CoursePlanUpdate(LearningInput):
    topics: Plan
    revision: int = Field(ge=0, strict=True)


class Course(BaseModel):
    id: UUID
    subject: Subject
    title: Title
    topics: Plan
    revision: int


class PlanDraftRequest(LearningInput):
    subject: Subject
    title: Title
    goal: StudyGoal = ""
    material: Material | None = None


class PlanDraft(BaseModel):
    topics: Plan


class PlanTopic(LearningInput):
    course_id: UUID
    index: int = Field(ge=0, lt=30, strict=True)
    revision: int = Field(ge=0, strict=True)


class TopicDialogueStart(LearningInput):
    subject: Subject
    title: Title | None = None
    material: Material | None = None
    course_topic: PlanTopic | None = None
    client_request_id: UUID


class TopicTurn(LearningInput):
    text: StudentText
    revision: int = Field(ge=0, strict=True)
    client_request_id: UUID


class TopicMessage(BaseModel):
    role: Literal["student", "tutor"]
    text: str


class TopicDialogueSummary(BaseModel):
    status: Literal["active", "completed"] = "active"
    id: UUID
    subject: Subject
    title: str
    course_id: UUID | None


class TopicDialogue(TopicDialogueSummary):
    revision: int
    messages: list[TopicMessage]
