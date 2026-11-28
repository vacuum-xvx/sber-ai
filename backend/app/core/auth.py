import base64
import ssl
from dataclasses import dataclass
from hashlib import sha256
from secrets import compare_digest, token_urlsafe
from time import time
from typing import Any
from urllib.parse import urlencode
from uuid import uuid4

import httpx
import jwt

from app.config import Settings
from app.contracts.auth import AuthProvider
from app.core.errors import AppError

TELEGRAM_ISSUER = "https://oauth.telegram.org"


class InvalidLogin(AppError):
    def __init__(self) -> None:
        super().__init__(
            "Не удалось подтвердить вход", status_code=401, code="invalid_login"
        )


class ProviderUnavailable(AppError):
    def __init__(self) -> None:
        super().__init__(
            "Сервис входа временно недоступен",
            status_code=502,
            code="auth_provider_unavailable",
        )


@dataclass(frozen=True)
class LoginChallenge:
    state: str
    browser: str
    verifier: str
    nonce: str | None

    @classmethod
    def generate(cls, provider: AuthProvider) -> "LoginChallenge":
        return cls(
            state=token_urlsafe(32),
            browser=token_urlsafe(32),
            verifier=token_urlsafe(32),
            nonce=token_urlsafe(32) if provider == "sber" else None,
        )


def _sber_tls(settings: Settings) -> ssl.SSLContext:
    context = ssl.create_default_context()
    if settings.sber_id_ca_file:
        context.load_verify_locations(cafile=settings.sber_id_ca_file)
    context.load_cert_chain(settings.sber_id_cert_file, settings.sber_id_key_file)
    return context


def _http_client(verify: ssl.SSLContext | bool) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        verify=verify, trust_env=False, follow_redirects=False, timeout=10
    )


def _json_object(response: httpx.Response) -> dict[str, Any]:
    payload = response.json()
    if not isinstance(payload, dict):
        raise ProviderUnavailable()
    return payload


def _subject(claims: dict[str, Any], issuer: str, audience: str) -> str:
    if claims.get("iss") != issuer or claims.get("aud") not in (audience, [audience]):
        raise InvalidLogin()
    if claims.get("azp", audience) != audience:
        raise InvalidLogin()

    issued, expires = claims.get("iat"), claims.get("exp")
    now = time()
    if (
        type(issued) is not int
        or type(expires) is not int
        or not issued < expires
        or not now < expires
        or issued > now + 30
    ):
        raise InvalidLogin()
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.strip() or len(subject) > 255:
        raise InvalidLogin()
    return subject


