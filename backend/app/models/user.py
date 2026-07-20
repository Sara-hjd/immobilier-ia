from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    Index,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class User(Base):
    __tablename__ = "users"

    # ── Clé primaire ───────────────────────────────────────────────────────────
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    # ── Authentification ───────────────────────────────────────────────────────
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    # Email unique pour l'authentification

    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    # Hash bcrypt du mot de passe (jamais stocker en clair)

    # ── Profil ────────────────────────────────────────────────────────────────
    first_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Prénom de l'utilisateur

    last_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Nom de l'utilisateur

    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Numéro de téléphone optionnel

    role: Mapped[str] = mapped_column(String(50), nullable=False, default="user")
    # Rôle de l'utilisateur : "user", "admin", "agent"

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Compte actif ou désactivé

    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Email vérifié ou non

    # ── Refresh Token ──────────────────────────────────────────────────────────
    refresh_token: Mapped[str | None] = mapped_column(String(500), nullable=True, unique=True)
    # Token de refresh stocké pour révoquer si nécessaire

    # ── Métadonnées ────────────────────────────────────────────────────────────
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    # Date de création du compte

    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )
    # Date de dernière mise à jour

    last_login: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Date de dernière connexion

    # ── Index pour les recherches fréquentes ──────────────────────────────────
    __table_args__ = (
        Index("ix_users_email", "email"),
        Index("ix_users_role", "role"),
    )
