import importlib
import inspect
from dataclasses import dataclass
from typing import Any, cast

from sqlalchemy.ext.asyncio import AsyncEngine

from app.config import Settings
from app.contracts.protocols import Domain, TurnRunner
from app.core.auth import AuthProviders
from app.core.errors import ServiceUnavailableAppError
from app.storage.auth import AuthRepository
from app.storage.database import create_engine, create_session_factory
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

_TURN_RUNNER_CANDIDATES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "app.orchestration",
        ("build_turn_runner", "create_turn_runner"),
    ),
    (
        "app.orchestration.graph",
        ("build_turn_runner", "create_turn_runner"),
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


def _try_resolve_domain(settings: Settings) -> Domain | None:
    for module_name, attr_names in _DOMAIN_CANDIDATES:
        try:
            module = importlib.import_module(module_name)
        except ImportError:
            continue
        for attr_name in attr_names:
            candidate = getattr(module, attr_name, None)
            if not callable(candidate):
                continue
            try:
                resolved = _invoke_factory(candidate, settings=settings)
            except (ImportError, TypeError, ValueError, RuntimeError):
                continue
            if resolved is not None:
                return cast(Domain, resolved)
    return None


def _try_resolve_turn_runner(
    settings: Settings,
    domain: Domain | None,
) -> TurnRunner | None:
    for module_name, attr_names in _TURN_RUNNER_CANDIDATES:
        try:
            module = importlib.import_module(module_name)
        except ImportError:
            continue
        for attr_name in attr_names:
            candidate = getattr(module, attr_name, None)
            if not callable(candidate):
                continue
            try:
                resolved = _invoke_factory(
                    candidate,
                    settings=settings,
                    domain=domain,
                )
            except (ImportError, TypeError, ValueError, RuntimeError):
                continue
            if resolved is not None:
                return cast(TurnRunner, resolved)
    return None


@dataclass
class ServiceContainer:
    settings: Settings
    engine: AsyncEngine
    owns_engine: bool
    session_repo: SessionRepository
    message_repo: MessageRepository
    auth_repo: AuthRepository
    auth_providers: AuthProviders
    domain: Domain | None = None
    turn_runner: TurnRunner | None = None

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
    return ServiceContainer(
        settings=settings,
        engine=resolved_engine,
        owns_engine=owns_engine,
        session_repo=SessionRepository(session_factory),
        message_repo=MessageRepository(session_factory),
        auth_repo=AuthRepository(session_factory),
        auth_providers=auth_providers,
        domain=domain,
        turn_runner=turn_runner,
    )
