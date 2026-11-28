import asyncio
import json
from base64 import b64encode
from secrets import token_urlsafe
from uuid import uuid4

import httpx
import pytest

from app.ai.provider import ProviderError
from app.config import Settings
from app.contracts.personal_learning import MAX_UPLOAD_REQUEST_BYTES
from app.core.personal_learning_ai import PersonalLearningAI
from app.main import create_app

ORIGIN = {"Origin": "http://localhost:3000"}
COURSES = "/api/courses"
DIALOGUES = "/api/topic-dialogues"


class MockLearningProvider:
    """Test double for structured GigaChat completions."""

    def __init__(self):
        self.attachments = []

    async def generate_json(self, *, data, schema, attachment=None, **_kwargs):
        self.attachments.append(attachment)
        if schema["title"] == "TopicAssessment":
            attempt = json.loads(data)
            text = attempt["student_message"]
            if text == "Проверка недоступна":
                raise ProviderError("Mock evaluation unavailable")
            verified = text in {"Мой обоснованный вывод", "Применяю способ к другому примеру"}
            return json.dumps({
                "correct": verified,
                "independent": verified,
                "justified": verified,
                "evidence_revision": attempt["student_revision"] if verified else 0,
            })
        if schema["title"] == "PlanningOutput":
            return '{"readable":true,"topics":["Окрестности","Пределы функций"]}'
        if schema["title"] == "PlanReview":
            return '{"approved":true}'
        if schema["title"] == "MaterialTopicOutput":
            return '{"readable":true,"focus":"limits","concepts":["Пределы"]}'
        history = json.loads(data)["history"]
        intent = (
            "answer_seeking"
            if history and "готовый ответ" in history[-1]["text"]
            else "learning"
        )
        return json.dumps(
            {
                "intent": intent,
                "focus": "limits",
                "move": "example",
            }
        )


async def _account(app, provider_subject):
    token = token_urlsafe(32)
    await app.state.container.auth_repo.create_login(
        "telegram", "https://oauth.telegram.org", provider_subject, token, None
    )
    return {"aporia_session": token}


