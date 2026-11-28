import base64
import binascii
import json
import re
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Literal, cast
from uuid import UUID

import asyncpg
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import DBAPIError, InterfaceError, OperationalError
from sqlalchemy.exc import TimeoutError as SATimeoutError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.contracts.api import HistoryItem
from app.contracts.enums import SessionStatus
from app.contracts.session import SessionState, StudentMessage

from .errors import (
    IdempotencyConflictError,
    InvalidCursorError,
    RevisionConflictError,
    SessionNotActiveError,
    SessionNotFoundError,
    StorageError,
    StorageUnavailableError,
)
from .models import IdempotencyReceiptRecord, MessageRecord, SessionRecord

_CURSOR_PATTERN = re.compile(r"^[A-Za-z0-9_-]+$")
_UNAVAILABLE_MESSAGE = "Хранилище временно недоступно"
_ASYNCPG_CONNECTION_ERRORS = (
    asyncpg.PostgresConnectionError,
    asyncpg.InterfaceError,
    asyncpg.InternalClientError,
    asyncpg.TooManyConnectionsError,
)


@dataclass(slots=True, frozen=True)
class StoredSession:
    session_id: UUID
    state: SessionState
    first_message_id: UUID
    first_message_reply: str
    created_at: datetime
    updated_at: datetime


@dataclass(slots=True, frozen=True)
class StoredReceipt:
    session_id: UUID
    client_message_id: UUID
    normalized_message: str
    response_payload: dict[str, Any]
    response_etag: str
    response_revision: int


@dataclass(slots=True, frozen=True)
class HistoryPage:
    items: list[HistoryItem]
    next_cursor: str | None


