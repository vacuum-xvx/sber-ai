from __future__ import annotations

import asyncio
from typing import Any
from uuid import UUID, uuid4

import anyio.to_thread
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from alembic import command
from app.config import Settings
from app.contracts.enums import ConceptId, ConceptStatus, SessionStatus
from app.contracts.session import ConceptProgress, SessionState, StudentMessage
from app.storage.database import create_engine, create_session_factory
from app.storage.errors import (
    IdempotencyConflictError,
    InvalidCursorError,
    RevisionConflictError,
    SessionNotActiveError,
    SessionNotFoundError,
    StorageUnavailableError,
)
from app.storage.repositories import (
    MessageRepository,
    SessionRepository,
    decode_cursor,
    encode_cursor,
)
from tests.storage.conftest import make_sample_session_state, run_alembic


def _build_turn_payload(
    *,
    session_id: UUID,
    tutor_message_id: UUID,
    reply_text: str,
    revision: int,
) -> dict[str, Any]:
    return {
        "session_id": str(session_id),
        "message_id": str(tutor_message_id),
        "reply": reply_text,
        "current_concept": None,
        "hint_level": 1,
        "status": "active",
        "progress": {"completed": 0, "total": 7},
        "concepts": [
            {
                "slot": idx,
                "concept_id": None,
                "label": f"Навык {idx}",
                "status": "unknown",
            }
            for idx in range(1, 8)
        ],
        "security": {"redirected": False},
        "revision": revision,
    }


async def _list_public_tables(engine: AsyncEngine) -> set[str]:
    async with engine.connect() as conn:
        result = await conn.execute(
            text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
            )
        )
        return {row[0] for row in result.fetchall()}


@pytest.mark.anyio
async def test_alembic_migrations_upgrade_downgrade_upgrade(
    postgres_test_url: str,
) -> None:
    expected_tables = {
        "sessions", "messages", "idempotency_receipts",
        "users", "login_attempts", "login_sessions",
    }
    verify_engine = create_engine(
        Settings(database_url=postgres_test_url), use_pool=False
    )
    try:
        await anyio.to_thread.run_sync(
            lambda: run_alembic(
                postgres_test_url, lambda cfg: command.upgrade(cfg, "head")
            )
        )
        tables_at_head = await _list_public_tables(verify_engine)
        assert expected_tables.issubset(tables_at_head)

        await anyio.to_thread.run_sync(
            lambda: run_alembic(
                postgres_test_url, lambda cfg: command.downgrade(cfg, "base")
            )
        )
        tables_at_base = await _list_public_tables(verify_engine)
        assert expected_tables.isdisjoint(tables_at_base)

        await anyio.to_thread.run_sync(
            lambda: run_alembic(
                postgres_test_url, lambda cfg: command.upgrade(cfg, "0001_initial")
            )
        )
        legacy = make_sample_session_state(revision=0)
        async with verify_engine.begin() as db:
            await db.execute(
                text("""
                    INSERT INTO sessions (
                        session_id, task_id, status, current_concept, phase, hint_level, revision,
                        state_snapshot, first_message_id, first_message_reply
                    ) VALUES (
                        :session_id, :task_id, :status, :concept, :phase, 0, 0,
                        CAST(:snapshot AS jsonb), :message_id, '[MOCK] Вопрос тьютора'
                    )
                """),
                {
                    "session_id": legacy.session_id,
                    "task_id": legacy.task_id,
                    "status": legacy.status.value,
                    "concept": legacy.current_concept.value,
                    "phase": legacy.phase.value,
                    "snapshot": legacy.model_dump_json(),
                    "message_id": uuid4(),
                },
            )
        await anyio.to_thread.run_sync(
            lambda: run_alembic(
                postgres_test_url, lambda cfg: command.upgrade(cfg, "head")
            )
        )
        tables_restored = await _list_public_tables(verify_engine)
        assert expected_tables.issubset(tables_restored)
        repository = SessionRepository(create_session_factory(verify_engine))
        restored = await repository.get_session(legacy.session_id)
        assert restored.state == legacy
        await repository.require_access(legacy.session_id, None, allow_guest=True)
        with pytest.raises(SessionNotFoundError):
            await repository.require_access(legacy.session_id, uuid4(), allow_guest=False)
    finally:
        try:
            await anyio.to_thread.run_sync(
                lambda: run_alembic(
                    postgres_test_url, lambda cfg: command.upgrade(cfg, "head")
                )
            )
        finally:
            await verify_engine.dispose()


