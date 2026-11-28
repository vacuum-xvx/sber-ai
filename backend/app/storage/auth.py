from datetime import timedelta
from hashlib import sha256
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.contracts.auth import AuthProvider, CurrentUserResponse

from .models import LoginAttemptRecord, LoginSessionRecord, UserRecord
from .repositories import _translate_db_errors

LOGIN_ATTEMPT_TTL = timedelta(minutes=10)
LOGIN_SESSION_TTL = timedelta(days=7)


def _hash(value: str) -> str:
    return sha256(value.encode()).hexdigest()


class AuthRepository:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    async def create_attempt(
        self,
        provider: AuthProvider,
        state: str,
        browser: str,
        verifier: str,
        nonce: str | None,
    ) -> None:
        with _translate_db_errors():
            async with self._session_factory.begin() as db:
                await db.execute(
                    delete(LoginAttemptRecord).where(
                        LoginAttemptRecord.expires_at <= func.now()
                    )
                )
                db.add(
                    LoginAttemptRecord(
                        state_hash=_hash(state),
                        browser_hash=_hash(browser),
                        provider=provider,
                        verifier=verifier,
                        nonce=nonce,
                        expires_at=func.now() + LOGIN_ATTEMPT_TTL,
                    )
                )

    async def consume_attempt(
        self, provider: AuthProvider, state: str, browser: str
    ) -> LoginAttemptRecord | None:
        statement = (
            delete(LoginAttemptRecord)
            .where(
                LoginAttemptRecord.state_hash == _hash(state),
                LoginAttemptRecord.browser_hash == _hash(browser),
                LoginAttemptRecord.provider == provider,
                LoginAttemptRecord.expires_at > func.now(),
            )
            .returning(LoginAttemptRecord)
        )
        with _translate_db_errors():
            async with self._session_factory.begin() as db:
                return (await db.scalars(statement)).one_or_none()

    async def create_login(
        self,
        provider: AuthProvider,
        issuer: str,
        subject: str,
        token: str,
        previous_token: str | None,
    ) -> None:
        account = (
            insert(UserRecord)
            .values(user_id=uuid4(), provider=provider, issuer=issuer, subject=subject)
            .on_conflict_do_update(
                constraint="uq_users_identity", set_={"subject": subject}
            )
            .returning(UserRecord.user_id)
        )
        with _translate_db_errors():
            async with self._session_factory.begin() as db:
                await db.execute(
                    delete(LoginSessionRecord).where(
                        LoginSessionRecord.expires_at <= func.now()
                    )
                )
                if previous_token:
                    await db.execute(
                        delete(LoginSessionRecord).where(
                            LoginSessionRecord.token_hash == _hash(previous_token)
                        )
                    )
                user_id = (await db.scalars(account)).one()
                db.add(
                    LoginSessionRecord(
                        token_hash=_hash(token),
                        user_id=user_id,
                        expires_at=func.now() + LOGIN_SESSION_TTL,
                    )
                )

    async def guest_owner(self, token: str, *, create: bool) -> UUID | None:
        identity = {"provider": "guest", "issuer": "aporia", "subject": _hash(token)}
        with _translate_db_errors():
            async with self._session_factory.begin() as db:
                if create:
                    await db.execute(
                        insert(UserRecord)
                        .values(user_id=uuid4(), **identity)
                        .on_conflict_do_nothing(constraint="uq_users_identity")
                    )
                return await db.scalar(select(UserRecord.user_id).filter_by(**identity))

    async def find_user(self, token: str) -> CurrentUserResponse | None:
        statement = (
            select(UserRecord.user_id, UserRecord.provider)
            .join(LoginSessionRecord)
            .where(
                LoginSessionRecord.token_hash == _hash(token),
                LoginSessionRecord.expires_at > func.now(),
            )
        )
        with _translate_db_errors():
            async with self._session_factory() as db:
                row = (await db.execute(statement)).one_or_none()
                if row is None:
                    return None
                return CurrentUserResponse(user_id=row.user_id, provider=row.provider)

    async def revoke(self, token: str) -> None:
        with _translate_db_errors():
            async with self._session_factory.begin() as db:
                await db.execute(
                    delete(LoginSessionRecord).where(
                        LoginSessionRecord.token_hash == _hash(token)
                    )
                )
