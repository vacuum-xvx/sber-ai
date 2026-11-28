"""Link Telegram chats to authenticated accounts from the main application."""

import re
from secrets import token_urlsafe
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import text

from app.api import personal_learning
from app.api.dependencies import check_auth_origin, get_current_user, get_session_service
from app.contracts.api import CreateSessionRequest, PostMessageRequest
from app.contracts.auth import CurrentUserResponse
from app.contracts.personal_learning import Course, Subject, TopicDialogue, TopicDialogueStart, TopicTurn
from app.core.errors import AppError
from app.core.service import SessionService
from web_accounts import digest, merge_chat, resolve_owner


async def create_main_link_tables(db):
    await db.execute(text("""
        CREATE TABLE IF NOT EXISTS ifi_main_telegram_links (
            chat_key varchar(64) PRIMARY KEY,
            user_id uuid NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE
        )
    """))
    await db.execute(text("""
        CREATE TABLE IF NOT EXISTS ifi_main_telegram_codes (
            code_hash varchar(64) PRIMARY KEY,
            user_id uuid NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
            session_id uuid REFERENCES sessions(session_id) ON DELETE SET NULL,
            expires_at timestamptz NOT NULL,
            used_by varchar(64)
        )
    """))


class LinkRequest(BaseModel):
    session_id: UUID | None = None


async def consume_main_link(db, chat_key, code):
    # The caller holds the same chat lock used to persist bot turns.
    row = (await db.execute(text("""
        SELECT user_id, session_id, used_by FROM ifi_main_telegram_codes
        WHERE code_hash = :code AND expires_at > now() FOR UPDATE
    """), {"code": code})).mappings().one_or_none()
    if row is None:
        return False
    if row.used_by == chat_key:
        return True
    if row.used_by:
        raise HTTPException(410)

    previous_owner = await resolve_owner(db, chat_key)
    params = {"chat": chat_key, "user": row.user_id, "session": row.session_id}
    await db.execute(text("""
        INSERT INTO ifi_main_telegram_links (chat_key, user_id)
        VALUES (:chat, :user) ON CONFLICT DO NOTHING
    """), params)
    linked = await db.scalar(text("""
        SELECT user_id FROM ifi_main_telegram_links WHERE chat_key = :chat
    """), params)
    if linked != row.user_id:
        raise HTTPException(409)
    owner_key = digest(f"main:{row.user_id}")
    if previous_owner != owner_key:
        await merge_chat(db, previous_owner, owner_key)
    if row.session_id:
        changed = await db.scalar(text("""
            INSERT INTO telegram_chats (chat_key, state, revision)
            SELECT :owner,
                jsonb_build_object('sharedId', s.session_id, 'owned', true, 'subject',
                    CASE s.state_snapshot #>> '{task,public,topic_id}'
                        WHEN 'task-newton-second' THEN 'physics'
                        WHEN 'task-momentum' THEN 'physics'
                        WHEN 'task-limit' THEN 'math'
                        WHEN 'task-integration' THEN 'math'
                        ELSE 'cs'
                    END), 1
            FROM sessions s WHERE s.session_id = :session AND s.owner_id = :user
            ON CONFLICT (chat_key) DO UPDATE SET
                state = EXCLUDED.state, revision = telegram_chats.revision + 1
            RETURNING chat_key
        """), {**params, "owner": owner_key})
        if changed is None:
            raise HTTPException(404)
    await db.execute(text("""
        UPDATE ifi_main_telegram_codes SET used_by = :chat WHERE code_hash = :code
    """), {"chat": chat_key, "code": code})
    return True


