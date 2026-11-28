import importlib
import inspect
from dataclasses import dataclass
from typing import Any, cast

from sqlalchemy.ext.asyncio import AsyncEngine

from app.ai import create_gigachat_provider
from app.ai.provider import StructuredProvider
from app.config import Settings
from app.contracts.protocols import Domain, Evaluator, SocraticFirewall, TurnRunner
from app.core.auth import AuthProviders
from app.core.errors import ServiceUnavailableAppError
from app.core.personal_learning_ai import PersonalLearningAI
from app.storage.auth import AuthRepository
from app.storage.database import create_engine, create_session_factory
from app.storage.personal_learning import PersonalLearningRepository
from app.storage.repositories import MessageRepository, SessionRepository

_DOMAIN_CANDIDATES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "app.domains.binary_search",
        ("build_domain", "create_domain", "BinarySearchDomain"),
    ),
    (
        "app.domains",
        ("build_domain", "create_domain", "BinarySearchDomain"),
    ),
)

_EVALUATOR_CANDIDATES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "app.ai",
        ("create_evaluator", "build_evaluator"),
    ),
)

_FIREWALL_CANDIDATES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "app.security",
        ("create_firewall", "build_firewall", "QuestionFirewall"),
    ),
)

_TURN_RUNNER_CANDIDATES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "app.orchestration",
        ("build_turn_runner", "create_turn_runner", "TurnRunner"),
    ),
    (
        "app.orchestration.runner",
        ("build_turn_runner", "create_turn_runner", "TurnRunner"),
    ),
    (
        "app.tutor",
        ("build_turn_runner", "create_turn_runner"),
    ),
)


def _invoke_factory(factory: Any, **available_kwargs: Any) -> Any:
    signature = inspect.signature(factory)
    accepted: dict[str, Any] = {}
    for name, param in signature.parameters.items():
        if param.kind in (
            inspect.Parameter.POSITIONAL_OR_KEYWORD,
            inspect.Parameter.KEYWORD_ONLY,
        ):
            if name in available_kwargs and available_kwargs[name] is not None:
                accepted[name] = available_kwargs[name]
            elif param.default is inspect.Parameter.empty:
                return None
        elif (
            param.kind == inspect.Parameter.POSITIONAL_ONLY
            and param.default is inspect.Parameter.empty
        ):
            return None
    return factory(**accepted)


def _try_resolve_candidates(
    candidates: tuple[tuple[str, tuple[str, ...]], ...],
    **available_kwargs: Any,
) -> Any | None:
    for module_name, attr_names in candidates:
        try:
            module = importlib.import_module(module_name)
        except ImportError:
            continue
        for attr_name in attr_names:
            candidate = getattr(module, attr_name, None)
            if not callable(candidate):
                continue
            try:
                resolved = _invoke_factory(candidate, **available_kwargs)
            except (ImportError, TypeError, ValueError, RuntimeError):
                continue
            if resolved is not None:
                return resolved
    return None


def _try_resolve_domain(settings: Settings) -> Domain | None:
    resolved = _try_resolve_candidates(_DOMAIN_CANDIDATES, settings=settings)
    return cast(Domain, resolved) if resolved is not None else None


def _try_resolve_evaluator(settings: Settings) -> Evaluator | None:
    resolved = _try_resolve_candidates(_EVALUATOR_CANDIDATES, settings=settings)
    return cast(Evaluator, resolved) if resolved is not None else None


def _try_resolve_firewall(settings: Settings) -> SocraticFirewall | None:
    resolved = _try_resolve_candidates(_FIREWALL_CANDIDATES, settings=settings)
    return cast(SocraticFirewall, resolved) if resolved is not None else None


def _try_resolve_turn_runner(
    settings: Settings,
    domain: Domain | None,
) -> TurnRunner | None:
    evaluator = _try_resolve_evaluator(settings)
    firewall = _try_resolve_firewall(settings)
    resolved = _try_resolve_candidates(
        _TURN_RUNNER_CANDIDATES,
        settings=settings,
        domain=domain,
        evaluator=evaluator,
        firewall=firewall,
    )
    return cast(TurnRunner, resolved) if resolved is not None else None


@dataclass
class ServiceContainer:
    settings: Settings
    engine: AsyncEngine
    owns_engine: bool
    session_repo: SessionRepository
    message_repo: MessageRepository
    auth_repo: AuthRepository
    auth_providers: AuthProviders
    personal_learning_repo: PersonalLearningRepository
    personal_learning_ai: PersonalLearningAI | None
    domain: Domain | None = None
    turn_runner: TurnRunner | None = None
    catalog_provider: StructuredProvider | None = None

    def resolve_domain(self) -> Domain | None:
        if self.domain is None:
            self.domain = _try_resolve_domain(self.settings)
        return self.domain

    def resolve_turn_runner(self) -> TurnRunner | None:
        if self.turn_runner is None:
            domain = self.resolve_domain()
            self.turn_runner = _try_resolve_turn_runner(self.settings, domain)
        return self.turn_runner

    def require_domain(self) -> Domain:
        domain = self.resolve_domain()
        if domain is None:
            raise ServiceUnavailableAppError(
                "Обязательный учебный модуль не подключён"
            )
        return domain

    def require_turn_runner(self) -> TurnRunner:
        turn_runner = self.resolve_turn_runner()
        if turn_runner is None:
            raise ServiceUnavailableAppError(
                "Обязательный учебный модуль не подключён"
            )
        return turn_runner

    async def aclose(self) -> None:
        if self.owns_engine:
            await self.engine.dispose()


def build_container(
    settings: Settings,
    *,
    engine: AsyncEngine | None = None,
    domain: Domain | None = None,
    turn_runner: TurnRunner | None = None,
) -> ServiceContainer:
    auth_providers = AuthProviders(settings)
    owns_engine = engine is None
    resolved_engine = engine if engine is not None else create_engine(settings)
    session_factory = create_session_factory(resolved_engine)
    learning_provider = (
        create_gigachat_provider(settings)
        if settings.llm_provider == "gigachat" and settings.gigachat_credentials
        else None
    )
    return ServiceContainer(
        settings=settings,
        engine=resolved_engine,
        owns_engine=owns_engine,
        session_repo=SessionRepository(session_factory),
        message_repo=MessageRepository(session_factory),
        auth_repo=AuthRepository(session_factory),
        auth_providers=auth_providers,
        personal_learning_repo=PersonalLearningRepository(session_factory),
        personal_learning_ai=PersonalLearningAI(learning_provider) if learning_provider else None,
        catalog_provider=learning_provider,
        domain=domain,
        turn_runner=turn_runner,
    )
