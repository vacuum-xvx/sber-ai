from __future__ import annotations

import asyncio
import os
import subprocess
from collections.abc import AsyncIterator, Callable
from pathlib import Path
from uuid import UUID, uuid4, uuid5

import asyncpg
import pytest
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.engine import make_url

from alembic import command
from app.config import Settings
from app.contracts.dialogue import SecurityEvent, TurnResult, TutorReply
from app.contracts.enums import (
    ConceptId,
    DomainVerdict,
    SessionStatus,
)
from app.contracts.evidence import DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import AssistanceEntry, SessionState, StudentMessage
from app.contracts.task import HiddenCase, PublicTaskSpec, TaskSpec
from app.storage.database import create_engine

BACKEND_DIR = Path(__file__).resolve().parents[2]
TEST_DB_NAME = "aporia_test"
MOCK_SEED_NAMESPACE = UUID("10000000-0000-4000-8000-000000000042")


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def _to_asyncpg_dsn(url_str: str) -> str:
    url = make_url(url_str)
    return url.set(drivername="postgresql").render_as_string(hide_password=False)


def _to_sqlalchemy_async_url(url_str: str) -> str:
    url = make_url(url_str)
    return url.set(drivername="postgresql+asyncpg").render_as_string(
        hide_password=False
    )


async def _can_connect(url_str: str) -> bool:
    try:
        conn = await asyncpg.connect(_to_asyncpg_dsn(url_str), timeout=2.5)
    except (OSError, TimeoutError, asyncpg.PostgresError, ValueError):
        return False
    try:
        await conn.fetchval("SELECT 1")
        return True
    except (OSError, TimeoutError, asyncpg.PostgresError):
        return False
    finally:
        await conn.close()


