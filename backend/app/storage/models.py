from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class UserRecord(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("provider", "issuer", "subject", name="uq_users_identity"),)

    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    provider: Mapped[str] = mapped_column(String(16))
    issuer: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(255))


class LoginAttemptRecord(Base):
    __tablename__ = "login_attempts"

    state_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    browser_hash: Mapped[str] = mapped_column(String(64))
    provider: Mapped[str] = mapped_column(String(16))
    verifier: Mapped[str] = mapped_column(String(128))
    nonce: Mapped[str | None] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class LoginSessionRecord(Base):
    __tablename__ = "login_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class SessionRecord(Base):
    __tablename__ = "sessions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'paused', 'completed')",
            name="ck_sessions_status",
        ),
        CheckConstraint(
            "hint_level >= 0 AND hint_level <= 5",
            name="ck_sessions_hint_level",
        ),
        CheckConstraint(
            "revision >= 0",
            name="ck_sessions_revision",
        ),
    )

    session_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    owner_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.user_id", name="fk_sessions_owner")
    )
    task_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    current_concept: Mapped[str] = mapped_column(String(64), nullable=False)
    phase: Mapped[str] = mapped_column(String(64), nullable=False)
    hint_level: Mapped[int] = mapped_column(Integer, nullable=False)
    revision: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    state_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    first_message_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    first_message_reply: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class MessageRecord(Base):
    __tablename__ = "messages"
    __table_args__ = (
        CheckConstraint("seq_no >= 1", name="ck_messages_seq_no"),
        CheckConstraint("role IN ('student', 'tutor')", name="ck_messages_role"),
        UniqueConstraint("session_id", "seq_no", name="uq_messages_session_seq"),
        UniqueConstraint(
            "session_id",
            "client_message_id",
            name="uq_messages_session_client_msg",
        ),
        Index("ix_messages_session_seq", "session_id", "seq_no"),
    )

    message_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    session_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("sessions.session_id", ondelete="CASCADE"),
        nullable=False,
    )
    seq_no: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    client_message_id: Mapped[UUID | None] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class IdempotencyReceiptRecord(Base):
    __tablename__ = "idempotency_receipts"

    session_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("sessions.session_id", ondelete="CASCADE"),
        primary_key=True,
    )
    client_message_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    normalized_message: Mapped[str] = mapped_column(Text, nullable=False)
    response_payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    response_etag: Mapped[str] = mapped_column(String(64), nullable=False)
    response_revision: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class PersonalCourseRecord(Base):
    __tablename__ = "personal_courses"
    __table_args__ = (Index("ix_personal_courses_owner_subject", "owner_id", "subject"),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    owner_id: Mapped[UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"))
    subject: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(120))
    topics: Mapped[list[str]] = mapped_column(JSONB)
    revision: Mapped[int] = mapped_column(Integer)


class TopicDialogueRecord(Base):
    @property
    def status(self) -> str:
        return self.context.get("status", "active")

    __tablename__ = "topic_dialogues"
    __table_args__ = (
        UniqueConstraint("owner_id", "start_key", name="uq_topic_dialogues_owner_start"),
        Index("ix_topic_dialogues_owner_subject", "owner_id", "subject"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    owner_id: Mapped[UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"))
    course_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("personal_courses.id", ondelete="SET NULL")
    )
    subject: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(120))
    start_key: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True))
    start_fingerprint: Mapped[str] = mapped_column(String(64))
    context: Mapped[dict[str, Any]] = mapped_column(JSONB)
    messages: Mapped[list[dict[str, str]]] = mapped_column(JSONB)
    turn_receipts: Mapped[dict[str, str]] = mapped_column(JSONB)
    revision: Mapped[int] = mapped_column(Integer)
