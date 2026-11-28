from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import PositiveFloat, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        extra="ignore",
        hide_input_in_errors=True,
    )

    app_env: str = "development"
    database_url: str = (
        "postgresql+asyncpg://aporia:change_me_local_only@localhost:5432/aporia"
    )
    backend_cors_origins: str = "http://localhost:3000"
    llm_provider: str = "mock"
    gigachat_credentials: SecretStr | None = None
    gigachat_scope: str | None = None
    gigachat_model: str | None = None
    gigachat_base_url: str | None = None
    gigachat_ca_file: str = ""
    gigachat_timeout_seconds: PositiveFloat = 10
    auth_required: bool = False
    auth_public_url: str = "http://localhost:8000"
    auth_success_url: str = "http://localhost:3000/"
    telegram_client_id: str = ""
    telegram_client_secret: SecretStr = SecretStr("")
    sber_id_environment: Literal["sandbox", "production"] = "sandbox"
    sber_id_client_id: str = ""
    sber_id_client_secret: SecretStr = SecretStr("")
    sber_id_issuer: str = "id.sber.ru"
    sber_id_cert_file: str = ""
    sber_id_key_file: str = ""
    sber_id_ca_file: str = ""

    @model_validator(mode="after")
    def validate_auth_settings(self) -> Self:
        telegram = (
            self.telegram_client_id,
            self.telegram_client_secret.get_secret_value(),
        )
        sber = (
            self.sber_id_client_id,
            self.sber_id_client_secret.get_secret_value(),
            self.sber_id_cert_file,
            self.sber_id_key_file,
        )
        if (any(telegram) and not all(telegram)) or (any(sber) and not all(sber)):
            raise ValueError("Incomplete provider configuration")
        if self.auth_required and not (all(telegram) or all(sber)):
            raise ValueError("AUTH_REQUIRED needs at least one configured provider")
        if self.telegram_client_id and not self.telegram_client_id.isdecimal():
            raise ValueError(
                "TELEGRAM_CLIENT_ID must be the numeric BotFather client ID"
            )
        if self.sber_id_client_id and not self.sber_id_issuer.strip():
            raise ValueError("SBER_ID_ISSUER must be set")
        if all(telegram) or all(sber):
            if "*" in self.cors_origins:
                raise ValueError("Auth requires explicit BACKEND_CORS_ORIGINS")
            for value in (self.auth_public_url, self.auth_success_url):
                url = urlsplit(value)
                local_http = (
                    self.app_env in {"development", "test"}
                    and url.scheme == "http"
                    and url.hostname in {"localhost", "127.0.0.1", "::1"}
                )
                if (
                    not (url.scheme == "https" or local_http)
                    or not url.hostname
                    or url.username is not None
                    or url.password is not None
                    or url.query
                    or url.fragment
                ):
                    raise ValueError(
                        "Auth URLs must be HTTPS or development loopback URLs"
                    )
            if urlsplit(self.auth_public_url).path not in {"", "/"}:
                raise ValueError("AUTH_PUBLIC_URL must be an origin")
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.backend_cors_origins.split(",")
            if origin.strip()
        ]
