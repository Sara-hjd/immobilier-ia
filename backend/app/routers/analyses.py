from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.crud.analyse import (
    create_analyse,
    get_analyse,
    get_analyses_by_bien,
    get_historique,
)
from app.crud.bien import get_bien
from app.database import get_db
from app.schemas.analyse import AnalyseCreate, AnalyseRead, AnalyseStatus

router = APIRouter(prefix="/analyses", tags=["Analyses"])


# ── POST /analyses ─────────────────────────────────────────────────────────────
@router.post("/", response_model=AnalyseStatus, status_code=status.HTTP_202_ACCEPTED)
async def lancer_analyse(
    data: AnalyseCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """
    Lance une analyse complète d'un bien via le pipeline multi-agent.
    L'analyse est exécutée en tâche de fond (non bloquant).
    Retourne immédiatement l'id de l'analyse avec statut 'en_attente'.
    HTTP 202 Accepted = la demande est reçue mais pas encore traitée.
    """
    # Vérifie que le bien existe avant de créer l'analyse
    bien = await get_bien(db, data.bien_id)
    if not bien:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Bien id={data.bien_id} introuvable",
        )

    # Crée l'entrée en base avec statut "en_attente"
    analyse = await create_analyse(db, data)
    if not analyse:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Impossible de créer l'analyse en base",
        )

    # Lance le pipeline en arrière-plan sans bloquer la réponse HTTP
    background_tasks.add_task(_executer_pipeline, analyse.id)

    return AnalyseStatus.model_validate(analyse)


# ── GET /analyses/{id} ─────────────────────────────────────────────────────────
@router.get("/{analyse_id}", response_model=AnalyseRead)
async def detail_analyse(
    analyse_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne le résultat complet d'une analyse avec les données du bien associé.
    Utilisé pour polling côté client jusqu'à ce que statut = 'terminé'.
    """
    analyse = await get_analyse(db, analyse_id, with_bien=True)
    if not analyse:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analyse id={analyse_id} introuvable",
        )
    return AnalyseRead.model_validate(analyse)


# ── GET /analyses/{id}/status ──────────────────────────────────────────────────
@router.get("/{analyse_id}/status", response_model=AnalyseStatus)
async def statut_analyse(
    analyse_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne uniquement le statut et le score d'une analyse (réponse légère).
    Idéal pour le polling fréquent côté frontend pendant l'exécution du pipeline.
    """
    analyse = await get_analyse(db, analyse_id)
    if not analyse:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analyse id={analyse_id} introuvable",
        )
    return AnalyseStatus.model_validate(analyse)


# ── GET /analyses/bien/{bien_id} ───────────────────────────────────────────────
@router.get("/bien/{bien_id}", response_model=list[AnalyseRead])
async def analyses_par_bien(
    bien_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne toutes les analyses d'un bien donné, triées par date décroissante.
    Permet de voir l'historique des analyses pour un même bien.
    """
    bien = await get_bien(db, bien_id)
    if not bien:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Bien id={bien_id} introuvable",
        )

    analyses = await get_analyses_by_bien(db, bien_id)
    return [AnalyseRead.model_validate(a) for a in analyses]


# ── GET /analyses/historique ───────────────────────────────────────────────────
@router.get("/historique/", response_model=list[dict])
async def historique_analyses(
    limit: int = Query(default=50, ge=1, le=200),
    statut: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """
    Historique global des analyses avec infos du bien joint.
    Filtre optionnel par statut : en_attente, en_cours, terminé, erreur.
    """
    statuts_valides = {"en_attente", "en_cours", "terminé", "erreur"}
    if statut and statut not in statuts_valides:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Statut invalide. Valeurs acceptées : {statuts_valides}",
        )

    return await get_historique(db, limit=limit, statut=statut)


# ── Tâche de fond ──────────────────────────────────────────────────────────────
async def _executer_pipeline(analyse_id: int) -> None:
    """
    Exécute le pipeline multi-agent en arrière-plan.
    Ouvre sa propre session DB (indépendante de la requête HTTP).
    Importe l'orchestrateur ici pour éviter les imports circulaires.
    """
    from app.agents.orchestrateur import OrchestreurAnalyse
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        orchestrateur = OrchestreurAnalyse(db)
        await orchestrateur.executer(analyse_id)
