from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # ── Database ───────────────────────────────────────────────────────────────
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/immo_ai"

    # ── Groq AI ────────────────────────────────────────────────────────────────
    GROQ_API_KEY: str
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    # ── Security ───────────────────────────────────────────────────────────────
    SECRET_KEY: str = "your-secret-key-change-in-production-use-openssl-rand-hex-32"

    # ── Application ────────────────────────────────────────────────────────────
    APP_ENV: str = "development"
    DEBUG: bool = True
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000

    # ── CORS ───────────────────────────────────────────────────────────────────
    BACKEND_CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173"]

    # ── Validation : GROQ_API_KEY obligatoire et non vide ─────────────────────
    @field_validator("GROQ_API_KEY")
    @classmethod
    def groq_api_key_must_not_be_empty(cls, v: str) -> str:
        if not v or v.startswith("gsk_xxx"):
            raise ValueError(
                "GROQ_API_KEY est obligatoire. "
                "Renseigne ta vraie clé dans le fichier .env"
            )
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


# ── Exemple d'utilisation ──────────────────────────────────────────────────────
# from app.config import get_settings
#
# settings = get_settings()
# print(settings.DATABASE_URL)       # postgresql+asyncpg://...
# print(settings.GROQ_API_KEY)       # gsk_...
# print(settings.BACKEND_CORS_ORIGINS)  # ['http://localhost:3000', ...]
#
# Grâce à @lru_cache, get_settings() est appelée UNE seule fois :
# chaque import suivant retourne le même objet mis en cache.
