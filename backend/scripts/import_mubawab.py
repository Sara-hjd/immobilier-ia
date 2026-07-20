#!/usr/bin/env python3
"""
Script CLI : scraping complet de mubawab.ma + import en base.
Cible toutes les villes marocaines, tous types de biens, vente + location.

Usage :
    # Toutes les villes, 5 pages max par combinaison
    python scripts/import_mubawab.py

    # Villes spécifiques
    python scripts/import_mubawab.py --villes casablanca,rabat,marrakech

    # Type de bien spécifique
    python scripts/import_mubawab.py --types appartement,villa --pages 10

    # Seulement les ventes, sans pages de détail (plus rapide)
    python scripts/import_mubawab.py --transactions vente --sans-details

    # Test sans insertion
    python scripts/import_mubawab.py --villes casablanca --pages 2 --dry-run
"""

import argparse
import asyncio
import sys
from pathlib import Path

from loguru import logger

# Ajoute backend/ au path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.crud.bien import create_biens_bulk
from app.database import AsyncSessionLocal
from app.models import Analyse, Bien  # noqa: F401
from app.schemas.bien import BienCreate
from app.scraping.nettoyeur import nettoyer_bien
from app.scraping.scraper_mubawab import (
    VILLES_MAROC,
    ScraperMubawab,
)


# ── Logger ─────────────────────────────────────────────────────────────────────
logger.remove()
logger.add(
    sys.stderr,
    level="INFO",
    format="<green>{time:HH:mm:ss}</green> | <level>{level: <8}</level> | {message}",
)
Path("logs").mkdir(exist_ok=True)
logger.add(
    "logs/mubawab_{time:YYYY-MM-DD}.log",
    rotation="1 day",
    retention="14 days",
    level="DEBUG",
)


# ── Pipeline ───────────────────────────────────────────────────────────────────
async def pipeline(
    villes_slugs: list[str] | None,
    transactions: list[str],
    nb_pages_max: int,
    avec_details: bool,
    dry_run: bool,
) -> dict[str, int]:

    stats = {
        "scrapes": 0, "valides": 0,
        "inseres": 0, "ignores": 0, "erreurs": 0,
    }

    # Filtre les villes demandées
    villes = (
        [v for v in VILLES_MAROC if v["slug"] in villes_slugs]
        if villes_slugs else VILLES_MAROC
    )

    if not villes:
        logger.error(f"Aucune ville reconnue parmi : {villes_slugs}")
        logger.info(f"Villes disponibles : {[v['slug'] for v in VILLES_MAROC]}")
        return stats

    logger.info("═" * 60)
    logger.info(f"  MUBAWAB.MA — Import immobilier marocain")
    logger.info(f"  Villes    : {len(villes)} ({', '.join(v['nom'] for v in villes[:5])}...)")
    logger.info(f"  Types     : auto-détectés depuis les titres")
    logger.info(f"  Transactions : {', '.join(transactions)}")
    logger.info(f"  Pages max : {nb_pages_max} | Détails : {avec_details}")
    logger.info(f"  Mode      : {'DRY-RUN' if dry_run else 'INSERTION RÉELLE'}")
    logger.info("═" * 60)

    # ── 1. Scraping ────────────────────────────────────────────────────────────
    scraper = ScraperMubawab(avec_details=avec_details)
    biens_bruts = await scraper.scraper_tout(
        villes=villes,
        transactions=transactions,
        nb_pages_max=nb_pages_max,
    )
    stats["scrapes"] = len(biens_bruts)
    logger.info(f"\nScraping terminé : {stats['scrapes']} annonces brutes récupérées")

    if not biens_bruts:
        logger.warning("Aucune annonce récupérée")
        return stats

    # ── 2. Nettoyage + validation Pydantic ─────────────────────────────────────
    logger.info("Nettoyage et validation des données...")
    biens_valides: list[BienCreate] = []

    for brut in biens_bruts:
        brut_dict = scraper.bien_brut_to_dict(brut)
        propre = nettoyer_bien(brut_dict)
        if propre is None:
            stats["erreurs"] += 1
            continue
        try:
            biens_valides.append(BienCreate(**propre))
            stats["valides"] += 1
        except Exception as e:
            logger.debug(f"Validation échouée : {e}")
            stats["erreurs"] += 1

    taux_validite = (stats["valides"] / stats["scrapes"] * 100) if stats["scrapes"] else 0
    logger.info(
        f"Nettoyage : {stats['valides']} valides / "
        f"{stats['erreurs']} invalides "
        f"({taux_validite:.1f}% de taux de validité)"
    )

    if not biens_valides:
        logger.error("Aucun bien valide après nettoyage")
        return stats

    # ── 3. Dry-run ─────────────────────────────────────────────────────────────
    if dry_run:
        logger.info(f"\n{'=' * 50}")
        logger.info("DRY-RUN — Aperçu des 5 premiers biens valides :")
        for b in biens_valides[:5]:
            logger.info(
                f"  • [{b.type_bien.upper()}] {b.titre[:55]}\n"
                f"    {b.ville} | {b.prix} DH | {b.surface}m²"
            )

        # Répartition par ville
        from collections import Counter
        villes_count = Counter(b.ville for b in biens_valides)
        logger.info(f"\nRépartition par ville (top 10) :")
        for ville, count in villes_count.most_common(10):
            logger.info(f"  {ville}: {count} biens")

        types_count = Counter(b.type_bien for b in biens_valides)
        logger.info(f"\nRépartition par type :")
        for t, count in types_count.most_common():
            logger.info(f"  {t}: {count} biens")

        logger.info(f"\n{'=' * 50}")
        logger.info(f"DRY-RUN terminé — {len(biens_valides)} biens prêts (non insérés)")
        return stats

    # ── 4. Insertion par lots de 500 ──────────────────────────────────────────
    BATCH_SIZE = 500
    total_inseres = 0
    total_ignores = 0

    async with AsyncSessionLocal() as db:
        for i in range(0, len(biens_valides), BATCH_SIZE):
            batch = biens_valides[i: i + BATCH_SIZE]
            inseres = await create_biens_bulk(db, batch)
            total_inseres += len(inseres)
            total_ignores += len(batch) - len(inseres)
            logger.info(
                f"Lot {i // BATCH_SIZE + 1} : "
                f"{len(inseres)}/{len(batch)} insérés"
            )

    stats["inseres"] = total_inseres
    stats["ignores"] = total_ignores

    return stats


