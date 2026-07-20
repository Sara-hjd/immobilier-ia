"""
Endpoint de recherche sémantique sur les annonces immobilières.

GET /biens/semantic?q=studio+calme+parking&prix_max=600000&top_n=10

Fonctionnement :
  1. Encode la requête avec all-MiniLM-L6-v2
  2. Calcule la similarité cosinus contre l'index en mémoire (numpy)
  3. Applique les filtres classiques (prix, ville, type) sur les candidats triés
  4. Retourne top_n résultats avec leur score de similarité

Extraction automatique du budget :
  - "budget 600k" → prix_max=600 000
  - "budget 1.2M" → prix_max=1 200 000
"""

from __future__ import annotations

import re
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.bien import BienRead
from app.services.embedding_store import embedding_store

router = APIRouter(prefix="/biens", tags=["Biens"])


# ── Extraction automatique de budget ──────────────────────────────────────────
def _extract_budget(text: str) -> float | None:
    """
    Détecte un budget dans la requête libre.
    Exemples :
      "budget 600k"  → 600_000
      "budget 1.5M"  → 1_500_000
      "moins de 800000" → 800_000
    """
    patterns = [
        r"(?:budget|moins\s+de|max|maxi|jusqu.?\u00e0)\s*(\d+(?:[.,]\d+)?)\s*([kKmMdD]?)",
        r"(\d+(?:[.,]\d+)?)\s*([kK])\s*(?:dh|mad|dhs)?",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            val    = float(m.group(1).replace(",", "."))
            suffix = m.group(2).lower()
            if suffix == "k":
                val *= 1_000
            elif suffix == "m":
                val *= 1_000_000
            return val
    return None


# ── Endpoint ──────────────────────────────────────────────────────────────────
@router.get(
    "/semantic",
    summary="Recherche sémantique par langage naturel",
    response_description="Top N biens les plus similaires avec leur score",
)
async def recherche_semantique(
    q: Annotated[
        str,
        Query(
            min_length=2,
            max_length=500,
            description="Requête en langage naturel (ex: 'studio calme parking budget 600k')",
        ),
    ],
    top_n: Annotated[
        int,
        Query(ge=1, le=20, description="Nombre maximum de résultats"),
    ] = 10,
    prix_min: Annotated[float | None, Query(ge=0, description="Prix minimum (DH)")] = None,
    prix_max: Annotated[float | None, Query(ge=0, description="Prix maximum (DH)")] = None,
    ville: Annotated[
        str | None,
        Query(max_length=100, description="Filtrer par ville (contient)"),
    ] = None,
    type_transaction: Annotated[
        str | None,
        Query(pattern="^(vente|location)$", description="'vente' ou 'location'"),
    ] = None,
    type_bien: Annotated[
        str | None,
        Query(max_length=50, description="ex: 'appartement', 'maison', 'studio'"),
    ] = None,
    rebuild: Annotated[
        bool,
        Query(description="Forcer la reconstruction de l'index (admin)"),
    ] = False,
    db: AsyncSession = Depends(get_db),
):
    # ── Rebuild si nécessaire ──────────────────────────────────────────────────
    if rebuild or not embedding_store.is_ready:
        await embedding_store.build(db)

    if not embedding_store.is_ready:
        raise HTTPException(
            status_code=503,
            detail=(
                "Index sémantique non disponible. "
                "Réessayez dans quelques instants ou ajoutez ?rebuild=true."
            ),
        )

    # ── Budget automatique depuis la requête ───────────────────────────────────
    auto_budget        = _extract_budget(q)
    effective_prix_max = prix_max if prix_max is not None else auto_budget

    # ── Recherche ──────────────────────────────────────────────────────────────
    raw = embedding_store.search(
        query=q,
        top_n=top_n,
        prix_min=prix_min,
        prix_max=effective_prix_max,
        ville=ville,
        type_transaction=type_transaction,
        type_bien=type_bien,
    )

    # ── Réponse ────────────────────────────────────────────────────────────────
    return {
        "query":          q,
        "total_indexed":  embedding_store.nb_indexed,
        "budget_detecte": effective_prix_max,
        "nb_resultats":   len(raw),
        "resultats": [
            {
                "score_similarite": item["score_similarite"],
                "bien":             BienRead.model_validate(item["bien"]),
            }
            for item in raw
        ],
    }


# ── Statut de l'index ─────────────────────────────────────────────────────────
@router.get(
    "/semantic/status",
    summary="Statut de l'index sémantique",
    tags=["Biens"],
)
async def semantic_status(db: AsyncSession = Depends(get_db)):
    if not embedding_store.is_ready:
        return {
            "status":       "non_pret",
            "nb_indexed":   0,
            "message":      "Appelez GET /biens/semantic?q=...&rebuild=true pour initialiser.",
        }
    return {
        "status":     "pret",
        "nb_indexed": embedding_store.nb_indexed,
    }