def encode_cursor(session_id: UUID, seq_no: int) -> str:
    if type(seq_no) is not int or seq_no < 1:
        raise ValueError("seq_no must be an integer >= 1")
    raw = json.dumps({"s": str(session_id), "n": seq_no}, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def decode_cursor(session_id: UUID, cursor: str) -> int:
    if not isinstance(cursor, str) or not cursor or len(cursor) % 4 == 1:
        raise InvalidCursorError("Некорректный курсор пагинации")
    if not _CURSOR_PATTERN.fullmatch(cursor):
        raise InvalidCursorError("Некорректный курсор пагинации")

    padded = cursor + "=" * (-len(cursor) % 4)
    try:
        decoded_bytes = base64.urlsafe_b64decode(padded.encode("ascii"))
        payload = json.loads(decoded_bytes.decode("utf-8"))
    except (binascii.Error, UnicodeDecodeError, ValueError):
        raise InvalidCursorError("Некорректный курсор пагинации") from None

    if not isinstance(payload, dict) or set(payload.keys()) != {"s", "n"}:
        raise InvalidCursorError("Некорректный курсор пагинации")

    raw_session_id = payload["s"]
    raw_seq_no = payload["n"]
    if not isinstance(raw_session_id, str) or type(raw_seq_no) is not int or raw_seq_no < 1:
        raise InvalidCursorError("Некорректный курсор пагинации")

    try:
        parsed_session_id = UUID(raw_session_id)
    except ValueError:
        raise InvalidCursorError("Некорректный курсор пагинации") from None

    if parsed_session_id != session_id or raw_session_id != str(session_id):
        raise InvalidCursorError("Курсор не принадлежит данной сессии")

    return raw_seq_no


@contextmanager
def _translate_db_errors() -> Iterator[None]:
    try:
        yield
    except StorageError:
        raise
    except (OSError, OperationalError, InterfaceError, SATimeoutError, *_ASYNCPG_CONNECTION_ERRORS):
        raise StorageUnavailableError(_UNAVAILABLE_MESSAGE) from None
    except DBAPIError as exc:
        if exc.connection_invalidated or isinstance(
            exc.orig, (OSError, *_ASYNCPG_CONNECTION_ERRORS)
        ):
            raise StorageUnavailableError(_UNAVAILABLE_MESSAGE) from None
        raise


def _to_stored_receipt(record: IdempotencyReceiptRecord) -> StoredReceipt:
    return StoredReceipt(
        session_id=record.session_id,
        client_message_id=record.client_message_id,
        normalized_message=record.normalized_message,
        response_payload=record.response_payload,
        response_etag=record.response_etag,
        response_revision=record.response_revision,
    )


class SessionRepository:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    async def create_session(
        self,
        *,
        state: SessionState,
        first_message_id: UUID,
        first_message_reply: str,
        owner_id: UUID | None = None,
    ) -> StoredSession:
        persisted_state = state.model_copy(update={"revision": 0})
        state_snapshot = persisted_state.model_dump(mode="json")
        now = datetime.now(UTC)

        with _translate_db_errors():
            async with self._session_factory() as db, db.begin():
                session_record = SessionRecord(
                    session_id=persisted_state.session_id,
                    owner_id=owner_id,
                    task_id=persisted_state.task_id,
                    status=persisted_state.status.value,
                    current_concept=persisted_state.current_concept.value,
                    phase=persisted_state.phase.value,
                    hint_level=persisted_state.hint_level,
                    revision=0,
                    state_snapshot=state_snapshot,
                    first_message_id=first_message_id,
                    first_message_reply=first_message_reply,
                    created_at=now,
                    updated_at=now,
                )
                first_message_record = MessageRecord(
                    message_id=first_message_id,
                    session_id=persisted_state.session_id,
                    seq_no=1,
                    role="tutor",
                    text=first_message_reply,
                    client_message_id=None,
                    created_at=now,
                )
                db.add(session_record)
                await db.flush()
                db.add(first_message_record)

        return StoredSession(
            session_id=persisted_state.session_id,
            state=persisted_state,
            first_message_id=first_message_id,
            first_message_reply=first_message_reply,
            created_at=now,
            updated_at=now,
        )

    async def require_access(
        self, session_id: UUID, user_id: UUID | None, *, allow_guest: bool
    ) -> None:
        if user_id is None and not allow_guest:
            raise SessionNotFoundError(session_id)
        owner_filter = SessionRecord.owner_id == user_id
        if allow_guest and user_id is not None:
            owner_filter = or_(owner_filter, SessionRecord.owner_id.is_(None))
        statement = select(SessionRecord.session_id).where(
            SessionRecord.session_id == session_id, owner_filter,
        )
        with _translate_db_errors():
            async with self._session_factory() as db:
                if await db.scalar(statement) is None:
                    raise SessionNotFoundError(session_id)

    async def get_session(self, session_id: UUID) -> StoredSession:
        with _translate_db_errors():
            async with self._session_factory() as db:
                record = await db.get(SessionRecord, session_id)
                if record is None:
                    raise SessionNotFoundError(session_id)
                state = SessionState.model_validate(record.state_snapshot)
                return StoredSession(
                    session_id=record.session_id,
                    state=state,
                    first_message_id=record.first_message_id,
                    first_message_reply=record.first_message_reply,
                    created_at=record.created_at,
                    updated_at=record.updated_at,
                )

    async def get_receipt(
        self,
        session_id: UUID,
        client_message_id: UUID,
    ) -> StoredReceipt | None:
        with _translate_db_errors():
            async with self._session_factory() as db:
                record = await db.get(
                    IdempotencyReceiptRecord,
                    (session_id, client_message_id),
                )
                if record is None:
                    return None
                return _to_stored_receipt(record)

    async def commit_turn(
        self,
        *,
        session_id: UUID,
        expected_revision: int,
        had_if_match: bool,
        student_message: StudentMessage,
        tutor_message_id: UUID,
        tutor_reply_text: str,
        next_state: SessionState,
        response_payload: dict[str, Any],
        response_etag: str,
    ) -> tuple[StoredSession | None, StoredReceipt]:
        with _translate_db_errors():
            async with self._session_factory() as db, db.begin():
                lock_stmt = (
                    select(SessionRecord)
                    .where(SessionRecord.session_id == session_id)
                    .with_for_update()
                    .execution_options(populate_existing=True)
                )
                record = (await db.execute(lock_stmt)).scalar_one_or_none()
                if record is None:
                    raise SessionNotFoundError(session_id)

                existing_receipt = await db.get(
                    IdempotencyReceiptRecord,
                    (session_id, student_message.client_message_id),
                )
                if existing_receipt is not None:
                    if existing_receipt.normalized_message == student_message.message:
                        return None, _to_stored_receipt(existing_receipt)
                    raise IdempotencyConflictError(session_id, student_message.client_message_id)

                if record.revision != expected_revision:
                    raise RevisionConflictError(record.revision, had_if_match=had_if_match)

                if record.status != SessionStatus.ACTIVE.value:
                    raise SessionNotActiveError(session_id, SessionStatus(record.status))

                max_seq_stmt = select(func.coalesce(func.max(MessageRecord.seq_no), 0)).where(
                    MessageRecord.session_id == session_id
                )
                max_seq = int((await db.execute(max_seq_stmt)).scalar_one())

                new_revision = expected_revision + 1
                persisted_state = next_state.model_copy(update={"revision": new_revision})
                state_snapshot = persisted_state.model_dump(mode="json")
                now = datetime.now(UTC)

                update_stmt = (
                    update(SessionRecord)
                    .where(
                        SessionRecord.session_id == session_id,
                        SessionRecord.revision == expected_revision,
                    )
                    .values(
                        task_id=persisted_state.task_id,
                        status=persisted_state.status.value,
                        current_concept=persisted_state.current_concept.value,
                        phase=persisted_state.phase.value,
                        hint_level=persisted_state.hint_level,
                        revision=new_revision,
                        state_snapshot=state_snapshot,
                        updated_at=now,
                    )
                    .execution_options(synchronize_session=False)
                )
                update_result = await db.execute(update_stmt)
                if update_result.rowcount != 1:
                    current_revision = (
                        await db.execute(
                            select(SessionRecord.revision).where(
                                SessionRecord.session_id == session_id
                            )
                        )
                    ).scalar_one_or_none()
                    if current_revision is None:
                        raise SessionNotFoundError(session_id)
                    raise RevisionConflictError(int(current_revision), had_if_match=had_if_match)

                student_record = MessageRecord(
                    message_id=student_message.message_id,
                    session_id=session_id,
                    seq_no=max_seq + 1,
                    role="student",
                    text=student_message.message,
                    client_message_id=student_message.client_message_id,
                    created_at=now,
                )
                tutor_record = MessageRecord(
                    message_id=tutor_message_id,
                    session_id=session_id,
                    seq_no=max_seq + 2,
                    role="tutor",
                    text=tutor_reply_text,
                    client_message_id=None,
                    created_at=now,
                )
                receipt_record = IdempotencyReceiptRecord(
                    session_id=session_id,
                    client_message_id=student_message.client_message_id,
                    normalized_message=student_message.message,
                    response_payload=response_payload,
                    response_etag=response_etag,
                    response_revision=new_revision,
                    created_at=now,
                )
                db.add_all([student_record, tutor_record, receipt_record])

                stored_session = StoredSession(
                    session_id=session_id,
                    state=persisted_state,
                    first_message_id=record.first_message_id,
                    first_message_reply=record.first_message_reply,
                    created_at=record.created_at,
                    updated_at=now,
                )
                stored_receipt = StoredReceipt(
                    session_id=session_id,
                    client_message_id=student_message.client_message_id,
                    normalized_message=student_message.message,
                    response_payload=response_payload,
                    response_etag=response_etag,
                    response_revision=new_revision,
                )
                return stored_session, stored_receipt


class MessageRepository:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    async def list_messages(
        self,
        session_id: UUID,
        *,
        cursor: str | None = None,
        limit: int = 50,
    ) -> HistoryPage:
        if limit < 1:
            raise ValueError("limit must be >= 1")

        with _translate_db_errors():
            async with self._session_factory() as db:
                exists_stmt = select(SessionRecord.session_id).where(
                    SessionRecord.session_id == session_id
                )
                if (await db.execute(exists_stmt)).scalar_one_or_none() is None:
                    raise SessionNotFoundError(session_id)

                after_seq = decode_cursor(session_id, cursor) if cursor is not None else 0

                messages_stmt = (
                    select(MessageRecord)
                    .where(
                        MessageRecord.session_id == session_id,
                        MessageRecord.seq_no > after_seq,
                    )
                    .order_by(MessageRecord.seq_no.asc())
                    .limit(limit + 1)
                )
                rows = list((await db.execute(messages_stmt)).scalars().all())

        if len(rows) > limit:
            page_rows = rows[:limit]
            next_cursor: str | None = encode_cursor(session_id, page_rows[-1].seq_no)
        else:
            page_rows = rows
            next_cursor = None

        items = [
            HistoryItem(
                message_id=row.message_id,
                role=cast(Literal["student", "tutor"], row.role),
                text=row.text,
                created_at=row.created_at,
            )
            for row in page_rows
        ]
        return HistoryPage(items=items, next_cursor=next_cursor)