def _inspect_postgres_container_ip() -> str | None:
    result = subprocess.run(
        [
            "docker",
            "inspect",
            "-f",
            "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
            "aporia-postgres-1",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        return None
    ip = result.stdout.strip()
    return ip or None


async def _ensure_database_exists(base_url_str: str, target_db: str) -> None:
    base_url = make_url(base_url_str)
    candidate_dbs: list[str] = []
    for db_name in (base_url.database, "postgres", "aporia", "template1"):
        if db_name and db_name not in candidate_dbs:
            candidate_dbs.append(db_name)

    last_error: Exception | None = None
    for admin_db in candidate_dbs:
        admin_dsn = base_url.set(
            drivername="postgresql", database=admin_db
        ).render_as_string(hide_password=False)
        try:
            conn = await asyncpg.connect(admin_dsn, timeout=3.0)
        except (OSError, TimeoutError, asyncpg.PostgresError, ValueError) as exc:
            last_error = exc
            continue
        try:
            quoted_db = target_db.replace('"', '""')
            try:
                await conn.execute(f'CREATE DATABASE "{quoted_db}"')
            except asyncpg.DuplicateDatabaseError:
                pass
            return
        finally:
            await conn.close()

    if last_error is not None:
        raise RuntimeError(
            f"Unable to connect to PostgreSQL to create {target_db}"
        ) from last_error


async def _discover_and_create_test_db() -> str:
    explicit_test_url = os.environ.get("TEST_DATABASE_URL")
    if explicit_test_url:
        sa_url = make_url(_to_sqlalchemy_async_url(explicit_test_url))
        target_db = sa_url.database or TEST_DB_NAME
        resolved_url = sa_url.set(database=target_db).render_as_string(
            hide_password=False
        )
        if not await _can_connect(resolved_url):
            await _ensure_database_exists(resolved_url, target_db)
        if not await _can_connect(resolved_url):
            raise RuntimeError(
                "TEST_DATABASE_URL is set, but PostgreSQL connection failed."
            )
        return resolved_url

    candidates: list[str] = []
    env_db_url = os.environ.get("DATABASE_URL")
    if env_db_url:
        candidates.append(env_db_url)
    candidates.append(
        "postgresql://aporia:change_me_local_only@localhost:5432/aporia"
    )

    working_base_url: str | None = None
    for candidate in candidates:
        if await _can_connect(candidate):
            working_base_url = candidate
            break

    if working_base_url is None:
        container_ip = _inspect_postgres_container_ip()
        if container_ip:
            docker_candidate = (
                f"postgresql+asyncpg://aporia:change_me_local_only"
                f"@{container_ip}:5432/aporia"
            )
            if await _can_connect(docker_candidate):
                working_base_url = docker_candidate

    if working_base_url is None:
        raise RuntimeError(
            "Could not connect to PostgreSQL via TEST_DATABASE_URL, DATABASE_URL, "
            "localhost:5432, or Docker container aporia-postgres-1."
        )

    await _ensure_database_exists(working_base_url, TEST_DB_NAME)
    test_url = (
        make_url(working_base_url)
        .set(drivername="postgresql+asyncpg", database=TEST_DB_NAME)
        .render_as_string(hide_password=False)
    )
    if not await _can_connect(test_url):
        raise RuntimeError(f"Database {TEST_DB_NAME} was created, but connect failed.")
    return test_url


def _upgrade_test_db(test_db_url: str) -> None:
    alembic_cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_db_url)
    previous_db_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = test_db_url
    try:
        command.upgrade(alembic_cfg, "head")
    finally:
        if previous_db_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = previous_db_url


@pytest.fixture(scope="session")
def postgres_test_url() -> str:
    test_db_url = asyncio.run(_discover_and_create_test_db())
    _upgrade_test_db(test_db_url)
    return test_db_url


@pytest.fixture
async def test_settings(postgres_test_url: str) -> AsyncIterator[Settings]:
    settings = Settings(database_url=postgres_test_url)
    engine = create_engine(settings, use_pool=False)
    try:
        async with engine.begin() as conn:
            await conn.execute(
                text(
                    "TRUNCATE TABLE idempotency_receipts, messages, sessions, "
                    "login_attempts, login_sessions, users "
                    "RESTART IDENTITY CASCADE"
                )
            )
    finally:
        await engine.dispose()
    yield settings


class MockTestDomain:
    """[MOCK TEST DOUBLE] Deterministic Domain test double for API tests."""

    def __init__(self) -> None:
        self.seed_calls: list[int | None] = []

    def generate_task(self, seed: int | None = None) -> TaskSpec:
        self.seed_calls.append(seed)
        if seed is None:
            task_id = uuid4()
            target = 9
            array = [1, 4, 9, 12, 18]
        else:
            task_id = uuid5(MOCK_SEED_NAMESPACE, f"seed-{seed}")
            target = seed
            array = [seed - 4, seed - 2, seed, seed + 3, seed + 7]

        return TaskSpec(
            public=PublicTaskSpec(
                task_id=task_id,
                statement=(
                    f"[MOCK TEST DOUBLE] Найдите позицию числа {target} "
                    "в упорядоченном массиве."
                ),
                array=array,
                target=target,
            ),
            accepted_indices=[2],
            hidden_cases=[
                HiddenCase(
                    array=[10, 20, 30, 40],
                    target=30,
                    accepted_indices=[2],
                )
            ],
        )

    def get_question_bank(self) -> list[QuestionSpec]:
        return [
            QuestionSpec(
                id="mock_q_sorted_0",
                concept_id=ConceptId.SORTED_ARRAY,
                hint_level=0,
                question_type="diagnostic",
                template="[MOCK TEST DOUBLE] Какое свойство массива позволяет сужать поиск?",
                disclosure_tags=["diagnostic"],
            )
        ]

    def validate_attempt(
        self, message: str, state: SessionState, task: TaskSpec
    ) -> DomainEvidence:
        return DomainEvidence(
            concept_id=state.current_concept,
            verdict=DomainVerdict.CORRECT,
            evidence_ids=[],
            reason_code="mock_domain_verdict_code",
        )


class MockTestTurnRunner:
    """[MOCK TEST DOUBLE] Configurable TurnRunner test double for API tests."""

    def __init__(
        self,
        *,
        delay_seconds: float = 0.0,
        raise_error: Exception | None = None,
        security_event: SecurityEvent | None = None,
        state_mutator: Callable[[StudentMessage, SessionState], SessionState]
        | None = None,
    ) -> None:
        self.delay_seconds = delay_seconds
        self.raise_error = raise_error
        self.security_event = security_event
        self.state_mutator = state_mutator
        self.initialize_calls: list[SessionState] = []
        self.run_turn_calls: list[tuple[StudentMessage, SessionState]] = []

    async def initialize_session(self, state: SessionState) -> TurnResult:
        self.initialize_calls.append(state)
        initialized = state.model_copy(
            update={
                "question_history": ["mock_q_sorted_0"],
                "assistance_ledger": [
                    AssistanceEntry(
                        question_id="mock_q_sorted_0",
                        concept_id=ConceptId.SORTED_ARRAY,
                        hint_level=0,
                        disclosure_tags=["diagnostic"],
                    )
                ],
                "misconceptions": ["internal_initial_marker"],
                "revision": 0,
            }
        )
        return TurnResult(
            next_state=initialized,
            reply=TutorReply(
                reply="[MOCK TEST DOUBLE] Что вы замечаете в порядке элементов массива?",
                question_id="mock_q_sorted_0",
                security=None,
            ),
        )

    async def run_turn(
        self, message: StudentMessage, state: SessionState
    ) -> TurnResult:
        self.run_turn_calls.append((message, state))
        if self.delay_seconds > 0:
            await asyncio.sleep(self.delay_seconds)
        if self.raise_error is not None:
            raise self.raise_error

        recent = [*state.recent_student_messages, message][-20:]
        next_state = state.model_copy(
            update={
                "attempts_on_concept": state.attempts_on_concept + 1,
                "question_history": [*state.question_history, "mock_q_turn_1"],
                "misconceptions": [*state.misconceptions, "internal_misconception_code"],
                "assistance_ledger": [
                    *state.assistance_ledger,
                    AssistanceEntry(
                        question_id="mock_q_turn_1",
                        concept_id=state.current_concept,
                        hint_level=state.hint_level,
                        disclosure_tags=["probe"],
                    ),
                ],
                "recent_student_messages": recent,
            }
        )
        if self.state_mutator is not None:
            next_state = self.state_mutator(message, next_state)

        return TurnResult(
            next_state=next_state,
            reply=TutorReply(
                reply=(
                    f"[MOCK TEST DOUBLE] Вопрос тьютора на ход #{len(self.run_turn_calls)}"
                ),
                question_id="mock_q_turn_1",
                security=self.security_event,
            ),
        )


def set_session_status_mutator(
    target_status: SessionStatus,
) -> Callable[[StudentMessage, SessionState], SessionState]:
    def _mutate(message: StudentMessage, state: SessionState) -> SessionState:
        return state.model_copy(update={"status": target_status})

    return _mutate