@pytest.mark.anyio
async def test_create_and_get_session_atomic_roundtrip(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    session_repo = SessionRepository(session_factory)
    message_repo = MessageRepository(session_factory)

    initial_state = make_sample_session_state(revision=0)
    first_message_id = uuid4()
    first_reply = "[MOCK TEST DOUBLE] Что известно об упорядоченности массива?"

    created = await session_repo.create_session(
        state=initial_state,
        first_message_id=first_message_id,
        first_message_reply=first_reply,
    )
    assert created.state == initial_state
    assert created.state.revision == 0
    assert created.first_message_id == first_message_id
    assert created.first_message_reply == first_reply

    loaded = await session_repo.get_session(initial_state.session_id)
    assert loaded.state == initial_state
    assert loaded.first_message_id == first_message_id
    assert loaded.first_message_reply == first_reply

    assert await session_repo.get_receipt(initial_state.session_id, uuid4()) is None

    async with session_factory() as db_session:
        row = (
            await db_session.execute(
                text(
                    "SELECT seq_no, role, message_id FROM messages "
                    "WHERE session_id = :sid"
                ),
                {"sid": initial_state.session_id},
            )
        ).one()
    assert row[0] == 1
    assert row[1] == "tutor"
    assert UUID(str(row[2])) == first_message_id

    history = await message_repo.list_messages(initial_state.session_id)
    assert len(history.items) == 1
    assert history.items[0].message_id == first_message_id
    assert history.items[0].role == "tutor"
    assert history.items[0].text == first_reply
    assert history.next_cursor is None


@pytest.mark.anyio
async def test_commit_turn_atomic_state_messages_and_receipt(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    session_repo = SessionRepository(session_factory)
    message_repo = MessageRepository(session_factory)

    initial_state = make_sample_session_state(revision=0)
    first_msg_id = uuid4()
    await session_repo.create_session(
        state=initial_state,
        first_message_id=first_msg_id,
        first_message_reply="[MOCK TEST DOUBLE] Первый вопрос",
    )

    student_msg = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Массив отсортирован по возрастанию",
    )
    tutor_msg_id = uuid4()
    tutor_reply = "[MOCK TEST DOUBLE] Верно, какие границы поиска выберем?"

    updated_concepts = [
        ConceptProgress(
            concept_id=c.concept_id,
            status=(
                ConceptStatus.VERIFIED
                if c.concept_id == ConceptId.SORTED_ARRAY
                else c.status
            ),
            evidence_ids=(
                [student_msg.message_id]
                if c.concept_id == ConceptId.SORTED_ARRAY
                else c.evidence_ids
            ),
        )
        for c in initial_state.concepts
    ]
    next_state = initial_state.model_copy(
        update={
            "current_concept": ConceptId.SEARCH_BOUNDARIES,
            "concepts": updated_concepts,
            "recent_student_messages": [student_msg],
            "revision": 0,
        }
    )
    expected_payload = _build_turn_payload(
        session_id=initial_state.session_id,
        tutor_message_id=tutor_msg_id,
        reply_text=tutor_reply,
        revision=1,
    )

    committed_session, receipt = await session_repo.commit_turn(
        session_id=initial_state.session_id,
        expected_revision=0,
        had_if_match=True,
        student_message=student_msg,
        tutor_message_id=tutor_msg_id,
        tutor_reply_text=tutor_reply,
        next_state=next_state,
        response_payload=expected_payload,
        response_etag='"1"',
    )

    assert committed_session is not None
    assert committed_session.state.revision == 1
    assert committed_session.state.current_concept == ConceptId.SEARCH_BOUNDARIES
    assert receipt.response_payload == expected_payload
    assert receipt.response_etag == '"1"'
    assert receipt.response_revision == 1

    reloaded = await session_repo.get_session(initial_state.session_id)
    assert reloaded.state.revision == 1
    assert reloaded.state.recent_student_messages == [student_msg]

    stored_receipt = await session_repo.get_receipt(
        initial_state.session_id, student_msg.client_message_id
    )
    assert stored_receipt is not None
    assert stored_receipt.response_payload == expected_payload
    assert stored_receipt.response_etag == '"1"'

    async with session_factory() as db_session:
        receipt_count = (
            await db_session.execute(
                text(
                    "SELECT COUNT(*) FROM idempotency_receipts "
                    "WHERE session_id = :sid AND client_message_id = :cid"
                ),
                {
                    "sid": initial_state.session_id,
                    "cid": student_msg.client_message_id,
                },
            )
        ).scalar_one()
    assert receipt_count == 1

    history = await message_repo.list_messages(initial_state.session_id)
    assert [(m.message_id, m.role, m.text) for m in history.items] == [
        (first_msg_id, "tutor", "[MOCK TEST DOUBLE] Первый вопрос"),
        (
            student_msg.message_id,
            "student",
            "Массив отсортирован по возрастанию",
        ),
        (tutor_msg_id, "tutor", tutor_reply),
    ]


@pytest.mark.anyio
async def test_commit_turn_idempotent_parallel_race_sequential_and_conflict(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    session_repo = SessionRepository(session_factory)
    message_repo = MessageRepository(session_factory)

    initial_state = make_sample_session_state(revision=0)
    await session_repo.create_session(
        state=initial_state,
        first_message_id=uuid4(),
        first_message_reply="[MOCK TEST DOUBLE] Стартовый вопрос",
    )

    shared_client_id = uuid4()
    msg_a = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=shared_client_id,
        message="Проверяем средний элемент",
    )
    msg_b = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=shared_client_id,
        message="Проверяем средний элемент",
    )
    tutor_id_a = uuid4()
    tutor_id_b = uuid4()
    payload_a = _build_turn_payload(
        session_id=initial_state.session_id,
        tutor_message_id=tutor_id_a,
        reply_text="[MOCK TEST DOUBLE] Ответ A",
        revision=1,
    )
    payload_b = _build_turn_payload(
        session_id=initial_state.session_id,
        tutor_message_id=tutor_id_b,
        reply_text="[MOCK TEST DOUBLE] Ответ B",
        revision=1,
    )

    res_a, res_b = await asyncio.gather(
        session_repo.commit_turn(
            session_id=initial_state.session_id,
            expected_revision=0,
            had_if_match=False,
            student_message=msg_a,
            tutor_message_id=tutor_id_a,
            tutor_reply_text="[MOCK TEST DOUBLE] Ответ A",
            next_state=initial_state.model_copy(
                update={"recent_student_messages": [msg_a]}
            ),
            response_payload=payload_a,
            response_etag='"1"',
        ),
        session_repo.commit_turn(
            session_id=initial_state.session_id,
            expected_revision=0,
            had_if_match=False,
            student_message=msg_b,
            tutor_message_id=tutor_id_b,
            tutor_reply_text="[MOCK TEST DOUBLE] Ответ B",
            next_state=initial_state.model_copy(
                update={"recent_student_messages": [msg_b]}
            ),
            response_payload=payload_b,
            response_etag='"1"',
        ),
    )

    _, receipt_a = res_a
    _, receipt_b = res_b
    assert receipt_a.response_payload == receipt_b.response_payload
    assert receipt_a.response_etag == '"1"'
    assert receipt_b.response_etag == '"1"'

    loaded = await session_repo.get_session(initial_state.session_id)
    assert loaded.state.revision == 1

    history = await message_repo.list_messages(initial_state.session_id)
    assert len(history.items) == 3

    sequential_session, sequential_receipt = await session_repo.commit_turn(
        session_id=initial_state.session_id,
        expected_revision=0,
        had_if_match=True,
        student_message=msg_a,
        tutor_message_id=uuid4(),
        tutor_reply_text="[MOCK TEST DOUBLE] Не должен записаться",
        next_state=initial_state,
        response_payload=payload_a,
        response_etag='"1"',
    )
    assert sequential_session is None
    assert sequential_receipt.response_payload == receipt_a.response_payload
    assert (await session_repo.get_session(initial_state.session_id)).state.revision == 1
    assert len((await message_repo.list_messages(initial_state.session_id)).items) == 3

    conflicting_msg = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=shared_client_id,
        message="Совсем другой текст с тем же ключом",
    )
    with pytest.raises(IdempotencyConflictError):
        await session_repo.commit_turn(
            session_id=initial_state.session_id,
            expected_revision=1,
            had_if_match=False,
            student_message=conflicting_msg,
            tutor_message_id=uuid4(),
            tutor_reply_text="[MOCK TEST DOUBLE] Конфликт",
            next_state=loaded.state,
            response_payload=payload_a,
            response_etag='"2"',
        )

    assert (await session_repo.get_session(initial_state.session_id)).state.revision == 1
    assert len((await message_repo.list_messages(initial_state.session_id)).items) == 3


