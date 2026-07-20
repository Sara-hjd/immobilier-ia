from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.analyse import Analyse
from app.models.bien import Bien
from app.schemas.analyse import AnalyseCreate


# ── get_analyse ────────────────────────────────────────────────────────────────
async def get_analyse(
    db: AsyncSession,
    analyse_id: int,
    with_bien: bool = False,
) -> Analyse | None:
    """
    Retourne une analyse par son id.
    Si with_bien=True, charge aussi le bien associé en une seule requête SQL
    (évite le problème N+1).
    """
    if with_bien:
        query = (
            select(Analyse)
            .where(Analyse.id == analyse_id)
            .options(selectinload(Analyse.bien))
        )
        result = await db.execute(query)
        return result.scalar_one_or_none()

    return await db.get(Analyse, analyse_id)


# ── get_analyses_by_bien ───────────────────────────────────────────────────────
async def get_analyses_by_bien(
    db: AsyncSession,
    bien_id: int,
) -> list[Analyse]:
    """
    Retourne toutes les analyses d'un bien donné, triées de la plus récente.
    Jointure sur Bien pour vérifier que le bien existe + charger ses données.
    """
    query = (
        select(Analyse)
        .join(Bien, Analyse.bien_id == Bien.id)
        .where(Analyse.bien_id == bien_id)
        .options(selectinload(Analyse.bien))
        .order_by(Analyse.date_creation.desc())
    )

    result = await db.execute(query)
    return list(result.scalars().all())


# ── create_analyse ─────────────────────────────────────────────────────────────
async def create_analyse(
    db: AsyncSession,
    data: AnalyseCreate,
) -> Analyse | None:
    """
    Crée une nouvelle analyse pour un bien.
    Vérifie que le bien existe avant d'insérer (jointure implicite via ForeignKey).
    Retourne None si le bien n'existe pas.
    """
    # Vérifie que le bien existe avant de créer l'analyse
    bien = await db.get(Bien, data.bien_id)
    if not bien:
        return None

    analyse = Analyse(
        bien_id=data.bien_id,
        statut="en_attente",
    )
    db.add(analyse)
    await db.commit()
    await db.refresh(analyse)
    return analyse


# ── get_historique ─────────────────────────────────────────────────────────────
async def get_historique(
    db: AsyncSession,
    limit: int = 50,
    statut: str | None = None,
) -> list[dict]:
    """
    Retourne l'historique des analyses avec les infos du bien associé.
    Jointure explicite Analyse ↔ Bien pour récupérer titre, ville, prix en une requête.
    Filtre optionnel par statut (terminé, en_cours, erreur...).
    """
    query = (
        select(
            Analyse.id,
            Analyse.bien_id,
            Analyse.statut,
            Analyse.score_global,
            Analyse.recommandation,
            Analyse.date_creation,
            Analyse.date_maj,
            # Colonnes du bien jointes
            Bien.titre.label("bien_titre"),
            Bien.ville.label("bien_ville"),
            Bien.prix.label("bien_prix"),
            Bien.type_bien.label("bien_type"),
        )
        .join(Bien, Analyse.bien_id == Bien.id)
        .order_by(Analyse.date_creation.desc())
        .limit(limit)
    )

    if statut:
        query = query.where(Analyse.statut == statut)

    result = await db.execute(query)
    rows = result.mappings().all()

    # Convertit chaque Row en dict Python pur pour la sérialisation
    return [dict(row) for row in rows]