def main_link_routes(engine, settings, require_token, bot_username):
    router = APIRouter(include_in_schema=False)
    current_user = Annotated[CurrentUserResponse | None, Depends(get_current_user)]
    service = Annotated[SessionService, Depends(get_session_service)]

    @router.get("/api/telegram/link")
    async def status(response: Response, user: current_user):
        response.headers["Cache-Control"] = "no-store"
        providers = [name for name, client in (
            ("telegram", settings.telegram_client_id), ("sber", settings.sber_id_client_id),
        ) if client]
        if user is None:
            return {"signed_in": False, "linked": False, "providers": providers}
        async with engine.connect() as db:
            link = await db.scalar(text("""
                SELECT chat_key FROM ifi_main_telegram_links WHERE user_id = :user
            """), {"user": user.user_id})
            session = None
            if link:
                owner = await resolve_owner(db, link)
                session = (await db.execute(text("""
                    SELECT s.session_id, s.state_snapshot #>> '{task,public,topic_id}' AS topic_id
                    FROM telegram_chats c JOIN sessions s
                    ON CAST(s.session_id AS text) = c.state ->> 'sharedId'
                    WHERE c.chat_key = :owner AND s.owner_id = :user
                """), {"owner": owner, "user": user.user_id})).mappings().one_or_none()
        return {"signed_in": True, "linked": link is not None, "session": dict(session) if session else None}

    @router.post("/api/telegram/link")
    async def issue(request: Request, response: Response, data: LinkRequest, user: current_user):
        check_auth_origin(request, settings)
        if user is None:
            raise HTTPException(401)
        code = token_urlsafe(24)
        params = {"user": user.user_id, "session": data.session_id, "code": digest(code)}
        async with engine.begin() as db:
            if data.session_id and not await db.scalar(text("""
                SELECT 1 FROM sessions WHERE session_id = :session AND owner_id = :user
            """), params):
                raise HTTPException(404)
            await db.execute(text("""
                INSERT INTO ifi_main_telegram_codes (user_id, session_id, code_hash, expires_at)
                VALUES (:user, :session, :code, now() + interval '10 minutes')
                ON CONFLICT (user_id) DO UPDATE SET session_id = EXCLUDED.session_id,
                    code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, used_by = NULL
            """), params)
        response.headers["Cache-Control"] = "no-store"
        return {"url": f"https://t.me/{bot_username}?start=link_{code}"}

    async def linked_user(chat_key: str):
        if not re.fullmatch(r"[a-f0-9]{64}", chat_key):
            raise HTTPException(404)
        async with engine.connect() as db:
            user = await db.scalar(text("""
                SELECT user_id FROM ifi_main_telegram_links WHERE chat_key = :chat
            """), {"chat": chat_key})
        if user is None:
            raise AppError("Telegram ещё не привязан.", status_code=404, code="telegram_not_linked")
        return user

    learning = "/internal/telegram/learning/{chat_key}"
    prefix = learning + "/sessions"
    internal = [Depends(require_token)]
    owner = Annotated[UUID, Depends(linked_user)]

    async def check_session(session_id: UUID, user: owner):
        async with engine.connect() as db:
            if not await db.scalar(text("""
                SELECT 1 FROM sessions WHERE session_id = :id AND owner_id = :user
            """), {"id": session_id, "user": user}):
                raise HTTPException(404)

    allowed = [*internal, Depends(check_session)]

    @router.post(prefix, dependencies=internal)
    async def start(tutor: service, user: owner, data: CreateSessionRequest | None = None):
        snapshot, _ = await tutor.create_session(
            owner_id=user, topic_id=data.topic_id if data else None
        )
        return snapshot

    @router.get(prefix + "/{session_id}", dependencies=allowed)
    async def snapshot(session_id: UUID, tutor: service):
        result, _ = await tutor.get_session(session_id)
        return result

    @router.get(prefix + "/{session_id}/messages", dependencies=allowed)
    async def history(session_id: UUID, tutor: service, cursor: str | None = None):
        return await tutor.get_history(session_id, cursor=cursor, limit=100)

    @router.post(prefix + "/{session_id}/messages", dependencies=allowed)
    async def post(
        session_id: UUID, data: PostMessageRequest, tutor: service,
        if_match: Annotated[str | None, Header()] = None,
    ):
        result, _ = await tutor.post_message(session_id, data, if_match=if_match)
        return result

    @router.get(learning + "/courses", dependencies=internal, response_model=list[Course])
    async def courses(subject: Subject, user: owner, repo: personal_learning.Repository):
        return await personal_learning.list_courses(subject, user, repo)

    @router.get(learning + "/courses/{course_id}", dependencies=internal)
    async def course(course_id: UUID, user: owner, repo: personal_learning.Repository):
        record = await repo.course(user, course_id)
        if record is None:
            raise HTTPException(404)
        dialogues = await personal_learning.list_dialogues(record.subject, user, repo)
        return {
            "course": Course.model_validate(record, from_attributes=True),
            "dialogues": [dict(item) for item in dialogues if item["course_id"] == course_id],
        }

    @router.post(learning + "/topic-dialogues", dependencies=internal, response_model=TopicDialogue)
    async def start_topic(
        data: TopicDialogueStart, user: owner,
        repo: personal_learning.Repository, ai: personal_learning.LearningAI,
    ):
        return await personal_learning.start_dialogue(data, user, repo, ai)

    @router.get(learning + "/topic-dialogues/{dialogue_id}", dependencies=internal, response_model=TopicDialogue)
    async def topic(dialogue_id: UUID, user: owner, repo: personal_learning.Repository):
        return await personal_learning.get_dialogue(dialogue_id, user, repo)

    @router.post(learning + "/topic-dialogues/{dialogue_id}/messages", dependencies=internal)
    async def post_topic(
        dialogue_id: UUID, data: TopicTurn, user: owner,
        repo: personal_learning.Repository, ai: personal_learning.LearningAI,
    ):
        return await personal_learning.send_message(dialogue_id, data, user, repo, ai)

    return router
