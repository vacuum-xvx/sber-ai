import asyncio
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy.engine import Connection

import app.storage.models  # noqa: F401
from alembic import context
from app.config import Settings
from app.storage.database import Base, create_engine


def _resolve_database_url() -> str:
    configured_url = context.config.get_main_option("sqlalchemy.url")
    return configured_url or Settings().database_url


def migrate(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


async def migrate_online(database_url: str) -> None:
    settings = Settings().model_copy(update={"database_url": database_url})
    engine = create_engine(settings, use_pool=False)
    try:
        async with engine.connect() as connection:
            await connection.run_sync(migrate)
    finally:
        await engine.dispose()


def run_online_migrations() -> None:
    existing_connection = context.config.attributes.get("connection")
    if existing_connection is not None:
        migrate(existing_connection)
        return

    database_url = _resolve_database_url()
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        asyncio.run(migrate_online(database_url))
    else:
        with ThreadPoolExecutor(max_workers=1) as executor:
            executor.submit(asyncio.run, migrate_online(database_url)).result()


if context.is_offline_mode():
    context.configure(
        url=_resolve_database_url(),
        target_metadata=Base.metadata,
        literal_binds=True,
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    run_online_migrations()