@pytest.mark.anyio
@pytest.mark.parametrize("had_if_match", [False, True])
async def test_commit_turn_concurrent_different_turns_optimistic_locking(
    session_factory: async_sessionmaker[AsyncSession],
    had_if_match: bool,
) -> None:
    session_repo = SessionRepository(session_factory)
    message_repo = MessageRepository(session_factory)

    initial_state = make_sample_session_state(revision=0)
    first_tutor_id = uuid4()
    await session_repo.create_session(
        state=initial_state,
        first_message_id=first_tutor_id,
        first_message_reply="[MOCK TEST DOUBLE] Вопрос 0",
    )

    student_1 = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Ход кандидата 1",
    )
    student_2 = StudentMessage(
        session_id=initial_state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Ход кандидата 2",
    )
    tutor_1 = uuid4()
    tutor_2 = uuid4()

    outcomes = await asyncio.gather(
        session_repo.commit_turn(
            session_id=initial_state.session_id,
            expected_revision=0,
            had_if_match=had_if_match,
            student_message=student_1,
            tutor_message_id=tutor_1,
            tutor_reply_text="[MOCK TEST DOUBLE] Ответ кандидату 1",
            next_state=initial_state.model_copy(
                update={"recent_student_messages": [student_1]}
            ),
            response_payload=_build_turn_payload(
                session_id=initial_state.session_id,
                tutor_message_id=tutor_1,
                reply_text="[MOCK TEST DOUBLE] Ответ кандидату 1",
                revision=1,
            ),
            response_etag='"1"',
        ),
        session_repo.commit_turn(
            session_id=initial_state.session_id,
            expected_revision=0,
            had_if_match=had_if_match,
            student_message=student_2,
            tutor_message_id=tutor_2,
            tutor_reply_text="[MOCK TEST DOUBLE] Ответ кандидату 2",
            next_state=initial_state.model_copy(
                update={"recent_student_messages": [student_2]}
            ),
            response_payload=_build_turn_payload(
                session_id=initial_state.session_id,
                tutor_message_id=tutor_2,
                reply_text="[MOCK TEST DOUBLE] Ответ кандидату 2",
                revision=1,
            ),
            response_etag='"1"',
        ),
        return_exceptions=True,
    )

    successes = [item for item in outcomes if not isinstance(item, BaseException)]
    errors = [item for item in outcomes if isinstance(item, BaseException)]

    assert len(successes) == 1
    assert len(errors) == 1
    conflict = errors[0]
    assert isinstance(conflict, RevisionConflictError)
    assert conflict.current_revision == 1
    assert conflict.had_if_match is had_if_match

    winner_session, winner_receipt = successes[0]
    assert winner_session is not None
    assert winner_session.state.revision == 1
    winner_reply_id = UUID(winner_receipt.response_payload["message_id"])

    persisted = await session_repo.get_session(initial_state.session_id)
    assert persisted.state.revision == 1

    history_items = (
        await message_repo.list_messages(initial_state.session_id)
    ).items
    assert len(history_items) == 3
    assert history_items[0].message_id == first_tutor_id
    if winner_reply_id == tutor_1:
        assert history_items[1].message_id == student_1.message_id
        assert history_items[2].message_id == tutor_1
        assert (
            await session_repo.get_receipt(
                initial_state.session_id, student_2.client_message_id
            )
            is None
        )
    else:
        assert history_items[1].message_id == student_2.message_id
        assert history_items[2].message_id == tutor_2
        assert (
            await session_repo.get_receipt(
                initial_state.session_id, student_1.client_message_id
            )
            is None
        )


