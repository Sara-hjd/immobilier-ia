from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.bien import Bien
from app.schemas.bien import BienCreate, BienFilter

# Villes prioritaires affichées en premier dans la liste par défaut
_GRANDES_VILLES = [
    "Casablanca", "Rabat", "Marrakech", "Tanger", "Agadir",
    "Fès", "Meknès", "Oujda", "Kénitra", "Salé",
    "Témara", "Mohammedia", "El Jadida", "Safi", "Tétouan",
]


def _ville_priority_expr():
    """Expression CASE SQL : grandes villes = 0, autres = 1."""
    condition = or_(*[Bien.ville.ilike(f"%{v}%") for v in _GRANDES_VILLES])
    return case((condition, 0), else_=1)


# ── get_bonnes_affaires ────────────────────────────────────────────────────────
async def get_bonnes_affaires(
    db: AsyncSession,
    seuil_pct: float = 15.0,
    limit: int = 20,
) -> list[tuple[Bien, float]]:
    """
    Détecte les biens sous-évalués par rapport à la moyenne de leur groupe.

    Algorithme :
      1. CTE : calcul de AVG(prix_m2) et COUNT(*) par (ville, type_bien)
      2. Jointure biens × CTE sur (ville, type_bien)
      3. Filtre : prix_m2_bien < avg_m2_groupe × (1 - seuil_pct/100)
                  ET nb_comparables >= 3  (évite les faux positifs)
      4. Calcul de ecart_marche_pct = (prix_m2 - avg_m2) / avg_m2 × 100
      5. Tri par ecart_marche_pct ASC (plus sous-évalué en premier)

    Args:
        db: session async SQLAlchemy
        seuil_pct: écart minimum en % en-dessous de la moyenne (défaut 15%)
        limit: nombre maximum de résultats

    Returns:
        Liste de tuples (Bien, ecart_marche_pct: float)
    """
    # ── CTE : statistiques par groupe (ville, type_bien) ──────────────────────
    stats_cte = (
        select(
            Bien.ville.label("ville"),
            Bien.type_bien.label("type_bien"),
            func.avg(Bien.prix_m2).label("avg_m2"),
            func.count(Bien.id).label("nb_comparables"),
        )
        .where(
            Bien.prix_m2.isnot(None),
            Bien.ville.isnot(None),
            Bien.type_bien.isnot(None),
        )
        .group_by(Bien.ville, Bien.type_bien)
        .cte("stats_groupe")
    )

    facteur = 1.0 - seuil_pct / 100.0

    # Ecart calculé une seule fois pour ORDER BY et SELECT
    ecart_expr = (
        (Bien.prix_m2 - stats_cte.c.avg_m2) / stats_cte.c.avg_m2 * 100
    ).label("ecart_marche_pct")

    # ── Requête principale ────────────────────────────────────────────────────
    stmt = (
        select(Bien, ecart_expr)
        .join(
            stats_cte,
            (Bien.ville == stats_cte.c.ville)
            & (Bien.type_bien == stats_cte.c.type_bien),
        )
        .where(
            Bien.prix_m2.isnot(None),
            Bien.prix_m2 < stats_cte.c.avg_m2 * facteur,
            stats_cte.c.nb_comparables >= 3,
        )
        .order_by(ecart_expr.asc())
        .limit(limit)
    )

    rows = (await db.execute(stmt)).all()
    return [(row[0], float(row[1])) for row in rows]


# ── get_bien ───────────────────────────────────────────────────────────────────
async def get_bien(db: AsyncSession, bien_id: int) -> Bien | None:
    """Retourne un bien par son id, ou None s'il n'existe pas."""
    result = await db.get(Bien, bien_id)
    return result


# ── get_biens ──────────────────────────────────────────────────────────────────
async def get_biens(
    db: AsyncSession,
    filters: BienFilter,
) -> list[Bien]:
    """
    Retourne une liste paginée de biens en appliquant les filtres dynamiquement.
    Seuls les filtres fournis (non None) sont ajoutés à la requête.
    """
    query = select(Bien)

    # Filtres optionnels — ajoutés uniquement si la valeur est fournie
    if filters.ville:
        query = query.where(Bien.ville.ilike(f"%{filters.ville}%"))

    if filters.type_bien:
        query = query.where(Bien.type_bien == filters.type_bien)

    if filters.type_transaction:
        query = query.where(Bien.type_transaction == filters.type_transaction)

    if filters.prix_min is not None:
        query = query.where(Bien.prix >= filters.prix_min)

    if filters.prix_max is not None:
        query = query.where(Bien.prix <= filters.prix_max)

    if filters.surface_min is not None:
        query = query.where(Bien.surface >= filters.surface_min)

    if filters.surface_max is not None:
        query = query.where(Bien.surface <= filters.surface_max)

    if filters.nb_pieces_min is not None:
        query = query.where(Bien.nb_pieces >= filters.nb_pieces_min)

    if filters.nb_pieces_max is not None:
        query = query.where(Bien.nb_pieces <= filters.nb_pieces_max)

    if filters.dpe:
        query = query.where(Bien.dpe == filters.dpe)

    # Pagination
    offset = (filters.page - 1) * filters.limit
    priority = _ville_priority_expr()
    query = query.order_by(
        priority.asc(),
        Bien.date_import.desc(),
    ).offset(offset).limit(filters.limit)

    result = await db.execute(query)
    return list(result.scalars().all())