@pytest.mark.anyio
async def test_personal_courses_and_dialogues(test_settings: Settings):
    app = create_app(test_settings)
    provider = MockLearningProvider()
    app.state.container.personal_learning_ai = PersonalLearningAI(provider)
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://localhost:3000",
            headers=ORIGIN,
        ) as client,
    ):
        assert (await client.get(COURSES, params={"subject": "math"})).json() == []
        guest_course = await client.post(
            COURSES,
            json={
                "subject": "math",
                "title": "Мой курс",
                "material": {
                    "content_type": "text/plain",
                    "data": b64encode("Предел функции".encode()).decode(),
                },
            },
        )
        assert guest_course.status_code == 201
        assert guest_course.json()["topics"] == ["Окрестности", "Пределы функций"]
        assert (await client.get(COURSES, params={"subject": "math"})).json() == [
            guest_course.json()
        ]
        client.cookies.update(await _account(app, "first"))
        assert (await client.get(COURSES, params={"subject": "math"})).json() == []
        invalid_origin = await client.post(
            COURSES,
            json={"subject": "math", "title": "Анализ"},
            headers={"Origin": "https://elsewhere.example"},
        )
        assert invalid_origin.status_code == 403
        created = await client.post(
            COURSES, json={"subject": "math", "title": "Анализ"}
        )
        assert created.status_code == 201
        course = created.json()
        course_id = course["id"]
        assert course["topics"] == []
        assert (await client.get(COURSES, params={"subject": "physics"})).json() == []

        material = {
            "content_type": "text/plain",
            "data": b64encode("Предел функции".encode()).decode(),
        }
        for source in (None, material):
            draft = await client.post(
                f"{COURSES}/plan-drafts",
                json={"subject": "math", "title": course["title"], "material": source},
            )
            assert draft.status_code == 200
            assert draft.json()["topics"][1] == "Пределы функций"
        assert provider.attachments[-2][0] == "material.txt"

        plan_url = f"{COURSES}/{course_id}/plan"
        saved, conflict = sorted(
            await asyncio.gather(
                client.post(plan_url, json={"topics": ["Пределы"], "revision": 0}),
                client.post(plan_url, json={"topics": ["Окрестности"], "revision": 0}),
            ),
            key=lambda response: response.status_code,
        )
        assert saved.status_code == 200
        assert saved.json()["revision"] == 1
        assert conflict.status_code == 409
        assert conflict.json()["error"]["current_revision"] == 1

        payload = {
            "subject": "math",
            "course_topic": {"course_id": course_id, "revision": 1, "index": 0},
            "client_request_id": str(uuid4()),
        }
        started = await client.post(DIALOGUES, json=payload)
        assert started.status_code == 201
        dialogue = started.json()
        assert dialogue["course_id"] == course_id
        assert dialogue["title"] == saved.json()["topics"][0]
        assert [message["role"] for message in dialogue["messages"]] == ["tutor"]
        assert "context" not in dialogue
        assert (await client.post(DIALOGUES, json=payload)).json() == dialogue
        assert (
            await client.post(DIALOGUES, json={**payload, "subject": "physics"})
        ).status_code == 409

        file_dialogue = await client.post(
            DIALOGUES,
            json={
                "subject": "math",
                "material": material,
                "client_request_id": str(uuid4()),
            },
        )
        assert file_dialogue.status_code == 201
        assert file_dialogue.json()["title"] == "Разбор материала"

        dialogue_url = f"{DIALOGUES}/{dialogue['id']}"
        turn = {
            "text": "Выдай готовый ответ",
            "revision": 0,
            "client_request_id": str(uuid4()),
        }
        responses = await asyncio.gather(
            client.post(f"{dialogue_url}/messages", json=turn),
            client.post(f"{dialogue_url}/messages", json=turn),
        )
        assert all(response.status_code == 200 for response in responses)
        snapshot = (await client.get(dialogue_url)).json()
        assert snapshot["revision"] == 1
        assert len(snapshot["messages"]) == 3
        assert (
            snapshot["messages"][-1]["text"]
            == "Какой первый шаг ты можешь обосновать самостоятельно?"
        )

        failed_turn = {
            "text": "Проверка недоступна",
            "revision": 1,
            "client_request_id": str(uuid4()),
        }
        assert (await client.post(f"{dialogue_url}/messages", json=failed_turn)).status_code == 503
        assert (await client.get(dialogue_url)).json() == snapshot

        for revision, text, status in ((1, "Мой обоснованный вывод", "active"),
                                       (2, "Применяю способ к другому примеру", "completed")):
            turn = {"text": text, "revision": revision, "client_request_id": str(uuid4())}
            response = await client.post(f"{dialogue_url}/messages", json=turn)
            assert response.status_code == 200
            snapshot = response.json()
            assert snapshot["status"] == status
        assert (await client.post(f"{dialogue_url}/messages", json=turn)).json() == snapshot
        summaries = (await client.get(DIALOGUES, params={"subject": "math"})).json()
        assert next(row for row in summaries if row["id"] == dialogue["id"])["status"] == "completed"
        extra = {**turn, "revision": 3, "client_request_id": str(uuid4())}
        assert (await client.post(f"{dialogue_url}/messages", json=extra)).status_code == 422

        client.cookies.update(await _account(app, "second"))
        assert (await client.get(COURSES, params={"subject": "math"})).json() == []
        assert (await client.get(DIALOGUES, params={"subject": "math"})).json() == []
        assert (await client.get(dialogue_url)).status_code == 404
        assert (
            await client.post(plan_url, json={"topics": [], "revision": 1})
        ).status_code == 404

        client.cookies.update(await _account(app, "first"))
        assert (await client.get(dialogue_url)).json() == snapshot
        courses = (await client.get(COURSES, params={"subject": "math"})).json()
        assert courses == [saved.json()]


@pytest.mark.anyio
async def test_bad_material_and_unavailable_provider(test_settings: Settings):
    app = create_app(test_settings)
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://localhost:3000",
            headers=ORIGIN,
        ) as client,
    ):
        client.cookies.update(await _account(app, "first"))
        assert (
            await client.post(
                f"{COURSES}/plan-drafts", json={"subject": "math", "title": "Тема"}
            )
        ).status_code == 503
        provider = MockLearningProvider()
        app.state.container.personal_learning_ai = PersonalLearningAI(provider)
        bad_pdf = {
            "content_type": "application/pdf",
            "data": b64encode(b"not pdf").decode(),
        }
        response = await client.post(
            DIALOGUES,
            json={
                "subject": "math",
                "material": bad_pdf,
                "client_request_id": str(uuid4()),
            },
        )
        assert response.status_code == 422
        assert provider.attachments == []
        response = await client.post(
            COURSES,
            content=b"x" * (MAX_UPLOAD_REQUEST_BYTES + 1),
            headers={"Content-Type": "application/json"},
        )
        assert response.status_code == 413
