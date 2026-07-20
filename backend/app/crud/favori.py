from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.favori import Favori
from app.schemas.favori import FavoriCreate


# ── Helper interne ─────────────────────────────────────────────────────────────
async def _get_favori(
    db: AsyncSession,
    bien_id: int,
    session_id: str,
) -> Favori | None:
    """Retourne un favori exact (session + bien) ou None."""
    stmt = select(Favori).where(
        Favori.bien_id == bien_id,
        Favori.session_id == session_id,
    )
    return (await db.execute(stmt)).scalar_one_or_none()


# ── add_favori ─────────────────────────────────────────────────────────────────
async def add_favori(db: AsyncSession, data: FavoriCreate) -> Favori:
    """
    Insère un favori en base.
    Lève HTTP 409 si la combinaison (session_id, bien_id) existe déjà
    (contrainte UNIQUE uq_favoris_session_bien).
    """
    favori = Favori(**data.model_dump())
    db.add(favori)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce bien est déjà dans vos favoris.",
        )

    # Rechargement avec la relation bien pour retourner un FavoriRead complet
    stmt = (
        select(Favori)
        .options(selectinload(Favori.bien))
        .where(Favori.id == favori.id)
    )
    return (await db.execute(stmt)).scalar_one()


# ── remove_favori ──────────────────────────────────────────────────────────────
async def remove_favori(
    db: AsyncSession,
    bien_id: int,
    session_id: str,
) -> bool:
    """
    Supprime un favori.
    Retourne True si supprimé, False si le favori n'existait pas.
    """
    favori = await _get_favori(db, bien_id, session_id)
    if not favori:
        return False

    await db.delete(favori)
    await db.commit()
    return True


# ── get_favoris ────────────────────────────────────────────────────────────────
async def get_favoris(db: AsyncSession, session_id: str) -> list[Favori]:
    """
    Retourne tous les favoris d'une session avec le bien complet chargé via JOIN.
    Triés par date d'ajout décroissante (le plus récent en premier).
    """
    stmt = (
        select(Favori)
        .options(selectinload(Favori.bien))
        .where(Favori.session_id == session_id)
        .order_by(Favori.date_ajout.desc())
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


# ── is_favori ──────────────────────────────────────────────────────────────────
async def is_favori(
    db: AsyncSession,
    bien_id: int,
    session_id: str,
) -> bool:
    """
    Vérifie si un bien est dans les favoris d'une session.
    Requête légère (SELECT 1) — utilisée pour le bouton cœur React.
    """
    stmt = select(Favori.id).where(
        Favori.bien_id == bien_id,
        Favori.session_id == session_id,
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none() is not None


# ── update_note_favori ─────────────────────────────────────────────────────────
async def update_note_favori(
    db: AsyncSession,
    bien_id: int,
    session_id: str,
    note: str | None,
) -> Favori | None:
    """
    Met à jour la note personnelle d'un favori.
    Retourne le favori mis à jour, ou None s'il n'existe pas.
    """
    favori = await _get_favori(db, bien_id, session_id)
    if not favori:
        return None

    favori.note_personnelle = note
    await db.commit()

    # Rechargement avec le bien
    stmt = (
        select(Favori)
        .options(selectinload(Favori.bien))
        .where(Favori.id == favori.id)
    )
    return (await db.execute(stmt)).scalar_one()
