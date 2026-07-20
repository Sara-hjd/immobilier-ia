from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import declarative_base

from app.config import get_settings

settings = get_settings()

# ── Engine ─────────────────────────────────────────────────────────────────────
# Point d'entrée unique vers PostgreSQL.
# create_async_engine crée un pool de connexions réutilisables (non-bloquantes).
# echo=True affiche chaque requête SQL dans le terminal (désactiver en production).
# pool_pre_ping=True vérifie que la connexion est vivante avant chaque requête
# (évite les erreurs "connexion fermée" après une longue inactivité).
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)

# ── Session factory ────────────────────────────────────────────────────────────
# async_sessionmaker fabrique des sessions de travail avec la DB.
# Une session = une "conversation" avec PostgreSQL : on y exécute des requêtes,
# on accumule les changements, puis on commit() ou rollback() en bloc.
# expire_on_commit=False : les objets restent accessibles après un commit
# (important en async pour éviter des lazy-load non souhaités).
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# ── Base ───────────────────────────────────────────────────────────────────────
# Classe parente de tous les modèles SQLAlchemy du projet.
# Chaque modèle (ex: Bien, Analyse) héritera de Base pour être reconnu
# par SQLAlchemy et lié à une table PostgreSQL.
Base = declarative_base()


# ── Dependency FastAPI ─────────────────────────────────────────────────────────
# Générateur async injecté dans chaque route via Depends(get_db).
# Il ouvre une session, la fournit à la route, puis la ferme proprement
# qu'il y ait eu une erreur ou non (le try/finally garantit la fermeture).
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
