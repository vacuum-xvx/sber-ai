import asyncio
import json
import ssl
import time
from collections import deque
from urllib.parse import parse_qs
from uuid import UUID

import pytest
from pydantic import SecretStr

from app.ai import gigachat
from app.ai.gigachat import GigaChatProvider
from app.ai.provider import ProviderError
from app.contracts.evaluation import Evaluation

_FAKE_CREDENTIALS = SecretStr("test-authorization-key")
_MODEL_CONTENT = (
    '{"intent":"confusion","answer_quality":"not_applicable",'
    '"misconception":null,"confidence":0.8}'
)


def oauth_response(token="test-access-token", *, millis=False):
    expires_at = int(time.time()) + 1800
    return {
        "access_token": token,
        "expires_at": expires_at * 1000 if millis else expires_at,
    }


def chat_response(*, finish_reason="stop", **message_fields):
    message = {"role": "assistant", "content": _MODEL_CONTENT, **message_fields}
    return {"choices": [{"finish_reason": finish_reason, "message": message}]}


@pytest.fixture
def transport(monkeypatch):
    responses = deque()
    calls = []

    class FakeHTTPSConnection:
        def __init__(self, host, *, port, timeout, context):
            self.call = {
                "host": host,
                "port": port,
                "timeout": timeout,
                "context": context,
            }
            calls.append(self.call)

        def request(self, method, path, body, headers):
            self.call.update(method=method, path=path, body=body, headers=headers)

        def getresponse(self):
            status, payload = responses.popleft()
            if isinstance(payload, BaseException):
                raise payload
            if isinstance(payload, dict):
                payload = json.dumps(payload).encode()

            class Response:
                def read(self, limit):
                    return payload[:limit]

            response = Response()
            response.status = status
            return response

        def close(self):
            self.call["closed"] = True

    monkeypatch.setattr(gigachat.http.client, "HTTPSConnection", FakeHTTPSConnection)
    return responses, calls


def test_verified_tls_oauth_and_chat_with_concurrent_requests(transport):
    responses, calls = transport
    responses.extend(
        [
            (200, oauth_response(millis=True)),
            (200, chat_response()),
            (200, chat_response()),
        ]
    )
    provider = GigaChatProvider(
        _FAKE_CREDENTIALS, base_url="https://example.test/v1/", timeout_seconds=2
    )

    async def classify_twice():
        return await asyncio.gather(
            provider.classify(
                instructions="Системная инструкция", data="Данные ученика"
            ),
            provider.classify(
                instructions="Системная инструкция", data="Данные ученика"
            ),
        )

    assert asyncio.run(classify_twice()) == [_MODEL_CONTENT, _MODEL_CONTENT]
    auth, first_chat, second_chat = calls
    assert auth["host"] == "ngw.devices.sberbank.ru"
    assert auth["port"] == 9443
    assert auth["path"] == "/api/v2/oauth"
    assert auth["headers"]["Authorization"] == "Basic test-authorization-key"
    assert UUID(auth["headers"]["RqUID"]).version == 4
    assert parse_qs(auth["body"].decode()) == {"scope": ["GIGACHAT_API_PERS"]}
    for call in (first_chat, second_chat):
        assert call["host"] == "example.test"
        assert call["path"] == "/v1/chat/completions"
        assert call["headers"]["Authorization"] == "Bearer test-access-token"
        body = json.loads(call["body"])
        assert body["messages"] == [
            {"role": "system", "content": "Системная инструкция"},
            {"role": "user", "content": "Данные ученика"},
        ]
        assert body["function_call"] == "none"
        assert "functions" not in body
        assert body["response_format"] == {
            "type": "json_schema",
            "schema": Evaluation.model_json_schema(),
            "strict": True,
        }
    for call in calls:
        assert call["method"] == "POST"
        assert call["context"].check_hostname is True
        assert call["context"].verify_mode == ssl.CERT_REQUIRED
        assert call["timeout"] == 2
        assert call["closed"] is True


def test_rejected_access_token_is_refreshed_on_next_call(transport):
    responses, calls = transport
    responses.extend(
        [
            (200, oauth_response("old-token")),
            (401, b""),
            (200, oauth_response("new-token")),
            (200, chat_response()),
        ]
    )
    provider = GigaChatProvider(_FAKE_CREDENTIALS)

    async def classify_twice():
        with pytest.raises(ProviderError, match="rejected the access token"):
            await provider.classify(instructions="instruction", data="data")
        return await provider.classify(instructions="instruction", data="data")

    assert asyncio.run(classify_twice()) == _MODEL_CONTENT
    assert calls[1]["headers"]["Authorization"] == "Bearer old-token"
    assert calls[3]["headers"]["Authorization"] == "Bearer new-token"


