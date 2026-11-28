"""Smoke-test the website and bot against an isolated, migrated PostgreSQL database."""

import asyncio
import os
from secrets import token_urlsafe
from uuid import uuid4

from httpx import ASGITransport, AsyncClient

from app.api.dependencies import auth_cookie_name
from telegram_backend import app
from web_accounts import digest


class TestLearningAI:
    async def next_question(self, subject, title, concepts, messages, material=None):
        return ["Предел"], "Что происходит с аргументом?"


async def verify_main_account_link():
    container = app.state.container
    container.personal_learning_ai = TestLearningAI()
    origin = container.settings.auth_public_url.rstrip("/")
    cookie = auth_cookie_name(container.settings, "session")
    internal = {"Authorization": f"Bearer {os.environ['TELEGRAM_BACKEND_KEY']}"}
    chat = digest(str(uuid4()))
    stranger = digest(str(uuid4()))
    account_token = token_urlsafe(32)
    another_token = token_urlsafe(32)

    async with app.router.lifespan_context(app):
        for token in (account_token, another_token):
            await container.auth_repo.create_login(
                "telegram", "https://oauth.telegram.org", str(uuid4()), token, None
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url=origin) as client:
            auth = {"Origin": origin, "Cookie": f"{cookie}={account_token}"}
            another = {"Origin": origin, "Cookie": f"{cookie}={another_token}"}
            link_url = "/api/telegram/link"
            link_command = "/internal/telegram/accounts/link"
            assert (await client.post(link_url, headers={"Origin": origin}, json={})).status_code == 401
            assert (await client.get(link_url, headers=auth)).json()["linked"] is False

            started = await client.post("/api/sessions", headers=auth, json={"topic_id": "task-limit"})
            assert started.status_code == 201, started.text
            session_id = started.json()["session_id"]
            assert (await client.post(link_url, headers=another, json={"session_id": session_id})).status_code == 404
            assert (await client.post(link_url, headers={**auth, "Origin": "https://other.invalid"}, json={})).status_code == 403
            issued = await client.post(link_url, headers=auth, json={"session_id": session_id})
            assert issued.status_code == 200, issued.text
            code = issued.json()["url"].split("?start=link_")[1]
            assert (await client.post(link_command, headers=internal, json={"chat_key": chat, "code": code})).status_code == 200
            assert (await client.post(link_command, headers=internal, json={"chat_key": stranger, "code": code})).status_code == 410

            linked = (await client.get(link_url, headers=auth)).json()
            assert linked["linked"] and linked["session"] == {"session_id": session_id, "topic_id": "task-limit"}, linked
            assert (await client.get(link_url, headers=another)).json()["linked"] is False
            route = f"/internal/telegram/learning/{chat}/sessions"
            assert (await client.get(f"{route}/{session_id}")).status_code == 401
            assert (await client.get(f"{route}/{uuid4()}", headers=internal)).status_code == 404
            snapshot = (await client.get(f"{route}/{session_id}", headers=internal)).json()
            assert snapshot["session_id"] == session_id

            message = "Подставляю аргумент в числитель и знаменатель."
            reply = await client.post(f"{route}/{session_id}/messages", headers=internal, json={
                "client_message_id": str(uuid4()), "message": message,
            })
            assert reply.status_code == 200, reply.text
            history = await client.get(f"/api/sessions/{session_id}/messages", headers=auth)
            assert any(item["text"] == message for item in history.json()["messages"])

            practice = await client.post(route, headers=internal, json={"topic_id": "task-newton-second"})
            assert practice.status_code == 200, practice.text
            selected_task = practice.json()
            assert selected_task["task"]["topic_id"] == "task-newton-second"
            practice_id = selected_task["session_id"]
            assert (await client.get(f"/api/sessions/{practice_id}", headers=auth)).status_code == 200
            assert (await client.get(f"/api/sessions/{practice_id}", headers=another)).status_code == 404

            created = await client.post("/api/courses", headers=auth, json={
                "subject": "math", "title": "Матанализ",
            })
            assert created.status_code == 201, created.text
            course = created.json()
            planned = await client.post(f"/api/courses/{course['id']}/plan", headers=auth, json={
                "revision": course["revision"], "topics": ["Пределы"],
            })
            assert planned.status_code == 200, planned.text
            course = planned.json()
            learning = f"/internal/telegram/learning/{chat}"
            listed = await client.get(f"{learning}/courses?subject=math", headers=internal)
            assert listed.json() == [course], listed.text
            unauthenticated = await client.get(
                f"/internal/telegram/learning/{stranger}/courses?subject=math", headers=internal,
            )
            assert unauthenticated.status_code == 404
            assert unauthenticated.json()["error"]["code"] == "telegram_not_linked"

            topic = await client.post(f"{learning}/topic-dialogues", headers=internal, json={
                "subject": "math",
                "course_topic": {"course_id": course["id"], "index": 0, "revision": course["revision"]},
                "client_request_id": str(uuid4()),
            })
            assert topic.status_code == 200, topic.text
            topic = topic.json()
            topic_id = topic["id"]
            details = await client.get(f"{learning}/courses/{course['id']}", headers=internal)
            assert details.json()["dialogues"][0]["id"] == topic_id, details.text
            sent = await client.post(f"{learning}/topic-dialogues/{topic_id}/messages", headers=internal, json={
                "text": message, "revision": topic["revision"], "client_request_id": str(uuid4()),
            })
            assert sent.status_code == 200, sent.text
            shared = await client.get(f"/api/topic-dialogues/{topic_id}", headers=auth)
            assert shared.json() == sent.json() and any(item["text"] == message for item in shared.json()["messages"])
            assert (await client.get(f"/api/topic-dialogues/{topic_id}", headers=another)).status_code == 404


if __name__ == "__main__":
    asyncio.run(verify_main_account_link())
    print("Main-account link, task catalog, and shared course history passed.")
