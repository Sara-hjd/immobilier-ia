from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from app.config import get_settings
from app.database import Base, engine
from app.routers import analyses, auth, biens, chat, comparateur, export, favoris, semantic, stats

settings = get_settings()


# ── Lifespan ───────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Exécuté au démarrage ET à l'arrêt de l'application.
    - Startup : importe les modèles, crée les tables manquantes, log les infos.
    - Shutdown : ferme le pool de connexions PostgreSQL proprement.
    """
    # ── Startup ────────────────────────────────────────────────────────────────
    print("\n" + "═" * 55)
    print(f"  IMMO-AI démarrage — env={settings.APP_ENV}")
    print(f"  Modèle LLM : {settings.GROQ_MODEL}")
    print("═" * 55 + "\n")
    
    # Import des modèles pour que Base les connaisse avant create_all
    from app.models import Bien, Analyse, User  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        logger.info("Tables PostgreSQL vérifiées / créées")

    # ── Warm-up index sémantique (en arrière-plan, sans bloquer le démarrage) ─
    async def _warmup_embeddings() -> None:
        from app.database import AsyncSessionLocal
        from app.services.embedding_store import embedding_store
        async with AsyncSessionLocal() as session:
            await embedding_store.build(session)

    import asyncio as _asyncio
    _asyncio.ensure_future(_warmup_embeddings())

    yield  # ← l'application tourne ici

    # ── Shutdown ───────────────────────────────────────────────────────────────
    await engine.dispose()
    logger.info("Pool de connexions PostgreSQL fermé — arrêt propre")


# ── Application FastAPI ────────────────────────────────────────────────────────
app = FastAPI(
    title="IMMO-AI",
    description="API d'analyse immobilière par intelligence artificielle multi-agents",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)


# ── CORS ───────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Routers ────────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(biens.router)
app.include_router(analyses.router)
app.include_router(comparateur.router)
app.include_router(stats.router, tags=["Statistiques"])
app.include_router(chat.router, tags=["Chat IA"])
app.include_router(favoris.router, tags=["Favoris"])
app.include_router(export.router)
app.include_router(semantic.router)


# ── Health check ───────────────────────────────────────────────────────────────
@app.get("/health", tags=["Système"])
async def health():
    """
    Vérifie que l'API et la connexion PostgreSQL sont opérationnelles.
    Utilisé par les load balancers, Docker healthcheck, monitoring.
    """
    from sqlalchemy import text

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception as e:
        logger.error(f"Health check DB échoué : {e}")
        db_status = "erreur"

    return {
        "status": "ok" if db_status == "ok" else "dégradé",
        "api": "ok",
        "database": db_status,
        "env": settings.APP_ENV,
        "version": "1.0.0",
    }
