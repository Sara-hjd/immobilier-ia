from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

if TYPE_CHECKING:
    from app.models.bien import Bien

from app.database import Base


class Favori(Base):
    __tablename__ = "favoris"

    # ── Clé primaire ───────────────────────────────────────────────────────────
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # ── Clé étrangère vers biens ───────────────────────────────────────────────
    bien_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("biens.id", ondelete="CASCADE"), nullable=False
    )
    # Si le bien est supprimé, ses favoris sont supprimés en cascade

    # ── Identifiant de session client (anonyme) ────────────────────────────────
    session_id: Mapped[str] = mapped_column(String(100), nullable=False)
    # UUID généré par le frontend pour identifier un utilisateur sans compte.
    # Ex : "550e8400-e29b-41d4-a716-446655440000"

    # ── Contenu ────────────────────────────────────────────────────────────────
    note_personnelle: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Commentaire libre de l'utilisateur sur ce bien (max non imposé en DB)

    # ── Métadonnées ────────────────────────────────────────────────────────────
    date_ajout: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    # Date d'ajout aux favoris — automatiquement remplie par PostgreSQL

    # ── Relation SQLAlchemy vers Bien ──────────────────────────────────────────
    bien: Mapped["Bien"] = relationship("Bien", foreign_keys=[bien_id], lazy="select")
    # Permet d'accéder au bien depuis un favori : favori.bien.titre

    # ── Index et contraintes ───────────────────────────────────────────────────
    __table_args__ = (
        Index("ix_favoris_session_id", "session_id"),
        # Accélère les requêtes GET /favoris?session_id=... (très fréquentes)

        UniqueConstraint("session_id", "bien_id", name="uq_favoris_session_bien"),
        # Empêche qu'un même bien soit ajouté deux fois par la même session
    )
