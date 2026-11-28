from secrets import token_urlsafe
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse

from app.api.dependencies import (
    AUTH_TOKEN_PATTERN,
    auth_cookie_name,
    auth_cookie_token,
    authentication_required,
    check_auth_origin,
    get_container,
    get_current_user,
)
from app.config import Settings
from app.contracts.api import ErrorResponse
from app.contracts.auth import AuthProvider, CurrentUserResponse
from app.core.auth import InvalidLogin, LoginChallenge
from app.core.container import ServiceContainer
from app.storage.auth import LOGIN_ATTEMPT_TTL, LOGIN_SESSION_TTL

router = APIRouter(
    prefix="/api/auth",
    tags=["auth"],
    responses={
        401: {"model": ErrorResponse, "description": "Missing or invalid login"},
        403: {"model": ErrorResponse, "description": "Origin forbidden"},
        404: {"model": ErrorResponse, "description": "Provider disabled"},
        502: {"model": ErrorResponse, "description": "Provider unavailable"},
    },
)


def _set_cookie(
    response: Response, settings: Settings, purpose: str, value: str, max_age: int
) -> None:
    response.set_cookie(
        key=auth_cookie_name(settings, purpose),
        value=value,
        max_age=max_age,
        path="/",
        secure=settings.auth_public_url.startswith("https:"),
        httponly=True,
        samesite="lax",
    )


@router.get("/{provider}/start", response_class=RedirectResponse, status_code=302)
async def start_login(
    provider: AuthProvider,
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> RedirectResponse:
    container.auth_providers.require_enabled(provider)
    challenge = LoginChallenge.generate(provider)
    await container.auth_repo.create_attempt(
        provider,
        challenge.state,
        challenge.browser,
        challenge.verifier,
        challenge.nonce,
    )
    response = RedirectResponse(
        container.auth_providers.authorization_url(provider, challenge), status_code=302
    )
    _set_cookie(
        response,
        container.settings,
        "login",
        challenge.browser,
        int(LOGIN_ATTEMPT_TTL.total_seconds()),
    )
    return response


@router.get("/{provider}/callback", response_class=RedirectResponse, status_code=303)
async def finish_login(
    provider: AuthProvider,
    request: Request,
    container: Annotated[ServiceContainer, Depends(get_container)],
) -> RedirectResponse:
    container.auth_providers.require_enabled(provider)
    settings = container.settings
    browser = auth_cookie_token(request, settings, "login")
    states = request.query_params.getlist("state")
    if (
        browser is None
        or len(states) != 1
        or not AUTH_TOKEN_PATTERN.fullmatch(states[0])
    ):
        raise InvalidLogin()
    attempt = await container.auth_repo.consume_attempt(provider, states[0], browser)
    if attempt is None or "error" in request.query_params:
        raise InvalidLogin()
    codes = request.query_params.getlist("code")
    if len(codes) != 1 or not 1 <= len(codes[0]) <= 4096:
        raise InvalidLogin()
    issuer, subject = await container.auth_providers.exchange(
        provider, codes[0], attempt.verifier, attempt.nonce
    )
    token = token_urlsafe(32)
    await container.auth_repo.create_login(
        provider,
        issuer,
        subject,
        token,
        auth_cookie_token(request, settings, "session"),
    )
    response = RedirectResponse(settings.auth_success_url, status_code=303)
    _set_cookie(response, settings, "login", "", 0)
    _set_cookie(
        response, settings, "session", token, int(LOGIN_SESSION_TTL.total_seconds())
    )
    return response


@router.get("/me", response_model=CurrentUserResponse)
async def current_user(
    user: Annotated[CurrentUserResponse | None, Depends(get_current_user)],
) -> CurrentUserResponse:
    if user is None:
        raise authentication_required()
    return user


@router.post("/logout", status_code=204)
async def logout(
    request: Request, container: Annotated[ServiceContainer, Depends(get_container)]
) -> Response:
    settings = container.settings
    check_auth_origin(request, settings)
    token = auth_cookie_token(request, settings, "session")
    if token is not None:
        await container.auth_repo.revoke(token)
    response = Response(status_code=204)
    _set_cookie(response, settings, "session", "", 0)
    return response
