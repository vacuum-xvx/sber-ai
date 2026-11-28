from __future__ import annotations

import asyncio
import os
import subprocess
from collections.abc import AsyncIterator, Callable
from pathlib import Path
from uuid import uuid4

import asyncpg
import pytest
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from alembic import command
from app.config import Settings
from app.contracts.enums import ConceptId, ConceptStatus
from app.contracts.session import AssistanceEntry, ConceptProgress, SessionState
from app.contracts.task import HiddenCase, PublicTaskSpec, TaskSpec
from app.storage.database import create_engine, create_session_factory

BACKEND_DIR = Path(__file__).resolve().parents[2]
TEST_DB_NAME = "aporia_test"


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


def build_alembic_config(test_db_url: str) -> Config:
    alembic_cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_db_url)
    return alembic_cfg


def run_alembic(test_db_url: str, operation: Callable[[Config], None]) -> None:
    alembic_cfg = build_alembic_config(test_db_url)
    previous_db_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = test_db_url
    try:
        operation(alembic_cfg)
    finally:
        if previous_db_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = previous_db_url


@pytest.fixture(scope="session")
def postgres_test_url() -> str:
    test_db_url = asyncio.run(_discover_and_create_test_db())
    run_alembic(test_db_url, lambda cfg: command.upgrade(cfg, "head"))
    return test_db_url


@pytest.fixture
async def db_engine(postgres_test_url: str) -> AsyncIterator[AsyncEngine]:
    engine = create_engine(Settings(database_url=postgres_test_url))
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "TRUNCATE TABLE idempotency_receipts, messages, sessions "
                "RESTART IDENTITY CASCADE"
            )
        )
    try:
        yield engine
    finally:
        await engine.dispose()


@pytest.fixture
def session_factory(db_engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return create_session_factory(db_engine)


def make_sample_task(*, seed_value: int = 7) -> TaskSpec:
    return TaskSpec(
        public=PublicTaskSpec(
            task_id=uuid4(),
            statement=f"[MOCK TEST DOUBLE] Найди индекс элемента {seed_value}",
            array=[1, 3, seed_value, 11, 15],
            target=seed_value,
        ),
        accepted_indices=[2],
        hidden_cases=[
            HiddenCase(array=[2, 4, 6, 8], target=6, accepted_indices=[2]),
        ],
    )


def make_sample_session_state(*, revision: int = 0) -> SessionState:
    task = make_sample_task()
    evidence_id = uuid4()
    concepts = [
        ConceptProgress(
            concept_id=concept,
            status=(
                ConceptStatus.DEVELOPING
                if concept == ConceptId.SORTED_ARRAY
                else ConceptStatus.UNKNOWN
            ),
            evidence_ids=[evidence_id] if concept == ConceptId.SORTED_ARRAY else [],
        )
        for concept in ConceptId
    ]
    return SessionState(
        session_id=uuid4(),
        task_id=task.task_id,
        task=task,
        current_concept=ConceptId.SORTED_ARRAY,
        hint_level=1,
        attempts_on_concept=1,
        consecutive_no_progress=0,
        concepts=concepts,
        misconceptions=["off_by_one"],
        question_history=["q_diag_01"],
        assistance_ledger=[
            AssistanceEntry(
                question_id="q_diag_01",
                concept_id=ConceptId.SORTED_ARRAY,
                hint_level=0,
                disclosure_tags=["diagnostic"],
            )
        ],
        recent_student_messages=[],
        completion_evidence=None,
        revision=revision,
    )
