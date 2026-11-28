import re
from typing import Annotated, cast
from uuid import UUID

from fastapi import Depends, Request

from app.config import Settings
from app.contracts.auth import CurrentUserResponse
from app.contracts.protocols import Domain, TurnRunner
from app.core.container import ServiceContainer
from app.core.errors import AppError
from app.core.service import SessionService
from app.storage.repositories import MessageRepository, SessionRepository

AUTH_TOKEN_PATTERN = re.compile(r"[A-Za-z0-9_-]{43}")


def get_container(request: Request) -> ServiceContainer:
    return cast(ServiceContainer, request.app.state.container)


def auth_cookie_name(settings: Settings, purpose: str) -> str:
    prefix = "__Host-" if settings.auth_public_url.startswith("https:") else ""
    return f"{prefix}aporia_{purpose}"


def auth_cookie_token(request: Request, settings: Settings, purpose: str) -> str | None:
    value = request.cookies.get(auth_cookie_name(settings, purpose), "")
    return value if AUTH_TOKEN_PATTERN.fullmatch(value) else None


def check_auth_origin(request: Request, settings: Settings) -> None:
    allowed = {settings.auth_public_url.rstrip("/"), *settings.cors_origins}
    origins = request.headers.getlist("origin")
    if len(origins) != 1 or origins[0] not in allowed:
        raise AppError(
            "Источник запроса запрещён", status_code=403, code="origin_forbidden"
        )


def authentication_required() -> AppError:
    return AppError(
        "Войдите в аккаунт", status_code=401, code="authentication_required"
    )


async def get_current_user(
    request: Request, container: Annotated[ServiceContainer, Depends(get_container)]
) -> CurrentUserResponse | None:
    token = auth_cookie_token(request, container.settings, "session")
    return await container.auth_repo.find_user(token) if token else None


async def get_learning_user(
    request: Request,
    container: Annotated[ServiceContainer, Depends(get_container)],
    user: Annotated[CurrentUserResponse | None, Depends(get_current_user)],
) -> CurrentUserResponse | None:
    if user is None and container.settings.auth_required:
        raise authentication_required()
    if user is not None and request.method == "POST":
        check_auth_origin(request, container.settings)
    return user


async def require_session_access(
    session_id: UUID,
    container: Annotated[ServiceContainer, Depends(get_container)],
    user: Annotated[CurrentUserResponse | None, Depends(get_learning_user)],
) -> None:
    await container.session_repo.require_access(
        session_id,
        user.user_id if user else None,
        allow_guest=not container.settings.auth_required,
    )


def get_session_repository(
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> SessionRepository:
    return container.session_repo


def get_message_repository(
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> MessageRepository:
    return container.message_repo


def get_domain(
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> Domain | None:
    return container.resolve_domain()


def get_turn_runner(
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> TurnRunner | None:
    return container.resolve_turn_runner()


def get_session_service(
    container: Annotated[ServiceContainer, Depends(get_container)],
    session_repo: Annotated[SessionRepository, Depends(get_session_repository)],
    message_repo: Annotated[MessageRepository, Depends(get_message_repository)],
    domain: Annotated[Domain | None, Depends(get_domain)],
    turn_runner: Annotated[TurnRunner | None, Depends(get_turn_runner)],
) -> SessionService:
    return SessionService(
        session_repo=session_repo,
        message_repo=message_repo,
        domain=domain,
        turn_runner=turn_runner,
        catalog_provider=container.catalog_provider,
    )
