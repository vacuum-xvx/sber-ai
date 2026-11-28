import asyncio
import http.client
import json
import math
import re
import ssl
import time
from urllib.parse import urlencode, urlsplit
from uuid import uuid4

import httpx
from pydantic import SecretStr

from app.contracts.evaluation import Evaluation

from .provider import ProviderError

DEFAULT_BASE_URL = "https://api.giga.chat"
DEFAULT_SCOPE = "GIGACHAT_API_PERS"
DEFAULT_MODEL = "GigaChat-2"
DEFAULT_MULTIMODAL_MODEL = "GigaChat-2-Max"

_OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
_EVALUATION_SCHEMA = Evaluation.model_json_schema()
_MAX_RESPONSE_BYTES = 64 * 1024
_REFRESH_MARGIN_SECONDS = 30
_FILE_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")
_FORBIDDEN_SOCRATIC_OUTPUT = re.compile(
    r"\b(?:ответ|решение|формула|код)\s*[:—–-]"
    r"|\b(?:готовый|эталонный|правильный|верный)\s+(?:ответ|код|формул\w*|решени\w*)\b"
    r"|\b(?:неправильно|неверно|ошибка|ты\s+ошибся)\b"
    r"|\b(?:def\s+\w+\s*\(|while\s+left\s*<=|return\s+-1|node\.next\s*=)\b"
    r"|(?:\(\s*x\s*-\s*[234]\s*\)\s*\*?\s*\(\s*x\s*\+\s*[234]\s*\))"
    r"|(?:\bпредел\s+(?:равен|составляет)\s+[+-]?\d+\b)",
    re.IGNORECASE,
)


def _sanitize_socratic_text(
    raw_text: str,
    fallback_question: str,
    forbidden_tokens: list[str] | None = None,
) -> str:
    cleaned = re.sub(r"<br\s*/?>", "\n", raw_text, flags=re.IGNORECASE)
    cleaned = cleaned.replace("```", "").strip()
    cleaned = re.sub(r"(?:\?\s*){2,}\Z", "?", cleaned)
    cleaned = re.sub(r"\n+\?\Z", "?", cleaned).strip()
    if (
        not cleaned
        or len(cleaned) > 900
        or _FORBIDDEN_SOCRATIC_OUTPUT.search(cleaned)
    ):
        return fallback_question
    if "?" not in cleaned:
        cleaned = f"{cleaned.rstrip('.! ')} — {fallback_question[0].lower()}{fallback_question[1:]}"
    if forbidden_tokens:
        lowered = cleaned.casefold()
        for token in forbidden_tokens:
            tok = token.strip().casefold()
            if tok and re.search(rf"(?:ответ|равен|получится|будет|=)\s*{re.escape(tok)}\b", lowered):
                return fallback_question
    return cleaned


class _RejectedAccessToken(ProviderError):
    pass


