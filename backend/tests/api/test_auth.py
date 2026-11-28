import asyncio
import logging
import ssl
from base64 import b64encode, urlsafe_b64encode
from hashlib import sha256
from time import time
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI
from sqlalchemy import text

from app.config import Settings
from app.core import auth
from app.main import _RedactAuthCallbackQuery, create_app
from tests.api.conftest import MockTestDomain, MockTestTurnRunner

BASE = "https://api.aporia.example"
FRONTEND = "https://aporia.example"
SBER_CLIENT = "mock-sber-client"
TELEGRAM_CLIENT = "12345"
ORIGIN = {"origin": FRONTEND}
SESSION_COOKIE = "__Host-aporia_session"
ATTEMPT_COOKIE = "__Host-aporia_login"


@pytest.fixture
def auth_settings(test_settings: Settings) -> Settings:
    return Settings(
        _env_file=None,
        database_url=test_settings.database_url,
        auth_required=True,
        auth_public_url=BASE,
        auth_success_url=FRONTEND + "/",
        backend_cors_origins=FRONTEND,
        telegram_client_id=TELEGRAM_CLIENT,
        telegram_client_secret="mock-telegram-secret",
        sber_id_environment="production",
        sber_id_client_id=SBER_CLIENT,
        sber_id_client_secret="mock-sber-secret",
        sber_id_cert_file="mock.pem",
        sber_id_key_file="mock.key",
    )


