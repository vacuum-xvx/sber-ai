from app.config import Settings

from .evaluator import MessageEvaluator
from .gigachat import (
    DEFAULT_BASE_URL,
    DEFAULT_MODEL,
    DEFAULT_MULTIMODAL_MODEL,
    DEFAULT_SCOPE,
    GigaChatProvider,
)
from .provider import MockProvider


def create_evaluator(
    settings: Settings, *, ca_file: str | None = None
) -> MessageEvaluator:
    """Build the evaluator for dependency injection at backend startup."""
    if settings.llm_provider == "mock":
        return MessageEvaluator(MockProvider())
    return MessageEvaluator(create_gigachat_provider(settings, ca_file=ca_file))


def create_gigachat_provider(
    settings: Settings, *, ca_file: str | None = None
) -> GigaChatProvider:
    if settings.llm_provider != "gigachat":
        raise ValueError("Unsupported LLM provider")
    if settings.gigachat_credentials is None:
        raise ValueError("GigaChat credentials are required")
    return GigaChatProvider(
        settings.gigachat_credentials,
        scope=settings.gigachat_scope or DEFAULT_SCOPE,
        model=settings.gigachat_model or DEFAULT_MODEL,
        image_model=settings.gigachat_model or DEFAULT_MULTIMODAL_MODEL,
        base_url=settings.gigachat_base_url or DEFAULT_BASE_URL,
        timeout_seconds=settings.gigachat_timeout_seconds,
        ca_file=ca_file or settings.gigachat_ca_file or None,
    )
