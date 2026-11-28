"""Private Telegram session extension for the shared Aporia FastAPI app."""

import hmac
import json
import os
import re
from contextlib import asynccontextmanager
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app.ai import create_evaluator
from app.config import Settings
from app.contracts.enums import AnswerQuality, DomainVerdict, EvaluationIntent
from app.contracts.evaluation import Evaluation
from app.domains.binary_search import BinarySearchDomain
from app.main import create_app
from app.orchestration import TurnRunner
from app.security import QuestionFirewall
from main_accounts import consume_main_link, create_main_link_tables, main_link_routes
from web_accounts import account_routes, create_account_tables, lock_chat, resolve_owner


class GroundedEvaluator:
    def __init__(self, model, domain):
        self.model = model
        self.domain = domain

    async def evaluate_message(self, message, state):
        evidence = self.domain.validate_attempt(message, state, state.task)
        if evidence.verdict != DomainVerdict.CORRECT or not evidence.evidence_ids:
            return await self.model.evaluate_message(message, state)
        return Evaluation(
            intent=EvaluationIntent.LEARNING_ATTEMPT,
            answer_quality=AnswerQuality.CORRECT,
            misconception=None,
            confidence=1,
        )


def create_shared_app():
    settings = Settings()
    domain = BinarySearchDomain()
    model = create_evaluator(settings, ca_file=os.getenv("TELEGRAM_GIGACHAT_CA"))
    evaluator = GroundedEvaluator(model, domain)
    application = create_app(
        settings, domain=domain, turn_runner=TurnRunner(evaluator, domain, QuestionFirewall())
    )
    key = os.environ["TELEGRAM_BACKEND_KEY"]
    if len(key) < 32:
        raise ValueError("TELEGRAM_BACKEND_KEY must contain at least 32 characters")
    bot_username = os.getenv("TELEGRAM_BOT_USERNAME", "").strip() or "SBER_tutorbot"
    if not re.fullmatch(r"[A-Za-z0-9_]{5,32}", bot_username):
        raise ValueError("Invalid TELEGRAM_BOT_USERNAME")
    engine = application.state.container.engine
    original_lifespan = application.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app):
        async with original_lifespan(app):
            async with engine.begin() as db:
                await db.execute(text("SELECT pg_advisory_xact_lock(70014329012)"))
                await db.execute(text("""
                    CREATE TABLE IF NOT EXISTS telegram_chats (
                        chat_key varchar(64) PRIMARY KEY,
                        revision bigint NOT NULL DEFAULT 0,
                        state jsonb
                    )
                """))
                await db.execute(text("""
                    CREATE TABLE IF NOT EXISTS telegram_turns (
                        chat_key varchar(64) REFERENCES telegram_chats(chat_key),
                        update_id bigint NOT NULL,
                        student_text text NOT NULL,
                        reply text NOT NULL,
                        progress_id bigint,
                        created_at timestamptz NOT NULL DEFAULT now(),
                        PRIMARY KEY (chat_key, update_id)
                    )
                """))
                await create_account_tables(db)
                await create_main_link_tables(db)
            yield

    def require_token(authorization: Annotated[str | None, Header()] = None):
        actual = (authorization or "").encode()
        if not hmac.compare_digest(actual, f"Bearer {key}".encode()):
            raise HTTPException(status_code=401)

    router = APIRouter(
        prefix="/internal/telegram/chats",
        dependencies=[Depends(require_token)],
        include_in_schema=False,
    )
    chat_id_type = Annotated[str, Path(pattern=r"^[a-f0-9]{64}$")]
    update_id_type = Annotated[int, Path(ge=0)]

    @router.get("/{chat_key}")
    async def read(chat_key: chat_id_type, update_id: Annotated[int, Query(ge=0)]):
        async with engine.connect() as db:
            linked = bool(await db.scalar(text("""
                SELECT 1 FROM ifi_main_telegram_links WHERE chat_key = :chat
            """), {"chat": chat_key}))
            owner_key = await resolve_owner(db, chat_key)
            row = (await db.execute(text("""
                SELECT c.revision, c.state, t.reply, t.progress_id
                FROM telegram_chats c
                LEFT JOIN telegram_turns t
                    ON t.chat_key = c.chat_key AND t.update_id = :update_id
                WHERE c.chat_key = :chat_key
            """), {"chat_key": owner_key, "update_id": update_id})).mappings().one_or_none()
        if row is None:
            return {"revision": 0, "state": None, "receipt": None, "native_linked": linked}
        receipt = None if row.reply is None else {"reply": row.reply, "progress_id": row.progress_id}
        return {"revision": row.revision, "state": row.state, "receipt": receipt,
                "native_linked": linked}

    @router.get("/{chat_key}/history")
    async def history(chat_key: chat_id_type):
        async with engine.connect() as db:
            owner_key = await resolve_owner(db, chat_key)
            rows = (await db.execute(text("""
                SELECT update_id, student_text, reply, created_at FROM telegram_turns
                WHERE chat_key = :chat_key AND student_text <> '' AND
                    (student_text NOT LIKE '/%' OR student_text = '/practice')
                ORDER BY created_at DESC, update_id DESC LIMIT 100
            """), {"chat_key": owner_key})).mappings().all()
        return {"turns": [dict(row) for row in reversed(rows)]}

    @router.put("/{chat_key}/turns/{update_id}")
    async def save(chat_key: chat_id_type, update_id: update_id_type, turn: SavedTurn):
        async with engine.begin() as db:
            await lock_chat(db, chat_key)
            owner_key = await resolve_owner(db, chat_key)
            params = {"chat_key": owner_key, "update_id": update_id}
            await db.execute(text("""
                INSERT INTO telegram_chats (chat_key) VALUES (:chat_key)
                ON CONFLICT (chat_key) DO NOTHING
            """), params)
            revision = (await db.execute(text("""
                SELECT revision FROM telegram_chats WHERE chat_key = :chat_key FOR UPDATE
            """), params)).scalar_one()
            receipt = (await db.execute(text("""
                SELECT student_text, reply, progress_id FROM telegram_turns
                WHERE chat_key = :chat_key AND update_id = :update_id
            """), params)).mappings().one_or_none()
            if receipt is not None:
                if receipt.student_text != turn.student_text:
                    raise HTTPException(status_code=409)
                return {"reply": receipt.reply, "progress_id": receipt.progress_id}
            if revision != turn.revision:
                raise HTTPException(status_code=409)

            await db.execute(text("""
                UPDATE telegram_chats SET state = CAST(:state AS jsonb), revision = revision + 1
                WHERE chat_key = :chat_key
            """), {**params, "state": json.dumps(turn.state, ensure_ascii=False)})
            await db.execute(text("""
                INSERT INTO telegram_turns (chat_key, update_id, student_text, reply, progress_id)
                VALUES (:chat_key, :update_id, :student_text, :reply, :progress_id)
            """), {
                **params,
                "student_text": turn.student_text,
                "reply": turn.reply,
                "progress_id": turn.progress_id,
            })
        return {"reply": turn.reply, "progress_id": turn.progress_id}

    application.router.lifespan_context = lifespan
    application.include_router(router)
    application.include_router(account_routes(engine, require_token, consume_main_link))
    application.include_router(main_link_routes(engine, settings, require_token, bot_username))
    return application


class SavedTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    revision: int = Field(ge=0)
    state: dict[str, Any] | None
    student_text: str = Field(max_length=4096)
    reply: str = Field(min_length=1, max_length=4096)
    progress_id: int | None = Field(default=None, gt=0)


app = create_shared_app()
