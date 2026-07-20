"""
Router /stats — Statistiques agrégées du marché immobilier marocain.
Toutes les requêtes sont calculées en une seule passe SQL async.
Un cache mémoire (TTL 10 min) évite de recalculer à chaque requête.
"""

import time
from typing import Any

from fastapi import APIRouter, Depends
from loguru import logger
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.bien import Bien

router = APIRouter(prefix="/stats", tags=["Statistiques"])

_KNOWN_CITIES = [
    "Casablanca", "Rabat", "Marrakech", "Fès", "Tanger", "Agadir", "Meknès",
    "Oujda", "Kénitra", "Tétouan", "Salé", "Témara", "Mohammedia", "El Jadida",
    "Safi", "Béni Mellal", "Nador", "Settat", "Khouribga", "Khénifra",
    "Laâyoune", "Dakhla", "Ouarzazate", "Errachidia", "Ifrane", "Al Hoceima",
    "Tiznit", "Essaouira", "Larache", "Berkane",
]


def _normalize_ville(raw: str) -> str:
    for city in _KNOWN_CITIES:
        if raw.lower().startswith(city.lower()):
            return city
    return raw.split()[0] if raw else raw


# ── Cache mémoire simple (TTL 10 minutes) ─────────────────────────────────────
_CACHE_TTL = 600.0  # secondes
_cache: dict[str, Any] = {"data": None, "ts": 0.0}

# ── Mapping ville → région administrative du Maroc (12 régions) ───────────────
_VILLE_VERS_REGION: dict[str, str] = {
    # Casablanca-Settat
    "casablanca": "Casablanca-Settat", "mohammedia": "Casablanca-Settat",
    "settat": "Casablanca-Settat", "berrechid": "Casablanca-Settat",
    "el jadida": "Casablanca-Settat", "nouaceur": "Casablanca-Settat",
    "benslimane": "Casablanca-Settat", "mediouna": "Casablanca-Settat",
    # Rabat-Salé-Kénitra
    "rabat": "Rabat-Salé-Kénitra", "salé": "Rabat-Salé-Kénitra",
    "sale": "Rabat-Salé-Kénitra", "temara": "Rabat-Salé-Kénitra",
    "témara": "Rabat-Salé-Kénitra", "kenitra": "Rabat-Salé-Kénitra",
    "kénitra": "Rabat-Salé-Kénitra", "khemisset": "Rabat-Salé-Kénitra",
    "sidi kacem": "Rabat-Salé-Kénitra", "skhirat": "Rabat-Salé-Kénitra",
    # Marrakech-Safi
    "marrakech": "Marrakech-Safi", "safi": "Marrakech-Safi",
    "essaouira": "Marrakech-Safi", "chichaoua": "Marrakech-Safi",
    "el kelaa": "Marrakech-Safi", "kelaat sraghna": "Marrakech-Safi",
    # Fès-Meknès
    "fès": "Fès-Meknès", "fes": "Fès-Meknès",
    "meknès": "Fès-Meknès", "meknes": "Fès-Meknès",
    "ifrane": "Fès-Meknès", "taza": "Fès-Meknès",
    "sefrou": "Fès-Meknès", "el hajeb": "Fès-Meknès",
    "moulay yacoub": "Fès-Meknès", "boulemane": "Fès-Meknès",
    # Tanger-Tétouan-Al Hoceïma
    "tanger": "Tanger-Tétouan-Al Hoceïma",
    "tétouan": "Tanger-Tétouan-Al Hoceïma", "tetouan": "Tanger-Tétouan-Al Hoceïma",
    "al hoceima": "Tanger-Tétouan-Al Hoceïma", "al hoceïma": "Tanger-Tétouan-Al Hoceïma",
    "larache": "Tanger-Tétouan-Al Hoceïma", "chefchaouen": "Tanger-Tétouan-Al Hoceïma",
    "fnideq": "Tanger-Tétouan-Al Hoceïma", "mdiq": "Tanger-Tétouan-Al Hoceïma",
    "m'diq": "Tanger-Tétouan-Al Hoceïma", "asilah": "Tanger-Tétouan-Al Hoceïma",
    "ouazzane": "Tanger-Tétouan-Al Hoceïma",
    # Souss-Massa
    "agadir": "Souss-Massa", "inezgane": "Souss-Massa",
    "tiznit": "Souss-Massa", "taroudant": "Souss-Massa",
    "taroudannt": "Souss-Massa", "ait melloul": "Souss-Massa",
    "chtouka ait baha": "Souss-Massa",
    # L'Oriental
    "oujda": "L'Oriental", "nador": "L'Oriental",
    "berkane": "L'Oriental", "taourirt": "L'Oriental",
    "guercif": "L'Oriental", "jerada": "L'Oriental", "driouch": "L'Oriental",
    # Béni Mellal-Khénifra
    "beni mellal": "Béni Mellal-Khénifra", "béni mellal": "Béni Mellal-Khénifra",
    "khouribga": "Béni Mellal-Khénifra", "azilal": "Béni Mellal-Khénifra",
    "fquih ben salah": "Béni Mellal-Khénifra",
    "khenifra": "Béni Mellal-Khénifra", "khénifra": "Béni Mellal-Khénifra",
    # Drâa-Tafilalet
    "errachidia": "Drâa-Tafilalet", "ouarzazate": "Drâa-Tafilalet",
    "zagora": "Drâa-Tafilalet", "tinghir": "Drâa-Tafilalet", "midelt": "Drâa-Tafilalet",
    # Guelmim-Oued Noun
    "guelmim": "Guelmim-Oued Noun", "tan-tan": "Guelmim-Oued Noun",
    "sidi ifni": "Guelmim-Oued Noun", "assa": "Guelmim-Oued Noun",
    # Laâyoune-Sakia El Hamra
    "laayoune": "Laâyoune-Sakia El Hamra",
    "laâyoune": "Laâyoune-Sakia El Hamra", "boujdour": "Laâyoune-Sakia El Hamra",
    # Dakhla-Oued Ed-Dahab
    "dakhla": "Dakhla-Oued Ed-Dahab",
}


