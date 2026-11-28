from typing import Annotated, cast

from fastapi import Depends, Request

from app.contracts.protocols import Domain, TurnRunner
from app.core.container import ServiceContainer
from app.core.service import SessionService
from app.storage.repositories import MessageRepository, SessionRepository


def get_container(request: Request) -> ServiceContainer:
    return cast(ServiceContainer, request.app.state.container)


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
    )
