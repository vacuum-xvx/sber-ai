"""Authentication and one-time Telegram linking for the shared workspace."""

import asyncio
import hashlib
import hmac
import secrets
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)


async def resolve_owner(db, chat_key: str) -> str:
    user_id = await db.scalar(text("""
        SELECT user_id FROM ifi_main_telegram_links WHERE chat_key = :chat
    """), {"chat": chat_key})
    if user_id:
        return digest(f"main:{user_id}")
    return (await db.execute(text("""
        SELECT owner_key FROM aporia_telegram_links WHERE chat_key = :chat
    """), {"chat": chat_key})).scalar_one_or_none() or chat_key


async def lock_chat(db, chat_key: str) -> None:
    await db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:chat, 0))"), {"chat": chat_key}
    )


async def create_account_tables(db) -> None:
    for command in (
        """CREATE TABLE IF NOT EXISTS aporia_accounts (
            owner_key varchar(64) PRIMARY KEY,
            username varchar(32) NOT NULL UNIQUE,
            salt bytea NOT NULL,
            password_hash bytea NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS aporia_web_sessions (
            token_hash varchar(64) PRIMARY KEY,
            owner_key varchar(64) NOT NULL REFERENCES aporia_accounts(owner_key),
            expires_at timestamptz NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS aporia_telegram_links (
            chat_key varchar(64) PRIMARY KEY,
            owner_key varchar(64) NOT NULL UNIQUE REFERENCES aporia_accounts(owner_key)
        )""",
        """CREATE TABLE IF NOT EXISTS aporia_telegram_codes (
            code_hash varchar(64) PRIMARY KEY,
            owner_key varchar(64) NOT NULL UNIQUE REFERENCES aporia_accounts(owner_key),
            expires_at timestamptz NOT NULL,
            used_by varchar(64)
        )""",
    ):
        await db.execute(text(command))


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_]{3,32}$")
    password: str = Field(min_length=10, max_length=128)


class LinkCode(BaseModel):
    chat_key: str = Field(pattern=r"^[a-f0-9]{64}$")
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{32}$")


async def merge_chat(db, chat: str, owner: str) -> None:
    params = {"chat": chat, "owner": owner}
    await db.execute(text("""
        INSERT INTO telegram_chats (chat_key) VALUES (:owner) ON CONFLICT DO NOTHING
    """), params)
    await db.execute(text("""
        UPDATE telegram_chats AS target SET
            revision = GREATEST(target.revision, source.revision) + 1,
            state = CASE
                WHEN (target.state ->> 'task') IS NULL AND (target.state ->> 'sharedId') IS NULL
                THEN COALESCE(NULLIF(source.state, 'null'::jsonb), target.state)
                ELSE target.state
            END
        FROM telegram_chats AS source
        WHERE target.chat_key = :owner AND source.chat_key = :chat
    """), params)
    await db.execute(text("""
        INSERT INTO telegram_turns (chat_key, update_id, student_text, reply, created_at)
        SELECT :owner, update_id, student_text, reply, created_at
        FROM telegram_turns WHERE chat_key = :chat
        ON CONFLICT (chat_key, update_id) DO NOTHING
    """), params)