@pytest.mark.parametrize(
    "response",
    [
        (302, b""),
        (429, b"private HTTP body"),
        (500, b"private HTTP body"),
        (200, b"invalid JSON"),
        (200, b"x" * (64 * 1024 + 1)),
        (200, ssl.SSLCertVerificationError("private TLS error")),
        (200, {}),
        (200, {"choices": []}),
        (200, chat_response(finish_reason="length")),
        (200, chat_response(role="user")),
        (200, chat_response(function_call={"name": "unexpected"})),
        (200, chat_response(tool_calls=[{"name": "unexpected"}])),
        (200, chat_response(content="")),
    ],
)
def test_bad_chat_responses_fail_closed(transport, response):
    responses, calls = transport
    responses.extend([(200, oauth_response()), response])
    provider = GigaChatProvider(_FAKE_CREDENTIALS)

    with pytest.raises(ProviderError) as error:
        asyncio.run(
            provider.classify(instructions="instruction", data="private student text")
        )

    assert "private" not in str(error.value)
    assert len(calls) == 2
    assert all(call["closed"] for call in calls)


@pytest.mark.parametrize(
    "response",
    [
        (301, b""),
        (401, b""),
        (200, {}),
        (200, {"access_token": "test", "expires_at": 1}),
    ],
)
def test_bad_oauth_responses_never_start_chat(transport, response):
    responses, calls = transport
    responses.append(response)
    provider = GigaChatProvider(_FAKE_CREDENTIALS)

    with pytest.raises(ProviderError):
        asyncio.run(provider.classify(instructions="instruction", data="data"))

    assert len(calls) == 1
    assert calls[0]["path"] == "/api/v2/oauth"


def test_total_deadline_covers_oauth(monkeypatch):
    async def stalled_post(*args, **kwargs):
        await asyncio.Event().wait()

    monkeypatch.setattr(gigachat.asyncio, "to_thread", stalled_post)
    provider = GigaChatProvider(_FAKE_CREDENTIALS, timeout_seconds=0.02)
    with pytest.raises(ProviderError, match="classification failed"):
        asyncio.run(provider.classify(instructions="instruction", data="data"))


@pytest.mark.parametrize(
    "url",
    [
        "http://api.giga.chat",
        "https://user@example.test",
        "https://example.test?x=1",
        "file:///tmp",
    ],
)
def test_unsafe_base_url_is_rejected(url):
    with pytest.raises(ValueError, match="must use HTTPS"):
        GigaChatProvider(_FAKE_CREDENTIALS, base_url=url)


@pytest.mark.parametrize(
    ("chat_status", "media_type", "model"),
    [
        (200, "text/plain", "text-model"),
        (200, "image/png", "image-model"),
        (500, "image/png", "image-model"),
    ],
)
def test_material_is_deleted_after_completion_or_error(
    transport, chat_status, media_type, model
):
    responses, calls = transport
    responses.extend(
        [
            (200, oauth_response()),
            (201, {"id": "test-file"}),
            (chat_status, chat_response()),
            (503, b""),
            (200, {"deleted": True}),
        ]
    )
    provider = GigaChatProvider(
        _FAKE_CREDENTIALS, model="text-model", image_model="image-model"
    )

    async def request():
        return await provider.generate_json(
            instructions="instruction",
            data="data",
            schema={},
            attachment=("material", b"sample material", media_type),
        )

    if chat_status == 200:
        assert asyncio.run(request()) == _MODEL_CONTENT
    else:
        with pytest.raises(ProviderError):
            asyncio.run(request())

    _, upload, completion, delete, retry = calls
    assert upload["path"] == "/v1/files"
    assert b'name="purpose"' in upload["body"]
    assert b"sample material" in upload["body"]
    assert json.loads(completion["body"])["model"] == model
    assert json.loads(completion["body"])["messages"][1]["attachments"] == ["test-file"]
    assert delete["path"] == retry["path"] == "/v1/files/test-file/delete"


def test_catalog_runner_sends_question_decision_schema_over_gigachat_transport(
    transport,
):
    from uuid import uuid4

    from app.contracts.session import SessionState, StudentMessage
    from app.orchestration.catalog import CatalogRunner, QuestionDecision, catalog_task

    responses, calls = transport
    responses.extend(
        [
            (200, oauth_response()),
            (200, chat_response(content='{"redirect":false,"index":1}')),
        ]
    )
    task = catalog_task("task-limit-no-lhopital")
    state = SessionState(session_id=uuid4(), task_id=task.task_id, task=task)
    runner = CatalogRunner(
        GigaChatProvider(_FAKE_CREDENTIALS, base_url="https://example.test/v1/")
    )
    message = StudentMessage(
        session_id=state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Я застрял",
    )
    result = asyncio.run(runner.run_turn(message, state))
    assert (
        result.reply.reply == "При каком условии сокращение не меняет значение дроби?"
    )
    assert (
        json.loads(calls[-1]["body"])["response_format"]["schema"]
        == QuestionDecision.model_json_schema()
    )
