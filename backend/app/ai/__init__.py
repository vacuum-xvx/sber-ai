from app.config import Settings

from .evaluator import MessageEvaluator
from .gigachat import DEFAULT_BASE_URL, DEFAULT_MODEL, DEFAULT_SCOPE, GigaChatProvider
from .provider import MockProvider


def create_evaluator(
    settings: Settings, *, ca_file: str | None = None
) -> MessageEvaluator:
    """Build the evaluator for dependency injection at backend startup."""
    has_credentials = bool(
        settings.gigachat_credentials is not None
        and settings.gigachat_credentials.get_secret_value().strip()
    )
    if settings.llm_provider == "mock" or (
        settings.llm_provider == "auto" and not has_credentials
    ):
        return MessageEvaluator(MockProvider())
    if settings.llm_provider not in ("gigachat", "auto"):
        raise ValueError("Unsupported LLM provider")
    if settings.gigachat_credentials is None or not has_credentials:
        raise ValueError("GigaChat credentials are required")
    return MessageEvaluator(
        GigaChatProvider(
            settings.gigachat_credentials,
            scope=settings.gigachat_scope or DEFAULT_SCOPE,
            model=settings.gigachat_model or DEFAULT_MODEL,
            base_url=settings.gigachat_base_url or DEFAULT_BASE_URL,
            timeout_seconds=settings.gigachat_timeout_seconds,
            ca_file=ca_file or settings.gigachat_ca_file,
        )
    )