def account_routes(engine, require_token, consume_main_link):
    router = APIRouter(
        prefix="/internal/telegram/accounts",
        dependencies=[Depends(require_token)],
        include_in_schema=False,
    )

    async def signed_in(x_aporia_session: Annotated[str | None, Header()] = None):
        if not x_aporia_session or len(x_aporia_session) != 43:
            raise HTTPException(status_code=401)
        async with engine.connect() as db:
            row = (await db.execute(text("""
                SELECT a.owner_key, a.username, l.chat_key IS NOT NULL AS linked
                FROM aporia_web_sessions s
                JOIN aporia_accounts a USING (owner_key)
                LEFT JOIN aporia_telegram_links l USING (owner_key)
                WHERE s.token_hash = :hash AND s.expires_at > now()
            """), {"hash": digest(x_aporia_session)})).mappings().one_or_none()
        if row is None:
            raise HTTPException(status_code=401)
        return dict(row)

    async def grant(owner: str, username: str):
        token = secrets.token_urlsafe(32)
        async with engine.begin() as db:
            await db.execute(text("""
                INSERT INTO aporia_web_sessions (token_hash, owner_key, expires_at)
                VALUES (:hash, :owner, now() + interval '30 days')
            """), {"hash": digest(token), "owner": owner})
        return {"token": token, "username": username}

    @router.post("/signup")
    async def signup(user: Credentials):
        username = user.username.lower()
        owner = digest(f"web:{uuid4()}")
        salt = secrets.token_bytes(16)
        verifier = await asyncio.to_thread(password_hash, user.password, salt)
        async with engine.begin() as db:
            created = (await db.execute(text("""
                INSERT INTO aporia_accounts (owner_key, username, salt, password_hash)
                VALUES (:owner, :username, :salt, :verifier)
                ON CONFLICT (username) DO NOTHING RETURNING owner_key
            """), {"owner": owner, "username": username, "salt": salt, "verifier": verifier})).scalar_one_or_none()
        if created is None:
            raise HTTPException(status_code=409)
        return await grant(owner, username)

    @router.post("/login")
    async def login(user: Credentials):
        async with engine.connect() as db:
            row = (await db.execute(text("""
                SELECT owner_key, username, salt, password_hash FROM aporia_accounts
                WHERE username = :username
            """), {"username": user.username.lower()})).mappings().one_or_none()
        salt = row.salt if row else b"aporia-dummy-key"
        verifier = await asyncio.to_thread(password_hash, user.password, salt)
        if row is None or not hmac.compare_digest(verifier, row.password_hash):
            raise HTTPException(status_code=401)
        return await grant(row.owner_key, row.username)

    @router.post("/logout")
    async def logout(x_aporia_session: Annotated[str | None, Header()] = None):
        if x_aporia_session and len(x_aporia_session) == 43:
            async with engine.begin() as db:
                await db.execute(text("DELETE FROM aporia_web_sessions WHERE token_hash = :hash"), {
                    "hash": digest(x_aporia_session)
                })
        return {"ok": True}

    @router.get("/me")
    async def me(user=Depends(signed_in)):
        return user

    @router.post("/code")
    async def issue_code(user=Depends(signed_in)):
        if user["linked"]:
            raise HTTPException(status_code=409)
        code = secrets.token_urlsafe(24)
        async with engine.begin() as db:
            await db.execute(text("""
                INSERT INTO aporia_telegram_codes (code_hash, owner_key, expires_at)
                VALUES (:hash, :owner, now() + interval '10 minutes')
                ON CONFLICT (owner_key) DO UPDATE
                SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, used_by = NULL
            """), {"hash": digest(code), "owner": user["owner_key"]})
        return {"code": code}

    @router.post("/link")
    async def link(payload: LinkCode):
        chat = payload.chat_key
        hashed = digest(payload.code)
        async with engine.begin() as db:
            await lock_chat(db, chat)
            if await consume_main_link(db, chat, hashed):
                return {"ok": True}
            if await db.scalar(text("""
                SELECT 1 FROM ifi_main_telegram_links WHERE chat_key = :chat
            """), {"chat": chat}):
                raise HTTPException(409)
            code = (await db.execute(text("""
                SELECT owner_key, used_by FROM aporia_telegram_codes
                WHERE code_hash = :hash AND expires_at > now() FOR UPDATE
            """), {"hash": hashed})).mappings().one_or_none()
            if code is None or (code.used_by and code.used_by != chat):
                raise HTTPException(status_code=410)
            if code.used_by == chat:
                return {"ok": True}
            owner = code.owner_key
            created = (await db.execute(text("""
                INSERT INTO aporia_telegram_links (chat_key, owner_key) VALUES (:chat, :owner)
                ON CONFLICT DO NOTHING RETURNING chat_key
            """), {"chat": chat, "owner": owner})).scalar_one_or_none()
            if created is None:
                raise HTTPException(status_code=409)
            await merge_chat(db, chat, owner)
            await db.execute(text("""
                UPDATE aporia_telegram_codes SET used_by = :chat WHERE code_hash = :hash
            """), {"chat": chat, "hash": hashed})
        return {"ok": True}

    return router