# ── create_bien ────────────────────────────────────────────────────────────────
async def create_bien(db: AsyncSession, data: BienCreate) -> Bien:
    """
    Insère un seul bien en base.
    Calcule automatiquement prix_m2 si prix et surface sont fournis.
    """
    bien_data = data.model_dump()

    # Calcul automatique du prix au m²
    if bien_data.get("prix") and bien_data.get("surface"):
        bien_data["prix_m2"] = round(bien_data["prix"] / bien_data["surface"], 2)

    bien = Bien(**bien_data)
    db.add(bien)
    await db.commit()
    await db.refresh(bien)
    return bien


# ── create_biens_bulk ──────────────────────────────────────────────────────────
async def create_biens_bulk(
    db: AsyncSession,
    biens_data: list[BienCreate],
) -> list[Bien]:
    """
    Insère une liste de biens en une seule transaction.
    Ignore les doublons (url_source déjà présente) pour les imports de scraping.
    Retourne uniquement les biens effectivement insérés.
    """
    # Récupère toutes les url_source existantes en une seule requête
    existing_urls_result = await db.execute(
        select(Bien.url_source).where(Bien.url_source.isnot(None))
    )
    existing_urls: set[str] = set(existing_urls_result.scalars().all())

    biens_to_insert: list[Bien] = []

    for data in biens_data:
        # Ignore si l'url existe déjà
        if data.url_source and data.url_source in existing_urls:
            continue

        bien_data = data.model_dump()

        # Calcul automatique du prix au m²
        if bien_data.get("prix") and bien_data.get("surface"):
            bien_data["prix_m2"] = round(bien_data["prix"] / bien_data["surface"], 2)

        biens_to_insert.append(Bien(**bien_data))

    if not biens_to_insert:
        return []

    db.add_all(biens_to_insert)
    await db.commit()

    # Refresh pour récupérer les ids générés par PostgreSQL
    for bien in biens_to_insert:
        await db.refresh(bien)

    return biens_to_insert


# ── search_biens ───────────────────────────────────────────────────────────────
async def search_biens(
    db: AsyncSession,
    query_str: str,
    limit: int = 20,
) -> list[Bien]:
    """
    Recherche textuelle sur titre, description et ville.
    Utilise ILIKE pour une recherche insensible à la casse.
    """
    pattern = f"%{query_str}%"

    query = (
        select(Bien)
        .where(
            or_(
                Bien.titre.ilike(pattern),
                Bien.description.ilike(pattern),
                Bien.ville.ilike(pattern),
                Bien.adresse.ilike(pattern),
            )
        )
        .order_by(Bien.date_import.desc())
        .limit(limit)
    )

    result = await db.execute(query)
    return list(result.scalars().all())


# ── count_biens ────────────────────────────────────────────────────────────────
async def count_biens(db: AsyncSession, filters: BienFilter) -> int:
    """
    Compte le nombre total de biens correspondant aux filtres.
    Utilisé pour calculer le nombre de pages côté frontend.
    Réutilise exactement les mêmes conditions que get_biens.
    """
    query = select(func.count()).select_from(Bien)

    if filters.ville:
        query = query.where(Bien.ville.ilike(f"%{filters.ville}%"))

    if filters.type_bien:
        query = query.where(Bien.type_bien == filters.type_bien)

    if filters.type_transaction:
        query = query.where(Bien.type_transaction == filters.type_transaction)

    if filters.prix_min is not None:
        query = query.where(Bien.prix >= filters.prix_min)

    if filters.prix_max is not None:
        query = query.where(Bien.prix <= filters.prix_max)

    if filters.surface_min is not None:
        query = query.where(Bien.surface >= filters.surface_min)

    if filters.surface_max is not None:
        query = query.where(Bien.surface <= filters.surface_max)

    if filters.nb_pieces_min is not None:
        query = query.where(Bien.nb_pieces >= filters.nb_pieces_min)

    if filters.nb_pieces_max is not None:
        query = query.where(Bien.nb_pieces <= filters.nb_pieces_max)

    if filters.dpe:
        query = query.where(Bien.dpe == filters.dpe)

    result = await db.execute(query)
    return result.scalar_one()