def _ville_a_region(ville_raw: str) -> str | None:
    """Mappe une chaîne ville brute (ex: 'Casablanca, Maarif') vers sa région."""
    if not ville_raw:
        return None
    base = ville_raw.lower().split(",")[0].split(" - ")[0].strip()
    # Recherche exacte puis préfixe
    for city_key, region in _VILLE_VERS_REGION.items():
        if base == city_key or base.startswith(city_key):
            return region
    # Tentative avec le premier mot
    first = base.split()[0] if base.split() else base
    return _VILLE_VERS_REGION.get(first)


_cache_region: dict[str, Any] = {"data": None, "ts": 0.0}


@router.get(
    "/marche",
    summary="Statistiques globales du marché immobilier marocain",
    response_description=(
        "Agrégats marché : prix moyens, distribution types/prix/DPE, "
        "top villes, rentabilité par ville"
    ),
)
async def stats_marche(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    """
    Retourne en une seule réponse JSON toutes les statistiques agrégées du marché :

    - **prix_moyen_par_ville** — AVG(prix) groupé par ville, trié DESC
    - **prix_m2_moyen_par_ville** — AVG(prix_m2) groupé par ville
    - **distribution_types_bien** — COUNT par type_bien
    - **top_villes_nb_annonces** — top 10 villes par volume d'annonces
    - **repartition_dpe** — COUNT par classe DPE (NULL ignorés)
    - **stats_globales** — totaux et moyennes globaux
    - **distribution_prix** — tranches de prix (CASE WHEN SQL)
    - **top_villes_rentabilite** — top 5 villes par rendement net moyen (depuis analyses)

    Résultat mis en cache **10 minutes** pour éviter des agrégats coûteux répétés.
    """
    global _cache

    now = time.time()
    if _cache["data"] is not None and (now - _cache["ts"]) < _CACHE_TTL:
        age = int(now - _cache["ts"])
        logger.debug(f"[StatsMarche] cache valide (âge {age}s) — retour immédiat")
        return _cache["data"]

    logger.info("[StatsMarche] cache expiré — recalcul des statistiques marché...")
    t0 = time.time()

    # ── 1. Prix moyen par ville ────────────────────────────────────────────────
    stmt1 = (
        select(Bien.ville, func.avg(Bien.prix).label("avg_prix"))
        .where(Bien.prix.isnot(None))
        .group_by(Bien.ville)
        .order_by(func.avg(Bien.prix).desc())
    )
    rows1 = (await db.execute(stmt1)).all()
    prix_moyen_par_ville = {
        r.ville: round(float(r.avg_prix))
        for r in rows1
        if r.avg_prix is not None
    }

    # ── 2. Prix/m² moyen par ville ────────────────────────────────────────────
    stmt2 = (
        select(Bien.ville, func.avg(Bien.prix_m2).label("avg_m2"))
        .where(Bien.prix_m2.isnot(None))
        .group_by(Bien.ville)
        .order_by(func.avg(Bien.prix_m2).desc())
    )
    rows2 = (await db.execute(stmt2)).all()
    prix_m2_moyen_par_ville = {
        r.ville: round(float(r.avg_m2))
        for r in rows2
        if r.avg_m2 is not None
    }

    # ── 3. Distribution types de bien ─────────────────────────────────────────
    stmt3 = (
        select(Bien.type_bien, func.count(Bien.id).label("nb"))
        .where(Bien.type_bien.isnot(None))
        .group_by(Bien.type_bien)
        .order_by(func.count(Bien.id).desc())
    )
    rows3 = (await db.execute(stmt3)).all()
    distribution_types_bien = {r.type_bien: r.nb for r in rows3}

    # ── 4. Top 10 villes par nombre d'annonces ────────────────────────────────
    stmt4 = (
        select(Bien.ville, func.count(Bien.id).label("nb_annonces"))
        .where(Bien.ville.isnot(None))
        .group_by(Bien.ville)
        .order_by(func.count(Bien.id).desc())
        .limit(10)
    )
    rows4 = (await db.execute(stmt4)).all()
    top_villes_nb_annonces = [
        {"ville": _normalize_ville(r.ville), "nb_annonces": r.nb_annonces}
        for r in rows4
        if r.ville
    ]

    # ── 5. Répartition DPE (NULL ignorés) ─────────────────────────────────────
    stmt5 = (
        select(Bien.dpe, func.count(Bien.id).label("nb"))
        .where(Bien.dpe.isnot(None))
        .group_by(Bien.dpe)
        .order_by(Bien.dpe)
    )
    rows5 = (await db.execute(stmt5)).all()
    repartition_dpe = {r.dpe: r.nb for r in rows5}

    # ── 6. Stats globales ─────────────────────────────────────────────────────
    stmt6 = select(
        func.count(Bien.id).label("total_biens"),
        func.avg(Bien.prix).label("prix_moyen"),
        func.avg(Bien.surface).label("surface_moyenne"),
        func.avg(Bien.prix_m2).label("prix_m2_moyen"),
    )
    row6 = (await db.execute(stmt6)).fetchone()
    stats_globales = {
        "total_biens": row6.total_biens if row6 else 0,
        "prix_moyen_global": round(float(row6.prix_moyen)) if row6 and row6.prix_moyen else None,
        "surface_moyenne_global": round(float(row6.surface_moyenne), 1) if row6 and row6.surface_moyenne else None,
        "prix_m2_moyen_global": round(float(row6.prix_m2_moyen)) if row6 and row6.prix_m2_moyen else None,
    }

    # ── 7. Distribution prix par tranches (CASE WHEN SQL) ────────────────────
    try:
        stmt7 = text("""
            SELECT
                SUM(CASE WHEN prix < 500000                        THEN 1 ELSE 0 END) AS moins_500k,
                SUM(CASE WHEN prix >= 500000  AND prix < 1000000   THEN 1 ELSE 0 END) AS c500k_1M,
                SUM(CASE WHEN prix >= 1000000 AND prix < 2000000   THEN 1 ELSE 0 END) AS c1M_2M,
                SUM(CASE WHEN prix >= 2000000 AND prix < 5000000   THEN 1 ELSE 0 END) AS c2M_5M,
                SUM(CASE WHEN prix >= 5000000                      THEN 1 ELSE 0 END) AS plus_5M
            FROM biens
            WHERE prix IS NOT NULL
        """)
        row7 = (await db.execute(stmt7)).mappings().fetchone()
        distribution_prix = {
            "moins_500k": int(row7["moins_500k"] or 0) if row7 else 0,
            "500k_1M":    int(row7["c500k_1M"]   or 0) if row7 else 0,
            "1M_2M":      int(row7["c1M_2M"]     or 0) if row7 else 0,
            "2M_5M":      int(row7["c2M_5M"]     or 0) if row7 else 0,
            "plus_5M":    int(row7["plus_5M"]    or 0) if row7 else 0,
        }
    except Exception as e:
        logger.warning(f"[StatsMarche] distribution_prix indisponible : {e}")
        distribution_prix = {"moins_500k": 0, "500k_1M": 0, "1M_2M": 0, "2M_5M": 0, "plus_5M": 0}

    # ── 8. Top 5 villes par rentabilité nette moyenne (depuis analyses) ───────
    stmt8 = text("""
        SELECT
            TRIM(SPLIT_PART(b.ville, ',', 1)) AS ville_clean,
            ROUND(
                AVG((a.resultat_rentabilite->>'rendement_net_pct')::float)::numeric,
                2
            ) AS rendement_moyen,
            COUNT(*) AS nb_analyses
        FROM analyses a
        JOIN biens b ON a.bien_id = b.id
        WHERE
            a.resultat_rentabilite IS NOT NULL
            AND a.statut = 'terminé'
            AND a.resultat_rentabilite->>'rendement_net_pct' IS NOT NULL
        GROUP BY ville_clean
        ORDER BY rendement_moyen DESC
        LIMIT 5
    """)
    try:
        rows8 = (await db.execute(stmt8)).all()
        top_villes_rentabilite = [
            {
                "ville": r.ville_clean,
                "rendement_net_moyen_pct": float(r.rendement_moyen),
                "nb_analyses": int(r.nb_analyses),
            }
            for r in rows8
            if r.rendement_moyen is not None
        ]
    except Exception as e:
        logger.warning(f"[StatsMarche] top_villes_rentabilite indisponible : {e}")
        top_villes_rentabilite = []

    # ── Assemblage + cache ────────────────────────────────────────────────────
    resultat: dict[str, Any] = {
        "prix_moyen_par_ville":    prix_moyen_par_ville,
        "prix_m2_moyen_par_ville": prix_m2_moyen_par_ville,
        "distribution_types_bien": distribution_types_bien,
        "top_villes_nb_annonces":  top_villes_nb_annonces,
        "repartition_dpe":         repartition_dpe,
        "stats_globales":          stats_globales,
        "distribution_prix":       distribution_prix,
        "top_villes_rentabilite":  top_villes_rentabilite,
    }

    _cache["data"] = resultat
    _cache["ts"] = now

    elapsed = round(time.time() - t0, 2)
    logger.info(
        f"[StatsMarche] calcul terminé en {elapsed}s | "
        f"{stats_globales['total_biens']} biens | "
        f"prochain recalcul dans {_CACHE_TTL // 60:.0f} min"
    )
    return resultat


@router.get(
    "/prix-par-region",
    summary="Prix moyen au m² par région administrative marocaine",
    response_description="Dict { nom_région: prix_moyen_m2 } pour les 12 régions",
)
async def prix_par_region(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    """
    Calcule le prix moyen au m² agrégé par région du Maroc (post-réforme 2015).
    Chaque bien est mappé depuis son champ `ville` vers l'une des 12 régions
    via un dictionnaire de correspondance interne.

    Résultat mis en **cache 10 minutes** (même TTL que `/stats/marche`).
    Utilisé par la carte choroplèthe du frontend.
    """
    global _cache_region
    now = time.time()
    if _cache_region["data"] is not None and (now - _cache_region["ts"]) < _CACHE_TTL:
        return _cache_region["data"]

    logger.info("[StatsPrixRegion] calcul prix moyen/m² par région...")
    t0 = time.time()

    # AVG(prix_m2) + COUNT par valeur de ville brute
    stmt = (
        select(
            Bien.ville,
            func.avg(Bien.prix_m2).label("avg_m2"),
            func.count(Bien.id).label("nb"),
        )
        .where(Bien.prix_m2.isnot(None), Bien.prix_m2 > 0)
        .group_by(Bien.ville)
    )
    rows = (await db.execute(stmt)).all()

    # Agrégation pondérée par région (somme(avg_m2 × nb) / somme(nb))
    region_sum: dict[str, float] = {}
    region_count: dict[str, int] = {}
    for r in rows:
        if r.avg_m2 is None:
            continue
        region = _ville_a_region(r.ville or "")
        if not region:
            continue
        region_sum[region]  = region_sum.get(region, 0.0) + float(r.avg_m2) * int(r.nb)
        region_count[region] = region_count.get(region, 0) + int(r.nb)

    resultat: dict[str, Any] = {
        region: round(region_sum[region] / region_count[region])
        for region in region_sum
        if region_count.get(region, 0) > 0
    }

    _cache_region["data"] = resultat
    _cache_region["ts"]   = now
    elapsed = round(time.time() - t0, 2)
    logger.info(
        f"[StatsPrixRegion] terminé en {elapsed}s — {len(resultat)} région(s) couvertes"
    )
    return resultat
