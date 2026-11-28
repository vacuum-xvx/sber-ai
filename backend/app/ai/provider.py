from typing import Protocol


class ProviderError(Exception):
    """A provider could not supply a usable response."""


class LLMProvider(Protocol):
    async def classify(self, *, instructions: str, data: str) -> str:
        """Return the untrusted structured response or raise ProviderError."""
        ...


class MockProvider:
    """Deterministic test provider. Its output represents no model judgment."""

    async def classify(self, *, instructions: str, data: str) -> str:
        return (
            '{"intent":"ambiguous","answer_quality":"uncertain",'
            '"misconception":null,"confidence":0}'
        )