class MockProvider:
    """[MOCK TEST DOUBLE] Simulates the two providers over httpx transport."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.public_key = jwt.algorithms.RSAAlgorithm.to_jwk(
            self.key.public_key(), as_dict=True
        )
        self.public_key.update(kid="mock-key", alg="RS256", use="sig")
        self.requests: list[httpx.Request] = []
        self.challenge: dict[str, list[str]] = {}
        self.sber_tls = ssl.create_default_context()
        self.tls_checks: list[ssl.SSLContext | bool] = []
        self.token_changes: dict = {}
        self.signing_key = self.key
        self.profile_subject = "mock-provider-subject"
        self.outage = False
        monkeypatch.setattr(auth, "_sber_tls", lambda _: self.sber_tls)
        monkeypatch.setattr(auth, "_http_client", self.client)

    def client(self, verify: ssl.SSLContext | bool) -> httpx.AsyncClient:
        self.tls_checks.append(verify)
        return httpx.AsyncClient(transport=httpx.MockTransport(self.handle))

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.outage:
            return httpx.Response(503)
        if request.url.path == "/.well-known/jwks.json":
            return httpx.Response(200, json={"keys": [self.public_key]})
        if request.url.path.endswith("/userinfo"):
            assert request.headers["authorization"] == "Bearer mock-access-token"
            return httpx.Response(200, json={"sub": self.profile_subject})
        if request.url.path == "/api/v2/auth/completed":
            return httpx.Response(204)

        sber = request.url.host == "oauth.sber.ru"
        form = parse_qs(request.content.decode())
        assert form["redirect_uri"] == self.challenge["redirect_uri"]
        assert form["grant_type"] == ["authorization_code"]
        assert len(form["code_verifier"][0]) == 43
        verifier = form["code_verifier"][0].encode()
        challenge = urlsafe_b64encode(sha256(verifier).digest()).decode().rstrip("=")
        assert [challenge] == self.challenge["code_challenge"]

        now = int(time())
        claims = {
            "iss": "id.sber.ru" if sber else auth.TELEGRAM_ISSUER,
            "aud": SBER_CLIENT if sber else TELEGRAM_CLIENT,
            "iat": now - 5,
            "exp": now + 300,
            "sub": "mock-provider-subject",
            **self.token_changes,
        }
        if sber:
            assert form["client_secret"] == ["mock-sber-secret"]
            claims["nonce"] = self.token_changes.get(
                "nonce", self.challenge["nonce"][0]
            )
            token = jwt.encode(claims, "", algorithm="none")
        else:
            credentials = b64encode(f"{TELEGRAM_CLIENT}:mock-telegram-secret".encode())
            assert request.headers["authorization"] == f"Basic {credentials.decode()}"
            assert form["client_id"] == [TELEGRAM_CLIENT]
            token = jwt.encode(
                claims, self.signing_key, algorithm="RS256", headers={"kid": "mock-key"}
            )
        return httpx.Response(
            200, json={"access_token": "mock-access-token", "id_token": token}
        )

    async def start(self, client: httpx.AsyncClient, provider: str) -> dict[str, str]:
        response = await client.get(f"/api/auth/{provider}/start")
        assert response.status_code == 302
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["referrer-policy"] == "no-referrer"
        assert "Secure" in response.headers["set-cookie"]
        self.challenge = parse_qs(urlsplit(response.headers["location"]).query)
        assert self.challenge["scope"] == ["openid"]
        return {"state": self.challenge["state"][0], "code": "mock-code"}


def _client(app: FastAPI) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url=BASE, headers=ORIGIN
    )


@pytest.mark.anyio
async def test_login_and_learning_ownership(
    auth_settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    provider = MockProvider(monkeypatch)
    runner = MockTestTurnRunner()
    app = create_app(auth_settings, domain=MockTestDomain(), turn_runner=runner)
    async with (
        app.router.lifespan_context(app),
        _client(app) as owner,
        _client(app) as other,
    ):
        callback = "/api/auth/telegram/callback"
        assert (await owner.post("/api/sessions")).status_code == 401
        params = await provider.start(owner, "telegram")
        assert (await other.get(callback, params=params)).status_code == 401
        assert not provider.requests
        finished = await owner.get(callback, params=params)
        assert finished.status_code == 303
        assert finished.headers["location"] == FRONTEND + "/"
        assert "HttpOnly" in finished.headers["set-cookie"]
        parent = (await owner.get("/api/auth/me")).json()
        assert parent["provider"] == "telegram"
        old_cookie = owner.cookies[SESSION_COOKIE]
        renewed_params = await provider.start(owner, "telegram")
        assert (await owner.get(callback, params=renewed_params)).status_code == 303
        assert (await owner.get("/api/auth/me")).json() == parent
        assert (
            await other.get(
                "/api/auth/me", headers={"cookie": f"{SESSION_COOKIE}={old_cookie}"}
            )
        ).status_code == 401

        result = await owner.post("/api/sessions")
        assert result.status_code == 201
        assert (
            await owner.post("/api/sessions", headers={"origin": "https://bad.example"})
        ).status_code == 403
        session = f"/api/sessions/{result.json()['session_id']}"
        for path in (session, session + "/messages", session + "/progress"):
            assert (await other.get(path)).status_code == 401
            assert (await owner.get(path)).status_code == 200

        payload = {"client_message_id": str(uuid4()), "message": "[MOCK] Моя попытка"}
        message = await owner.post(session + "/messages", json=payload)
        assert message.status_code == 200

        sber_params = await provider.start(other, "sber")
        assert (await other.get(callback, params=sber_params)).status_code == 401
        assert (
            await other.get("/api/auth/sber/callback", params=sber_params)
        ).status_code == 303
        assert provider.tls_checks == [True, True, provider.sber_tls]
        token, userinfo, completed = provider.requests[-3:]
        assert (
            token.headers["rquid"]
            == userinfo.headers["x-introspect-rquid"]
            == completed.headers["rquid"]
        )
        other_user = (await other.get("/api/auth/me")).json()
        assert other_user["provider"] == "sber"
        assert other_user["user_id"] != parent["user_id"]
        for path in (session, session + "/messages", session + "/progress"):
            assert (await other.get(path)).status_code == 404
        assert (
            await other.post(session + "/messages", json=payload)
        ).status_code == 404
        assert len(runner.run_turn_calls) == 1

        current_cookie = owner.cookies[SESSION_COOKIE]
        assert (await owner.post("/api/auth/logout")).status_code == 204
        assert (
            await owner.get(
                "/api/auth/me", headers={"cookie": f"{SESSION_COOKIE}={current_cookie}"}
            )
        ).status_code == 401

        guest_app = create_app(
            auth_settings.model_copy(update={"auth_required": False}),
            engine=app.state.container.engine,
            domain=MockTestDomain(),
            turn_runner=runner,
        )
        async with _client(guest_app) as guest:
            assert (await guest.get(session)).status_code == 404
            guest_result = await guest.post("/api/sessions")
            assert guest_result.status_code == 201
            guest_session = f"/api/sessions/{guest_result.json()['session_id']}"
            assert (await guest.get(guest_session)).status_code == 200
            assert (await other.get(guest_session)).status_code == 404


@pytest.mark.anyio
async def test_attempt_and_cookie_expiry_and_concurrent_callback(
    auth_settings, monkeypatch
) -> None:
    provider = MockProvider(monkeypatch)
    app = create_app(auth_settings)
    callback = "/api/auth/telegram/callback"
    async with app.router.lifespan_context(app), _client(app) as browser:
        params = await provider.start(browser, "telegram")
        async with app.state.container.engine.begin() as db:
            await db.execute(text("UPDATE login_attempts SET expires_at = now()"))
        assert (await browser.get(callback, params=params)).status_code == 401
        assert not provider.requests

        params = await provider.start(browser, "telegram")
        cookie = {"cookie": f"{ATTEMPT_COOKIE}={browser.cookies[ATTEMPT_COOKIE]}"}
        results = await asyncio.gather(
            *(browser.get(callback, params=params, headers=cookie) for _ in range(2))
        )
        assert sorted(result.status_code for result in results) == [303, 401]
        assert len(provider.requests) == 2
        assert (await browser.get("/api/auth/me")).status_code == 200
        async with app.state.container.engine.begin() as db:
            await db.execute(text("UPDATE login_sessions SET expires_at = now()"))
        assert (await browser.get("/api/auth/me")).status_code == 401


@pytest.mark.parametrize(
    "case,expected",
    [
        ("bad_audience", 401),
        ("expired", 401),
        ("bad_signature", 401),
        ("bad_nonce", 401),
        ("bad_profile", 401),
        ("denied", 401),
        ("offline", 502),
    ],
)
@pytest.mark.anyio
async def test_provider_failure_never_creates_login(
    auth_settings, monkeypatch, case, expected
) -> None:
    provider = MockProvider(monkeypatch)
    sber = case in {"bad_nonce", "bad_profile"}
    service = "sber" if sber else "telegram"
    app = create_app(auth_settings)
    async with app.router.lifespan_context(app), _client(app) as browser:
        params = await provider.start(browser, service)
        if case == "bad_audience":
            provider.token_changes["aud"] = "wrong-client"
        elif case == "expired":
            provider.token_changes["exp"] = int(time()) - 1
        elif case == "bad_signature":
            provider.signing_key = rsa.generate_private_key(
                public_exponent=65537, key_size=2048
            )
        elif case == "bad_nonce":
            provider.token_changes["nonce"] = "wrong-nonce"
        elif case == "bad_profile":
            provider.profile_subject = "wrong-subject"
        elif case == "denied":
            params = {"state": params["state"], "error": "access_denied"}
        elif case == "offline":
            provider.outage = True
        result = await browser.get(f"/api/auth/{service}/callback", params=params)
        assert result.status_code == expected
        assert SESSION_COOKIE not in browser.cookies
        assert (await browser.get("/api/auth/me")).status_code == 401


def test_callback_access_log_drops_query() -> None:
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "",
        0,
        "%s %s %s %s %s",
        (
            "127.0.0.1",
            "GET",
            "/api/auth/sber/callback?code=mock-code&state=mock-state",
            "1.1",
            303,
        ),
        None,
    )
    assert _RedactAuthCallbackQuery().filter(record)
    assert record.getMessage() == "127.0.0.1 GET /api/auth/sber/callback 1.1 303"