class GigaChatProvider:
    def __init__(
        self,
        credentials: SecretStr,
        *,
        scope: str = DEFAULT_SCOPE,
        model: str = DEFAULT_MODEL,
        image_model: str | None = None,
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
        self._files_url = url._replace(path=f"{versioned_path}/files").geturl()
        self._ssl_context = ssl.create_default_context()
        if ca_file is not None:
            self._ssl_context.load_verify_locations(cafile=ca_file)
        self._credentials = credentials
        self._scope = scope
        self._model = model
        self._image_model = image_model or model
        self._timeout = timeout_seconds
        self._token: str | None = None
        self._expires_at = 0.0
        self._token_lock = asyncio.Lock()

    async def classify(self, *, instructions: str, data: str) -> str:
        return await self.generate_json(
            instructions=instructions,
            data=data,
            schema=_EVALUATION_SCHEMA,
            max_tokens=256,
        )

    async def generate_socratic_reply(
        self,
        *,
        system_prompt: str,
        history: list[dict[str, str]],
        student_message: str,
        fallback_question: str,
        forbidden_tokens: list[str] | None = None,
    ) -> str:
        messages = [
            {"role": "system", "content": system_prompt},
            *[
                {
                    "role": "assistant" if item.get("role") == "tutor" else "user",
                    "content": str(item.get("text", "")),
                }
                for item in history[-8:]
                if item.get("text")
            ],
            {"role": "user", "content": student_message},
        ]
        body = json.dumps(
            {
                "model": self._model,
                "messages": messages,
                "function_call": "none",
                "temperature": 0.45,
                "max_tokens": 260,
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
            choices = response.get("choices")
            if not isinstance(choices, list) or len(choices) != 1:
                return fallback_question
            message = choices[0].get("message", {})
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                return fallback_question
            return _sanitize_socratic_text(
                content,
                fallback_question,
                forbidden_tokens=forbidden_tokens,
            )
        except _RejectedAccessToken:
            if self._token == token:
                self._token = None
            return fallback_question
        except Exception:
            return fallback_question

    async def generate_json(
        self,
        *,
        instructions: str,
        data: str,
        schema: dict,
        max_tokens: int = 1200,
        attachment: tuple[str, bytes, str] | None = None,
    ) -> str:
        if attachment is None:
            return await self._generate(instructions, data, schema, max_tokens)
        # Allow the bounded upload/cleanup sequence to finish on client disconnect.
        operation = asyncio.create_task(
            self._generate_with_file(instructions, data, schema, max_tokens, attachment)
        )
        try:
            return await asyncio.shield(operation)
        except asyncio.CancelledError:
            try:
                await asyncio.shield(operation)
            except ProviderError:
                pass
            raise

    async def _generate_with_file(
        self,
        instructions: str,
        data: str,
        schema: dict,
        max_tokens: int,
        attachment: tuple[str, bytes, str],
    ) -> str:
        request = httpx.Request(
            "POST",
            self._files_url,
            data={"purpose": "general"},
            files={"file": attachment},
        )
        file_id = await self._file_request(
            self._files_url, request.read(), request.headers["content-type"]
        )
        identifier = file_id.get("id")
        if not isinstance(identifier, str) or not _FILE_ID.fullmatch(identifier):
            raise ProviderError("GigaChat returned an invalid file identifier")
        try:
            model = (
                self._image_model if attachment[2].startswith("image/") else self._model
            )
            return await self._generate(
                instructions, data, schema, max_tokens, identifier, model=model
            )
        finally:
            delete_url = f"{self._files_url}/{identifier}/delete"
            try:
                await self._file_request(delete_url, b"", "application/json")
            except ProviderError:
                await self._file_request(delete_url, b"", "application/json")

    async def _file_request(self, url: str, body: bytes, content_type: str) -> dict:
        token = None
        try:
            async with asyncio.timeout(self._timeout):
                token = await self._access_token()
                return await asyncio.to_thread(
                    self._post,
                    url,
                    body,
                    {"Authorization": f"Bearer {token}", "Content-Type": content_type},
                )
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
            raise ProviderError("GigaChat file operation failed") from None

    async def _generate(
        self,
        instructions: str,
        data: str,
        schema: dict,
        max_tokens: int,
        attachment_id: str | None = None,
        *,
        model: str | None = None,
    ) -> str:
        user_message = {"role": "user", "content": data}
        if attachment_id is not None:
            user_message["attachments"] = [attachment_id]
        body = json.dumps(
            {
                "model": model or self._model,
                "messages": [
                    {"role": "system", "content": instructions},
                    user_message,
                ],
                "function_call": "none",
                "response_format": {
                    "type": "json_schema",
                    "schema": schema,
                    "strict": True,
                },
                "temperature": 0.1,
                "max_tokens": max_tokens,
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
            content = message["content"].strip()
            if content.startswith("```"):
                content = re.sub(
                    r"^```(?:json)?\s*|\s*```\Z",
                    "",
                    content,
                    flags=re.IGNORECASE,
                ).strip()
            if not content:
                raise ValueError
            return content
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
            if response.status == 204 and url.endswith("/delete"):
                return {}
            if response.status != 200 and not (
                response.status == 201 and url == self._files_url
            ):
                if response.status == 401 and url != _OAUTH_URL:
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
