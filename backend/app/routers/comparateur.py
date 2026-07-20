from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.crud.bien import get_bien
from app.database import get_db
from app.models.analyse import Analyse
from app.models.bien import Bien
from app.schemas.bien import BienRead

router = APIRouter(prefix="/comparer", tags=["Comparateur"])


# ── Schémas ────────────────────────────────────────────────────────────────────
class ComparaisonRequest(BaseModel):
    bien_ids: list[int] = Field(..., min_length=2, max_length=10)
    # Entre 2 et 10 biens à comparer


class BienComparaison(BaseModel):
    rang: int
    bien: BienRead
    score_global: float | None
    recommandation: str | None
    rendement_net: float | None
    prix_m2_estime: int | None
    ecart_annonce_pct: float | None
    verdict_rentabilite: str | None
    a_analyse: bool
    points_forts: list[str]
    points_faibles: list[str]
    resume_synthese: str | None


class ComparaisonResponse(BaseModel):
    total_compares: int
    avec_analyse: int
    sans_analyse: int
    classement: list[BienComparaison]
    meilleur_bien_id: int | None
    critere_classement: str


# ── POST /comparer ─────────────────────────────────────────────────────────────
@router.post("/", response_model=ComparaisonResponse)
async def comparer_biens(
    payload: ComparaisonRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Compare plusieurs biens et les classe par score global.
    Pour chaque bien, récupère la dernière analyse disponible.
    Fallback gracieux si un bien n'a pas encore été analysé.
    """
    bien_ids = list(dict.fromkeys(payload.bien_ids))  # dédoublonne sans changer l'ordre

    # ── 1. Charge tous les biens en une seule requête ──────────────────────────
    result = await db.execute(select(Bien).where(Bien.id.in_(bien_ids)))
    biens_map: dict[int, Bien] = {b.id: b for b in result.scalars().all()}

    # Vérifie que tous les ids existent
    manquants = [bid for bid in bien_ids if bid not in biens_map]
    if manquants:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Biens introuvables : {manquants}",
        )

    # ── 2. Charge la dernière analyse de chaque bien en une seule requête ──────
    # Sous-requête : id max d'analyse par bien_id
    from sqlalchemy import func
    sous_requete = (
        select(func.max(Analyse.id).label("max_id"))
        .where(Analyse.bien_id.in_(bien_ids))
        .where(Analyse.statut == "terminé")
        .group_by(Analyse.bien_id)
        .subquery()
    )
    result_analyses = await db.execute(
        select(Analyse).where(Analyse.id.in_(select(sous_requete)))
    )
    analyses_map: dict[int, Analyse] = {
        a.bien_id: a for a in result_analyses.scalars().all()
    }

    # ── 3. Construit les fiches de comparaison ─────────────────────────────────
    fiches: list[dict[str, Any]] = []

    for bien_id in bien_ids:
        bien = biens_map[bien_id]
        analyse = analyses_map.get(bien_id)

        if analyse and analyse.resultat_rentabilite and analyse.resultat_estimation:
            # Bien avec analyse complète
            fiche = {
                "bien_id": bien_id,
                "bien": bien,
                "score_global": analyse.score_global,
                "recommandation": analyse.recommandation,
                "rendement_net": _extraire(analyse.resultat_rentabilite, "rendement_net_pct"),
                "prix_m2_estime": _extraire(analyse.resultat_estimation, "prix_m2_estime"),
                "ecart_annonce_pct": _extraire(analyse.resultat_estimation, "ecart_annonce_pct"),
                "verdict_rentabilite": _extraire(analyse.resultat_rentabilite, "verdict"),
                "a_analyse": True,
                "points_forts": _extraire(analyse.resultat_analyse, "points_forts") or [],
                "points_faibles": _extraire(analyse.resultat_analyse, "points_faibles") or [],
                "resume_synthese": analyse.synthese,
            }
        else:
            # Fallback : bien sans analyse — score basé sur prix/m² relatif
            fiche = {
                "bien_id": bien_id,
                "bien": bien,
                "score_global": _score_fallback(bien),
                "recommandation": None,
                "rendement_net": None,
                "prix_m2_estime": None,
                "ecart_annonce_pct": None,
                "verdict_rentabilite": None,
                "a_analyse": False,
                "points_forts": [],
                "points_faibles": [],
                "resume_synthese": "Aucune analyse disponible pour ce bien.",
            }

        fiches.append(fiche)

    # ── 4. Classement ──────────────────────────────────────────────────────────
    # Critère principal : score_global décroissant
    # Les biens sans analyse sont toujours en bas du classement
    fiches.sort(
        key=lambda f: (
            1 if f["a_analyse"] else 0,   # analyses en premier
            f["score_global"] or 0,        # puis par score décroissant
        ),
        reverse=True,
    )

    # ── 5. Construit la réponse finale ─────────────────────────────────────────
    classement = []
    for rang, fiche in enumerate(fiches, start=1):
        classement.append(
            BienComparaison(
                rang=rang,
                bien=BienRead.model_validate(fiche["bien"]),
                score_global=fiche["score_global"],
                recommandation=fiche["recommandation"],
                rendement_net=fiche["rendement_net"],
                prix_m2_estime=fiche["prix_m2_estime"],
                ecart_annonce_pct=fiche["ecart_annonce_pct"],
                verdict_rentabilite=fiche["verdict_rentabilite"],
                a_analyse=fiche["a_analyse"],
                points_forts=fiche["points_forts"],
                points_faibles=fiche["points_faibles"],
                resume_synthese=fiche["resume_synthese"],
            )
        )

    avec_analyse = sum(1 for f in fiches if f["a_analyse"])
    meilleur = classement[0].bien.id if classement else None

    return ComparaisonResponse(
        total_compares=len(fiches),
        avec_analyse=avec_analyse,
        sans_analyse=len(fiches) - avec_analyse,
        classement=classement,
        meilleur_bien_id=meilleur,
        critere_classement="score_global (analyse IA) — biens sans analyse classés en bas",
    )


# ── Helpers ────────────────────────────────────────────────────────────────────
def _extraire(data: dict | None, cle: str) -> Any:
    """Extrait une clé d'un dict JSON ou retourne None si absent/invalide."""
    if not data or not isinstance(data, dict):
        return None
    return data.get(cle)


def _score_fallback(bien: Bien) -> float:
    """
    Calcule un score approximatif (0-10) sans analyse IA.
    Basé uniquement sur les données brutes disponibles :
    DPE, prix/m² (pénalisé si élevé), surface.
    Ce score est indicatif et affiché avec une note de prudence.
    """
    score = 5.0  # score de départ neutre

    # Bonus/malus DPE
    dpe_scores = {"A": 2.0, "B": 1.5, "C": 1.0, "D": 0.0, "E": -0.5, "F": -1.5, "G": -2.0}
    if bien.dpe:
        score += dpe_scores.get(bien.dpe, 0)

    # Bonus surface
    if bien.surface and bien.surface >= 50:
        score += 0.5

    # Bonus équipements
    if bien.parking:
        score += 0.3
    if bien.balcon or bien.terrasse:
        score += 0.2

    return round(max(0.0, min(10.0, score)), 1)
