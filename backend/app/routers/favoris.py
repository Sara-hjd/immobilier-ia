"""
Router /favoris — Gestion des biens favoris par session anonyme.
L'identification se fait via le header X-Session-ID (UUID côté frontend).
"""

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from loguru import logger
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.crud.favori import (
    add_favori,
    get_favoris,
    is_favori,
    remove_favori,
    update_note_favori,
)
from app.database import get_db
from app.schemas.favori import FavoriCreate, FavoriRead

router = APIRouter(prefix="/favoris", tags=["Favoris"])


# ── Schema local — corps du PATCH /note ───────────────────────────────────────
class NoteUpdate(BaseModel):
    note: Optional[str] = Field(default=None, max_length=2000)
    # Nouvelle note personnelle (None pour effacer la note existante)


# ── Dependency — header X-Session-ID ─────────────────────────────────────────
async def get_session_id(
    x_session_id: str = Header(
        ...,
        alias="X-Session-ID",
        min_length=10,
        description="Identifiant de session anonyme (UUID généré par le frontend)",
    ),
) -> str:
    """
    Extrait et valide le header X-Session-ID.
    Ce header est requis sur toutes les routes /favoris.
    """
    return x_session_id


# ── GET /favoris/ ─────────────────────────────────────────────────────────────
@router.get("/", response_model=list[FavoriRead])
async def liste_favoris(
    session_id: str = Depends(get_session_id),
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne tous les biens favoris de la session courante.
    Triés par date d'ajout décroissante (le plus récent en premier).
    Inclut le bien complet (titre, prix, surface, photos...).
    """
    favoris = await get_favoris(db, session_id=session_id)
    logger.debug(f"[Favoris] session={session_id[:8]}... — {len(favoris)} favori(s)")
    return [FavoriRead.model_validate(f) for f in favoris]


# ── POST /favoris/{bien_id} ───────────────────────────────────────────────────
@router.post(
    "/{bien_id}",
    response_model=FavoriRead,
    status_code=status.HTTP_201_CREATED,
)
async def ajouter_favori(
    bien_id: int,
    session_id: str = Depends(get_session_id),
    note_personnelle: Optional[str] = Query(default=None, max_length=2000),
    db: AsyncSession = Depends(get_db),
):
    """
    Ajoute un bien aux favoris de la session.
    - **201** : favori créé avec succès.
    - **409** : bien déjà en favori pour cette session.
    - **422** : bien_id invalide.
    """
    data = FavoriCreate(
        bien_id=bien_id,
        session_id=session_id,
        note_personnelle=note_personnelle,
    )
    favori = await add_favori(db, data=data)
    logger.info(f"[Favoris] ajouté bien_id={bien_id} | session={session_id[:8]}...")
    return FavoriRead.model_validate(favori)


# ── DELETE /favoris/{bien_id} ─────────────────────────────────────────────────
@router.delete("/{bien_id}", status_code=status.HTTP_204_NO_CONTENT)
async def supprimer_favori(
    bien_id: int,
    session_id: str = Depends(get_session_id),
    db: AsyncSession = Depends(get_db),
):
    """
    Retire un bien des favoris de la session.
    - **204** : supprimé avec succès.
    - **404** : ce bien n'est pas dans les favoris de cette session.
    """
    supprime = await remove_favori(db, bien_id=bien_id, session_id=session_id)
    if not supprime:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Le bien id={bien_id} n'est pas dans vos favoris.",
        )
    logger.info(f"[Favoris] retiré bien_id={bien_id} | session={session_id[:8]}...")


# ── GET /favoris/{bien_id}/check ──────────────────────────────────────────────
@router.get("/{bien_id}/check", response_model=dict)
async def verifier_favori(
    bien_id: int,
    session_id: str = Depends(get_session_id),
    db: AsyncSession = Depends(get_db),
):
    """
    Vérifie si un bien est dans les favoris de la session.
    Utilisé pour l'état initial du **bouton cœur** React.
    Retourne `{ "est_favori": true/false }`.
    """
    est_en_favori = await is_favori(db, bien_id=bien_id, session_id=session_id)
    return {"est_favori": est_en_favori}


# ── PATCH /favoris/{bien_id}/note ─────────────────────────────────────────────
@router.patch("/{bien_id}/note", response_model=FavoriRead)
async def modifier_note(
    bien_id: int,
    body: NoteUpdate,
    session_id: str = Depends(get_session_id),
    db: AsyncSession = Depends(get_db),
):
    """
    Modifie la note personnelle d'un favori.
    Passer `note: null` pour effacer la note existante.
    - **200** : note mise à jour.
    - **404** : ce bien n'est pas dans les favoris de cette session.
    """
    favori = await update_note_favori(
        db,
        bien_id=bien_id,
        session_id=session_id,
        note=body.note,
    )
    if not favori:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Le bien id={bien_id} n'est pas dans vos favoris.",
        )
    logger.info(f"[Favoris] note mise à jour bien_id={bien_id} | session={session_id[:8]}...")
    return FavoriRead.model_validate(favori)
