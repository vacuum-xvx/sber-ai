from pathlib import Path

from pydantic import PositiveFloat, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env", extra="ignore"
    )

    app_env: str = "development"
    database_url: str = "postgresql+asyncpg://aporia:change_me_local_only@localhost:5432/aporia"
    backend_cors_origins: str = "http://localhost:3000"
    llm_provider: str = "mock"
    gigachat_credentials: SecretStr | None = None
    gigachat_scope: str | None = None
    gigachat_model: str | None = None
    gigachat_base_url: str | None = None
    gigachat_ca_file: str | None = None
    gigachat_timeout_seconds: PositiveFloat = 10

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.backend_cors_origins.split(",") if origin.strip()]