class AuthProviders:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.sber_tls = _sber_tls(settings) if settings.sber_id_client_id else None
        self.sber_sandbox = settings.sber_id_environment == "sandbox"
        self.sber_authorize = (
            "https://id-sb.sber.ru" if self.sber_sandbox else "https://id.sber.ru"
        ) + "/CSAFront/oidc/authorize.do"
        self.sber_base = (
            "https://oauth-sb.sber.ru:6443"
            if self.sber_sandbox
            else "https://oauth.sber.ru"
        )

    def require_enabled(self, provider: AuthProvider) -> None:
        client_id = (
            self.settings.sber_id_client_id
            if provider == "sber"
            else self.settings.telegram_client_id
        )
        if not client_id:
            raise AppError(
                "Способ входа не подключён",
                status_code=404,
                code="auth_provider_disabled",
            )

    def _callback_url(self, provider: AuthProvider) -> str:
        return (
            f"{self.settings.auth_public_url.rstrip('/')}/api/auth/{provider}/callback"
        )

    def authorization_url(
        self, provider: AuthProvider, challenge: LoginChallenge
    ) -> str:
        params = {
            "response_type": "code",
            "scope": "openid",
            "state": challenge.state,
            "redirect_uri": self._callback_url(provider),
            "code_challenge": base64.urlsafe_b64encode(
                sha256(challenge.verifier.encode("ascii")).digest()
            )
            .decode("ascii")
            .rstrip("="),
            "code_challenge_method": "S256",
        }
        if provider == "sber":
            endpoint = self.sber_authorize
            params.update(
                client_id=self.settings.sber_id_client_id,
                client_type="PRIVATE",
                nonce=challenge.nonce or "",
            )
        else:
            endpoint = f"{TELEGRAM_ISSUER}/auth"
            params["client_id"] = self.settings.telegram_client_id
        return f"{endpoint}?{urlencode(params)}"

    async def exchange(
        self, provider: AuthProvider, code: str, verifier: str, nonce: str | None
    ) -> tuple[str, str]:
        data = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": self._callback_url(provider),
            "code_verifier": verifier,
        }
        try:
            if provider == "sber" and self.sber_tls is not None and nonce is not None:
                return await self._exchange_sber(data, nonce, self.sber_tls)
            if provider == "telegram":
                return await self._exchange_telegram(data)
            raise InvalidLogin()
        except jwt.InvalidTokenError:
            raise InvalidLogin() from None
        except (httpx.HTTPError, jwt.PyJWTError, ValueError, TypeError):
            raise ProviderUnavailable() from None

    async def _exchange_telegram(self, data: dict[str, str]) -> tuple[str, str]:
        client_id = self.settings.telegram_client_id
        async with _http_client(True) as client:
            response = await client.post(
                f"{TELEGRAM_ISSUER}/token",
                data={**data, "client_id": client_id},
                auth=(
                    client_id,
                    self.settings.telegram_client_secret.get_secret_value(),
                ),
            )
            token = self._id_token(response)
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")
            if header.get("alg") != "RS256" or not isinstance(kid, str) or not kid:
                raise InvalidLogin()
            jwks = await client.get(f"{TELEGRAM_ISSUER}/.well-known/jwks.json")
            keys = jwt.PyJWKSet.from_dict(_json_object(jwks.raise_for_status()))
            candidates = [
                key.key
                for key in keys.keys
                if key.key_id == kid
                and key.algorithm_name == "RS256"
                and key.public_key_use in {"sig", None}
            ]
            if len(candidates) != 1:
                raise InvalidLogin()
            claims = jwt.decode(
                token,
                candidates[0],
                algorithms=["RS256"],
                issuer=TELEGRAM_ISSUER,
                audience=client_id,
                leeway=30,
                options={"require": ["iss", "aud", "exp", "iat", "sub"]},
            )
        return TELEGRAM_ISSUER, _subject(claims, TELEGRAM_ISSUER, client_id)

    async def _exchange_sber(
        self, data: dict[str, str], nonce: str, tls: ssl.SSLContext
    ) -> tuple[str, str]:
        client_id = self.settings.sber_id_client_id
        issuer = self.settings.sber_id_issuer
        rquid = uuid4().hex
        async with _http_client(tls) as client:
            response = await client.post(
                f"{self.sber_base}/ru/prod/tokens/v2/oidc",
                data={
                    **data,
                    "client_id": client_id,
                    "client_secret": self.settings.sber_id_client_secret.get_secret_value(),
                },
                headers={"accept": "application/json", "rquid": rquid},
            )
            # OIDC Core 3.1.3.7 permits issuer validation by verified TLS for a token
            # received directly from the token endpoint. Only Sber uses this path.
            claims = jwt.decode(
                self._id_token(response), options={"verify_signature": False}
            )
            subject = _subject(claims, issuer, client_id)
            returned_nonce = claims.get("nonce")
            if (
                not isinstance(returned_nonce, str)
                or not returned_nonce.isascii()
                or not compare_digest(returned_nonce, nonce)
            ):
                raise InvalidLogin()
            access_token = _json_object(response).get("access_token")
            if not isinstance(access_token, str) or not access_token:
                raise ProviderUnavailable()
            authorization = f"Bearer {access_token}"
            profile = await client.get(
                f"{self.sber_base}/ru/prod/sberbankid/v2.1/userinfo",
                headers={"authorization": authorization, "x-introspect-rquid": rquid},
            )
            if _json_object(profile.raise_for_status()).get("sub") != subject:
                raise InvalidLogin()
            if not self.sber_sandbox:
                confirmed = await client.get(
                    f"{self.sber_base}/api/v2/auth/completed",
                    headers={"authorization": authorization, "rquid": rquid},
                )
                if confirmed.status_code != 204:
                    raise ProviderUnavailable()
        return issuer, subject

    @staticmethod
    def _id_token(response: httpx.Response) -> str:
        if (
            response.status_code == 400
            and _json_object(response).get("error") == "invalid_grant"
        ):
            raise InvalidLogin()
        token = _json_object(response.raise_for_status()).get("id_token")
        if not isinstance(token, str) or not token:
            raise ProviderUnavailable()
        return token