@pytest.mark.anyio
async def test_repository_inactive_and_missing_session_errors(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    session_repo = SessionRepository(session_factory)

    missing_id = uuid4()
    with pytest.raises(SessionNotFoundError):
        await session_repo.get_session(missing_id)

    paused_state = make_sample_session_state(revision=0).model_copy(
        update={"status": SessionStatus.PAUSED}
    )
    await session_repo.create_session(
        state=paused_state,
        first_message_id=uuid4(),
        first_message_reply="[MOCK TEST DOUBLE] Пауза",
    )

    msg = StudentMessage(
        session_id=paused_state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Попытка хода в сессии на паузе",
    )
    with pytest.raises(SessionNotActiveError):
        await session_repo.commit_turn(
            session_id=paused_state.session_id,
            expected_revision=0,
            had_if_match=False,
            student_message=msg,
            tutor_message_id=uuid4(),
            tutor_reply_text="[MOCK TEST DOUBLE] Недоступно",
            next_state=paused_state,
            response_payload=_build_turn_payload(
                session_id=paused_state.session_id,
                tutor_message_id=uuid4(),
                reply_text="[MOCK TEST DOUBLE] Недоступно",
                revision=1,
            ),
            response_etag='"1"',
        )


@pytest.mark.anyio
async def test_message_repository_cursor_pagination_and_errors(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    session_repo = SessionRepository(session_factory)
    message_repo = MessageRepository(session_factory)

    state_a = make_sample_session_state(revision=0)
    first_id = uuid4()
    await session_repo.create_session(
        state=state_a,
        first_message_id=first_id,
        first_message_reply="[MOCK TEST DOUBLE] Сообщение 1",
    )

    expected_texts = ["[MOCK TEST DOUBLE] Сообщение 1"]
    current_state: SessionState = state_a
    for turn_idx in range(1, 3):
        student_text = f"Ответ ученика {turn_idx}"
        tutor_text = f"[MOCK TEST DOUBLE] Ответ тьютора {turn_idx}"
        student_msg = StudentMessage(
            session_id=state_a.session_id,
            message_id=uuid4(),
            client_message_id=uuid4(),
            message=student_text,
        )
        tutor_id = uuid4()
        committed, _ = await session_repo.commit_turn(
            session_id=state_a.session_id,
            expected_revision=turn_idx - 1,
            had_if_match=False,
            student_message=student_msg,
            tutor_message_id=tutor_id,
            tutor_reply_text=tutor_text,
            next_state=current_state.model_copy(
                update={"recent_student_messages": [student_msg]}
            ),
            response_payload=_build_turn_payload(
                session_id=state_a.session_id,
                tutor_message_id=tutor_id,
                reply_text=tutor_text,
                revision=turn_idx,
            ),
            response_etag=f'"{turn_idx}"',
        )
        assert committed is not None
        current_state = committed.state
        expected_texts.extend([student_text, tutor_text])

    page_1 = await message_repo.list_messages(state_a.session_id, limit=2)
    assert len(page_1.items) == 2
    assert page_1.next_cursor is not None

    page_2 = await message_repo.list_messages(
        state_a.session_id, cursor=page_1.next_cursor, limit=2
    )
    assert len(page_2.items) == 2
    assert page_2.next_cursor is not None

    page_3 = await message_repo.list_messages(
        state_a.session_id, cursor=page_2.next_cursor, limit=2
    )
    assert len(page_3.items) == 1
    assert page_3.next_cursor is None

    all_collected = page_1.items + page_2.items + page_3.items
    assert [m.text for m in all_collected] == expected_texts

    raw_cursor = encode_cursor(state_a.session_id, 3)
    assert decode_cursor(state_a.session_id, raw_cursor) == 3

    with pytest.raises(InvalidCursorError):
        decode_cursor(state_a.session_id, "not-a-valid-cursor!!!")

    with pytest.raises(InvalidCursorError):
        decode_cursor(uuid4(), raw_cursor)

    with pytest.raises(InvalidCursorError):
        await message_repo.list_messages(
            state_a.session_id, cursor="corrupted_cursor_token"
        )

    state_b = make_sample_session_state(revision=0)
    await session_repo.create_session(
        state=state_b,
        first_message_id=uuid4(),
        first_message_reply="[MOCK TEST DOUBLE] Другая сессия",
    )
    with pytest.raises(InvalidCursorError):
        await message_repo.list_messages(
            state_b.session_id, cursor=page_1.next_cursor
        )

    with pytest.raises(SessionNotFoundError):
        await message_repo.list_messages(uuid4())


@pytest.mark.anyio
async def test_storage_unavailable_error_on_unreachable_postgres() -> None:
    bad_engine = create_engine(
        Settings(database_url="postgresql+asyncpg://aporia:bad@127.0.0.1:1/aporia"),
        use_pool=False,
    )
    bad_factory = create_session_factory(bad_engine)
    session_repo = SessionRepository(bad_factory)
    message_repo = MessageRepository(bad_factory)

    try:
        with pytest.raises(StorageUnavailableError):
            await session_repo.get_session(uuid4())

        with pytest.raises(StorageUnavailableError):
            await session_repo.create_session(
                state=make_sample_session_state(revision=0),
                first_message_id=uuid4(),
                first_message_reply="[MOCK TEST DOUBLE] Недоступная БД",
            )

        with pytest.raises(StorageUnavailableError):
            await message_repo.list_messages(uuid4())
    finally:
        await bad_engine.dispose()
