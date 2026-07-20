import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

# Charge la config alembic.ini
config = context.config

# Configure les logs depuis alembic.ini
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# ── Import des modèles pour l'autogenerate ─────────────────────────────────────
# OBLIGATOIRE : Alembic doit connaître tous les modèles pour détecter les changements
from app.database import Base       # noqa: E402
from app.models import Bien, Analyse  # noqa: E402, F401

# ── Override de l'URL depuis .env ──────────────────────────────────────────────
# Priorité : .env > alembic.ini — évite de dupliquer les credentials
from app.config import get_settings  # noqa: E402
settings = get_settings()
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)

target_metadata = Base.metadata

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


async def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """
    Mode online avec moteur ASYNC (SQLAlchemy 2.0).
    async_engine_from_config crée un moteur asyncpg compatible Alembic.
    asyncio.run() exécute les migrations dans une boucle événementielle.
    """
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async def do_run_migrations() -> None:
        async with connectable.connect() as connection:
            await connection.run_sync(_run_migrations_sync)
        await connectable.dispose()

    asyncio.run(do_run_migrations())


def _run_migrations_sync(connection) -> None:
    """Exécute les migrations dans le contexte synchrone requis par Alembic."""
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,       # détecte les changements de type de colonne
        compare_server_default=True,  # détecte les changements de valeur par défaut
    )
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    asyncio.run(run_migrations_offline())
else:
    run_migrations_online()
