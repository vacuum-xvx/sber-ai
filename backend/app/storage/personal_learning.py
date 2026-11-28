from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.contracts.personal_learning import (
    CourseCreate,
    CoursePlanUpdate,
    Subject,
    TopicTurn,
)

from .models import PersonalCourseRecord, TopicDialogueRecord


class PersonalLearningRepository:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def courses(
        self, owner: UUID, subject: Subject
    ) -> list[PersonalCourseRecord]:
        async with self._sessions() as db:
            rows = await db.scalars(
                select(PersonalCourseRecord)
                .filter_by(owner_id=owner, subject=subject)
                .order_by(PersonalCourseRecord.title, PersonalCourseRecord.id)
            )
            return list(rows)

    async def course(self, owner: UUID, course_id: UUID) -> PersonalCourseRecord | None:
        async with self._sessions() as db:
            return await db.scalar(
                select(PersonalCourseRecord).filter_by(owner_id=owner, id=course_id)
            )

    async def create_course(
        self, owner: UUID, data: CourseCreate, topics: list[str]
    ) -> PersonalCourseRecord:
        course = PersonalCourseRecord(
            id=uuid4(),
            owner_id=owner,
            subject=data.subject,
            title=data.title,
            topics=topics,
            revision=0,
        )
        async with self._sessions.begin() as db:
            db.add(course)
        return course

    async def update_plan(
        self, owner: UUID, course_id: UUID, data: CoursePlanUpdate
    ) -> tuple[PersonalCourseRecord | None, bool]:
        async with self._sessions.begin() as db:
            course = await db.scalar(
                select(PersonalCourseRecord)
                .filter_by(owner_id=owner, id=course_id)
                .with_for_update()
            )
            if course is None or course.revision != data.revision:
                return course, False
            if course.topics != data.topics:
                course.topics = data.topics
                course.revision += 1
            return course, True

    async def dialogues(self, owner: UUID, subject: Subject):
        async with self._sessions() as db:
            return (
                (
                    await db.execute(
                        select(
                            TopicDialogueRecord.id,
                            TopicDialogueRecord.subject,
                            TopicDialogueRecord.title,
                            TopicDialogueRecord.course_id,
                            func.coalesce(TopicDialogueRecord.context["status"].astext, "active").label("status"),
                        )
                        .filter_by(owner_id=owner, subject=subject)
                        .order_by(TopicDialogueRecord.title, TopicDialogueRecord.id)
                    )
                )
                .mappings()
                .all()
            )

    async def dialogue(
        self, owner: UUID, dialogue_id: UUID
    ) -> TopicDialogueRecord | None:
        async with self._sessions() as db:
            return await db.scalar(
                select(TopicDialogueRecord).filter_by(owner_id=owner, id=dialogue_id)
            )

    async def find_start(
        self, owner: UUID, start_key: UUID
    ) -> TopicDialogueRecord | None:
        async with self._sessions() as db:
            return await db.scalar(
                select(TopicDialogueRecord).filter_by(
                    owner_id=owner, start_key=start_key
                )
            )

    async def create_dialogue(
        self,
        *,
        owner: UUID,
        subject: Subject,
        title: str,
        course_id: UUID | None,
        start_key: UUID,
        fingerprint: str,
        concepts: list[str],
        question: str,
    ) -> TopicDialogueRecord:
        async with self._sessions.begin() as db:
            await db.execute(
                insert(TopicDialogueRecord)
                .values(
                    id=uuid4(),
                    owner_id=owner,
                    course_id=course_id,
                    subject=subject,
                    title=title,
                    start_key=start_key,
                    start_fingerprint=fingerprint,
                    context={"concepts": concepts},
                    messages=[{"role": "tutor", "text": question}],
                    turn_receipts={},
                    revision=0,
                )
                .on_conflict_do_nothing(index_elements=["owner_id", "start_key"])
            )
            return (
                await db.scalars(
                    select(TopicDialogueRecord).filter_by(
                        owner_id=owner, start_key=start_key
                    )
                )
            ).one()

    async def append_turn(
        self, owner: UUID, dialogue_id: UUID, data: TopicTurn, question: str, context: dict
    ) -> TopicDialogueRecord | None:
        key = str(data.client_request_id)
        async with self._sessions.begin() as db:
            dialogue = await db.scalar(
                select(TopicDialogueRecord)
                .filter_by(owner_id=owner, id=dialogue_id)
                .with_for_update()
            )
            if (
                dialogue is not None
                and dialogue.revision == data.revision
                and key not in dialogue.turn_receipts
            ):
                dialogue.context = context
                dialogue.messages = [
                    *dialogue.messages,
                    {"role": "student", "text": data.text},
                    {"role": "tutor", "text": question},
                ]
                dialogue.turn_receipts = {**dialogue.turn_receipts, key: data.text}
                dialogue.revision += 1
            return dialogue
