import unicodedata
from math import ceil

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from loguru import logger

from app.crud.bien import (
    count_biens,
    create_biens_bulk,
    get_bien,
    get_biens,
    get_bonnes_affaires,
    search_biens,
)
from app.database import get_db
from app.schemas.bien import BienBonneAffaire, BienCreate, BienFilter, BienRead

router = APIRouter(prefix="/biens", tags=["Biens"])

KNOWN_CITIES = [
    "Casablanca", "Rabat", "Marrakech", "Fès", "Tanger", "Agadir", "Meknès",
    "Oujda", "Kénitra", "Tétouan", "Salé", "Témara", "Mohammedia", "El Jadida",
    "Safi", "Béni Mellal", "Nador", "Settat", "Khouribga", "Khénifra",
    "Laâyoune", "Dakhla", "Ouarzazate", "Errachidia", "Ifrane", "Al Hoceima",
    "Tiznit", "Essaouira", "Larache", "Berkane",
]


def _normalize_ville(raw: str) -> str:
    """Extrait le nom de ville canonique depuis une valeur 'Casablanca Ain Diab'."""
    for city in KNOWN_CITIES:
        if raw.lower().startswith(city.lower()):
            return city
    return raw.split()[0] if raw else raw


# ── GET /biens/villes ──────────────────────────────────────────────────────────
@router.get("/villes", response_model=list[str])
async def liste_villes(
    min_annonces: int = Query(default=5, ge=1),
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne les villes normalisées ayant au moins `min_annonces` annonces
    (ex: 'Casablanca Ain Diab' → 'Casablanca'), triées par volume décroissant.
    Les petites villes avec peu d'annonces sont exclues.
    """
    from sqlalchemy import select, func
    from app.models.bien import Bien

    stmt = (
        select(Bien.ville, func.count(Bien.id).label("nb"))
        .where(Bien.ville.isnot(None))
        .group_by(Bien.ville)
    )
    rows = (await db.execute(stmt)).all()

    city_counts: dict[str, int] = {}
    for r in rows:
        norm = _normalize_ville(r.ville)
        city_counts[norm] = city_counts.get(norm, 0) + r.nb

    def _alpha_key(s: str) -> str:
        return unicodedata.normalize("NFD", s.lower())

    grandes_villes = sorted(
        [city for city, nb in city_counts.items() if nb >= min_annonces],
        key=_alpha_key,
    )
    return grandes_villes


# ── GET /biens ─────────────────────────────────────────────────────────────────
@router.get("/", response_model=dict)
async def liste_biens(
    ville: str | None = Query(default=None),
    type_bien: str | None = Query(default=None),
    type_transaction: str | None = Query(default=None),
    prix_min: float | None = Query(default=None, ge=0),
    prix_max: float | None = Query(default=None, ge=0),
    surface_min: float | None = Query(default=None, ge=0),
    surface_max: float | None = Query(default=None, ge=0),
    nb_pieces_min: int | None = Query(default=None, ge=1),
    nb_pieces_max: int | None = Query(default=None, ge=1),
    dpe: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """
    Liste paginée des biens avec filtres dynamiques.
    Retourne les biens + métadonnées de pagination (total, pages).
    """
    filters = BienFilter(
        ville=ville,
        type_bien=type_bien,
        type_transaction=type_transaction,
        prix_min=prix_min,
        prix_max=prix_max,
        surface_min=surface_min,
        surface_max=surface_max,
        nb_pieces_min=nb_pieces_min,
        nb_pieces_max=nb_pieces_max,
        dpe=dpe,
        page=page,
        limit=limit,
    )

    biens = await get_biens(db, filters)
    total = await count_biens(db, filters)

    return {
        "data": [BienRead.model_validate(b) for b in biens],
        "pagination": {
            "total": total,
            "page": page,
            "limit": limit,
            "pages": ceil(total / limit) if total > 0 else 0,
        },
    }


# ── GET /biens/stats ───────────────────────────────────────────────────────────
@router.get("/stats", response_model=dict)
async def stats_biens(
    ville: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """
    Statistiques globales sur les biens.
    Filtre optionnel par ville.
    """
    from sqlalchemy import func, select
    from app.models.bien import Bien

    query = select(
        func.count(Bien.id).label("total"),
        func.avg(Bien.prix).label("prix_moyen"),
        func.avg(Bien.prix_m2).label("prix_m2_moyen"),
        func.avg(Bien.surface).label("surface_moyenne"),
        func.min(Bien.prix).label("prix_min"),
        func.max(Bien.prix).label("prix_max"),
    )

    if ville:
        query = query.where(Bien.ville.ilike(f"%{ville}%"))

    result = await db.execute(query)
    row = result.mappings().one()

    return {
        "total": row["total"],
        "prix_moyen": round(row["prix_moyen"], 0) if row["prix_moyen"] else None,
        "prix_m2_moyen": round(row["prix_m2_moyen"], 0) if row["prix_m2_moyen"] else None,
        "surface_moyenne": round(row["surface_moyenne"], 1) if row["surface_moyenne"] else None,
        "prix_min": row["prix_min"],
        "prix_max": row["prix_max"],
        "filtre_ville": ville,
    }


# ── GET /biens/search ──────────────────────────────────────────────────────────
@router.get("/search", response_model=list[BienRead])
async def recherche_biens(
    q: str = Query(..., min_length=2, description="Texte libre à rechercher"),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """
    Recherche fulltext sur titre, description, ville et adresse.
    """
    biens = await search_biens(db, query_str=q, limit=limit)
    return [BienRead.model_validate(b) for b in biens]


# ── GET /biens/bonnes-affaires ────────────────────────────────────────────────
@router.get("/bonnes-affaires", response_model=dict)
async def bonnes_affaires(
    seuil_pct: float = Query(default=15.0, ge=1.0, le=50.0, description="Écart minimum en % sous la moyenne du groupe"),
    limit: int = Query(default=20, ge=1, le=50, description="Nombre maximum de résultats"),
    db: AsyncSession = Depends(get_db),
):
    """
    Détecte les **bonnes affaires** : biens dont le prix/m² est inférieur
    d'au moins `seuil_pct`% à la moyenne de leur groupe (ville + type de bien).

    - Seuls les groupes avec **au moins 3 comparables** sont considérés.
    - Triés par écart croissant (les plus sous-évalués en premier).
    - `ecart_marche_pct` est négatif : ex. `-18.5` = 18,5% sous la moyenne.
    """
    resultats = await get_bonnes_affaires(db, seuil_pct=seuil_pct, limit=limit)

    biens_enrichis = []
    for bien, ecart in resultats:
        bien_dict = BienRead.model_validate(bien).model_dump()
        bien_dict["ecart_marche_pct"] = round(ecart, 2)
        biens_enrichis.append(BienBonneAffaire(**bien_dict))

    logger.info(
        f"[BonnesAffaires] {len(biens_enrichis)} bien(s) trouvé(s) "
        f"avec seuil={seuil_pct}% | limit={limit}"
    )

    return {
        "total": len(biens_enrichis),
        "seuil_applique_pct": seuil_pct,
        "biens": [b.model_dump() for b in biens_enrichis],
    }


# ── GET /biens/quartiers ──────────────────────────────────────────────────────
@router.get("/quartiers", response_model=list[str])
async def liste_quartiers(
    ville: str = Query(..., min_length=2, description="Ville pour laquelle lister les quartiers"),
    min_annonces: int = Query(default=2, ge=1),
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne les quartiers disponibles pour une ville donnée.
    Extraits depuis le champ 'ville' des biens
    (ex: 'Casablanca Aïn Sebaâ' → 'Aïn Sebaâ').
    """
    from sqlalchemy import select, func
    from app.models.bien import Bien

    stmt = (
        select(Bien.ville, func.count(Bien.id).label("nb"))
        .where(
            Bien.ville.isnot(None),
            Bien.ville.ilike(f"{ville}%"),
        )
        .group_by(Bien.ville)
        .having(func.count(Bien.id) >= min_annonces)
    )
    rows = (await db.execute(stmt)).all()

    quartiers: set[str] = set()
    for r in rows:
        raw = r.ville.strip()
        if raw.lower().startswith(ville.lower()):
            neighborhood = raw[len(ville):].strip().strip(",").strip()
            if neighborhood:
                quartiers.add(neighborhood)

    return sorted(quartiers, key=lambda s: unicodedata.normalize("NFD", s.lower()))


# ── GET /biens/{id} ────────────────────────────────────────────────────────────
@router.get("/{bien_id}", response_model=BienRead)
async def detail_bien(
    bien_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    Retourne le détail complet d'un bien par son id.
    Lève 404 si le bien n'existe pas.
    """
    bien = await get_bien(db, bien_id)
    if not bien:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Bien id={bien_id} introuvable",
        )
    return BienRead.model_validate(bien)


# ── POST /biens/import ─────────────────────────────────────────────────────────
@router.post("/import", response_model=dict, status_code=status.HTTP_201_CREATED)
async def import_biens(
    biens_data: list[BienCreate],
    db: AsyncSession = Depends(get_db),
):
    """
    Import en masse de biens (scraping ou fichier).
    Ignore automatiquement les doublons (url_source déjà présente).
    Retourne le nombre de biens insérés et ignorés.
    """
    if not biens_data:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La liste de biens est vide",
        )

    inseres = await create_biens_bulk(db, biens_data)

    return {
        "inseres": len(inseres),
        "ignores": len(biens_data) - len(inseres),
        "total_reçus": len(biens_data),
        "ids": [b.id for b in inseres],
    }
