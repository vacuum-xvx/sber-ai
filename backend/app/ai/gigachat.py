import asyncio
import http.client
import json
import math
import re
import ssl
import time
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from uuid import uuid4

from pydantic import SecretStr

from app.contracts.evaluation import Evaluation

from .provider import ProviderError

DEFAULT_BASE_URL = "https://gigachat.devices.sberbank.ru/api/v1"
DEFAULT_SCOPE = "GIGACHAT_API_PERS"
DEFAULT_MODEL = "GigaChat"

_OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
_DEFAULT_CA_BUNDLE = Path(__file__).with_name("russian_trusted_ca.crt")
_MARKDOWN_JSON_FENCE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL)
_EVALUATION_SCHEMA = Evaluation.model_json_schema()
_MAX_RESPONSE_BYTES = 64 * 1024
_REFRESH_MARGIN_SECONDS = 30


class _RejectedAccessToken(ProviderError):
    pass


class GigaChatProvider:
    def __init__(
        self,
        credentials: SecretStr,
        *,
        scope: str = DEFAULT_SCOPE,
        model: str = DEFAULT_MODEL,
        base_url: str = DEFAULT_BASE_URL,
        timeout_seconds: float = 10,
        ca_file: str | None = None,
    ) -> None:
        if not credentials.get_secret_value().strip():
            raise ValueError("GigaChat credentials are required")
        if not math.isfinite(timeout_seconds) or timeout_seconds <= 0:
            raise ValueError("GigaChat timeout must be finite and positive")

        url = urlsplit(base_url)
        if (
            url.scheme != "https"
            or not url.hostname
            or url.username is not None
            or url.query
            or url.fragment
        ):
            raise ValueError(
                "GigaChat base URL must use HTTPS without embedded credentials"
            )
        path = url.path.rstrip("/")
        versioned_path = path if path.endswith("/v1") else f"{path}/v1"
        self._chat_url = url._replace(
            path=f"{versioned_path}/chat/completions"
        ).geturl()
        self._ssl_context = ssl.create_default_context()
        if ca_file is not None:
            self._ssl_context.load_verify_locations(cafile=ca_file)
        elif _DEFAULT_CA_BUNDLE.is_file():
            self._ssl_context.load_verify_locations(cafile=str(_DEFAULT_CA_BUNDLE))
        self._credentials = credentials
        self._scope = scope
        self._model = model
        self._timeout = timeout_seconds
        self._token: str | None = None
        self._expires_at = 0.0
        self._token_lock = asyncio.Lock()

    async def classify(self, *, instructions: str, data: str) -> str:
        body = json.dumps(
            {
                "model": self._model,
                "messages": [
                    {"role": "system", "content": instructions},
                    {"role": "user", "content": data},
                ],
                "function_call": "none",
                "response_format": {
                    "type": "json_schema",
                    "schema": _EVALUATION_SCHEMA,
                    "strict": True,
                },
                "temperature": 0.1,
                "max_tokens": 256,
                "stream": False,
            },
            ensure_ascii=False,
        ).encode("utf-8")
        token = None
        try:
            async with asyncio.timeout(self._timeout):
                token = await self._access_token()
                response = await asyncio.to_thread(
                    self._post,
                    self._chat_url,
                    body,
                    {
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json",
                    },
                )

            choices = response["choices"]
            if not isinstance(choices, list) or len(choices) != 1:
                raise ValueError
            choice = choices[0]
            message = choice["message"]
            if (
                choice["finish_reason"] != "stop"
                or message["role"] != "assistant"
                or message.get("function_call") is not None
                or message.get("tool_calls")
                or not isinstance(message["content"], str)
                or not message["content"].strip()
            ):
                raise ValueError
            content = message["content"]
            fenced = _MARKDOWN_JSON_FENCE.search(content)
            return fenced.group(1) if fenced else content
        except _RejectedAccessToken:
            if self._token == token:
                self._token = None
            raise ProviderError("GigaChat rejected the access token") from None
        except (
            OSError,
            http.client.HTTPException,
            ValueError,
            KeyError,
            TypeError,
            RecursionError,
        ):
            raise ProviderError("GigaChat classification failed") from None

    async def _access_token(self) -> str:
        async with self._token_lock:
            if (
                self._token is not None
                and time.time() < self._expires_at - _REFRESH_MARGIN_SECONDS
            ):
                return self._token

            response = await asyncio.to_thread(
                self._post,
                _OAUTH_URL,
                urlencode({"scope": self._scope}).encode("ascii"),
                {
                    "Authorization": f"Basic {self._credentials.get_secret_value()}",
                    "Content-Type": "application/x-www-form-urlencoded",
                    "RqUID": str(uuid4()),
                },
            )
            token = response["access_token"]
            expires_at = response["expires_at"]
            if (
                not isinstance(token, str)
                or not token
                or not token.isascii()
                or not token.isprintable()
                or any(char.isspace() for char in token)
                or type(expires_at) not in (int, float)
                or not time.time() < expires_at < 10**15
            ):
                raise ValueError
            # GigaChat deployments return Unix timestamps in seconds or milliseconds.
            if expires_at >= 1_000_000_000_000:
                expires_at /= 1000
            if expires_at <= time.time():
                raise ValueError
            self._token = token
            self._expires_at = expires_at
            return token

    def _post(self, url: str, body: bytes, headers: dict[str, str]) -> dict:
        parts = urlsplit(url)
        connection = http.client.HTTPSConnection(
            parts.hostname,
            port=parts.port,
            timeout=self._timeout,
            context=self._ssl_context,
        )
        try:
            connection.request(
                "POST", parts.path, body, {"Accept": "application/json", **headers}
            )
            response = connection.getresponse()
            if response.status != 200:
                if response.status == 401 and url == self._chat_url:
                    raise _RejectedAccessToken
                raise ProviderError("GigaChat returned an HTTP error")
            payload = response.read(_MAX_RESPONSE_BYTES + 1)
            if len(payload) > _MAX_RESPONSE_BYTES:
                raise ProviderError("GigaChat response exceeds the size limit")
            decoded = json.loads(payload)
            if not isinstance(decoded, dict):
                raise TypeError
            return decoded
        finally:
            connection.close()