# ── CLI ────────────────────────────────────────────────────────────────────────
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="IMMO-AI — Import mubawab.ma (immobilier marocain)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Exemples :
  python scripts/import_mubawab.py
  python scripts/import_mubawab.py --villes casablanca,rabat --pages 5
  python scripts/import_mubawab.py --types appartement,villa --transactions vente
  python scripts/import_mubawab.py --dry-run --villes marrakech,agadir
  python scripts/import_mubawab.py --sans-details --pages 20
        """,
    )
    parser.add_argument(
        "--villes",
        type=lambda s: [v.strip() for v in s.split(",")],
        default=None,
        metavar="SLUG1,SLUG2",
        help="Slugs des villes (ex: casablanca,rabat). Défaut: toutes",
    )
    parser.add_argument(
        "--types",
        dest="types_biens",
        type=lambda s: [t.strip() for t in s.split(",")],
        default=None,
        metavar="TYPE1,TYPE2",
        help="Types de biens (ex: appartement,villa,terrain). Défaut: tous",
    )
    parser.add_argument(
        "--transactions",
        type=lambda s: [t.strip() for t in s.split(",")],
        default=["vente", "location"],
        metavar="vente,location",
        help="Types de transaction. Défaut: vente,location",
    )
    parser.add_argument(
        "--pages",
        type=int,
        default=5,
        metavar="N",
        help="Nombre de pages max par combinaison ville+type (défaut: 5)",
    )
    parser.add_argument(
        "--sans-details",
        action="store_true",
        help="Ne pas charger les pages de détail (plus rapide, moins de données)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Scrape et nettoie mais n'insère pas en base",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()

    stats = asyncio.run(
        pipeline(
            villes_slugs=args.villes,
            transactions=args.transactions,
            nb_pages_max=args.pages,
            avec_details=not args.sans_details,
            dry_run=args.dry_run,
        )
    )

    print("\n" + "═" * 45)
    print("  📊 RAPPORT FINAL — MUBAWAB.MA")
    print("═" * 45)
    print(f"  Annonces scrapées  : {stats['scrapes']:>8,}")
    print(f"  Biens valides      : {stats['valides']:>8,}")
    print(f"  Insérés en base    : {stats['inseres']:>8,}")
    print(f"  Doublons ignorés   : {stats['ignores']:>8,}")
    print(f"  Données invalides  : {stats['erreurs']:>8,}")
    print("═" * 45)
