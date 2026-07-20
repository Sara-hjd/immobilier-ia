#!/usr/bin/env python3
"""
Script CLI : scraping + nettoyage + import bulk des biens immobiliers.

Usage :
    python scripts/import_biens.py --ville Paris --pages 3
    python scripts/import_biens.py --ville Lyon --type appartement --pages 5
    python scripts/import_biens.py --dry-run --ville Marseille
"""

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path
from typing import Any

import httpx
from bs4 import BeautifulSoup
from fake_useragent import UserAgent
from loguru import logger

# Ajoute le dossier backend/ au path pour les imports app.*
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.crud.bien import create_biens_bulk
from app.database import AsyncSessionLocal
from app.models import Analyse, Bien  # noqa: F401 — résolution des relations SQLAlchemy
from app.schemas.bien import BienCreate
from app.scraping.nettoyeur import nettoyer_bien


# ── Configuration du logger ────────────────────────────────────────────────────
logger.remove()
logger.add(sys.stderr, level="INFO", format="<green>{time:HH:mm:ss}</green> | <level>{level}</level> | {message}")
logger.add("logs/import_{time:YYYY-MM-DD}.log", rotation="1 day", retention="7 days", level="DEBUG")


# ── Scraper Logic-Immo ─────────────────────────────────────────────────────────
class ScraperLogicImmo:
    """
    Scrape les annonces de logic-immo.com.
    Utilise httpx (async) + BeautifulSoup pour le parsing HTML.
    Rotation de User-Agent pour éviter les blocages.
    """

    BASE_URL = "https://www.logic-immo.com"
    SOURCE = "logic-immo"
    DELAI_ENTRE_PAGES = 1.5  # secondes entre chaque requête (respecte le site)

    def __init__(self) -> None:
        self.ua = UserAgent()

    def _headers(self) -> dict[str, str]:
        return {
            "User-Agent": self.ua.random,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "fr-FR,fr;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "keep-alive",
        }

    def _construire_url(self, ville: str, type_bien: str, page: int) -> str:
        """Construit l'URL de recherche paginée."""
        ville_slug = ville.lower().replace(" ", "-")
        type_slug = "appartement" if "appart" in type_bien.lower() else "maison"
        return (
            f"{self.BASE_URL}/vente/{type_slug}/{ville_slug}/"
            f"options/groupprptypesids=1,2/"
            f"page/{page}/"
        )

    async def scraper_page(
        self, client: httpx.AsyncClient, url: str
    ) -> list[dict[str, Any]]:
        """Scrape une page et retourne les annonces brutes."""
        try:
            response = await client.get(url, headers=self._headers(), timeout=15)
            response.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.warning(f"HTTP {e.response.status_code} sur {url}")
            return []
        except httpx.RequestError as e:
            logger.warning(f"Erreur connexion sur {url} : {e}")
            return []

        soup = BeautifulSoup(response.text, "lxml")
        annonces = []

        # Parsing des cartes d'annonces Logic-Immo
        for card in soup.select("article.offer-v2, div.announcement-container, [data-offerid]"):
            brut = self._parser_card(card, url)
            if brut:
                annonces.append(brut)

        logger.debug(f"Page {url} → {len(annonces)} annonces trouvées")
        return annonces

    def _parser_card(self, card: Any, page_url: str) -> dict[str, Any] | None:
        """Extrait les données d'une carte d'annonce."""
        try:
            def texte(selector: str) -> str:
                el = card.select_one(selector)
                return el.get_text(strip=True) if el else ""

            # Titre
            titre = (
                texte("h2.offer-name")
                or texte(".announcement-title")
                or texte("[class*='title']")
            )
            if not titre:
                return None

            # Prix
            prix_brut = (
                texte(".offer-price")
                or texte("[class*='price']")
                or texte(".price")
            )

            # Surface et pièces (ex: "65 m² • 3 pièces")
            details = texte(".offer-details-characteristics") or texte("[class*='detail']")
            surface_brut = None
            nb_pieces = None
            if details:
                m = re.search(r"(\d+[\.,]?\d*)\s*m²", details, re.IGNORECASE)
                if m:
                    surface_brut = m.group(1)
                m = re.search(r"(\d+)\s*pièce", details, re.IGNORECASE)
                if m:
                    nb_pieces = int(m.group(1))

            # Localisation
            localisation = texte(".offer-details-location") or texte("[class*='location']")
            ville = localisation.split("(")[0].strip() if localisation else None
            code_postal = None
            if localisation:
                m = re.search(r"\((\d{5})\)", localisation)
                if m:
                    code_postal = m.group(1)

            # URL de l'annonce
            lien = card.select_one("a[href*='/annonce/']")
            url_source = None
            if lien and lien.get("href"):
                href = lien["href"]
                url_source = href if href.startswith("http") else f"{self.BASE_URL}{href}"

            # DPE
            dpe = None
            dpe_el = card.select_one("[class*='dpe'], [class*='energy']")
            if dpe_el:
                dpe_text = dpe_el.get_text(strip=True).upper()
                if dpe_text in "ABCDEFG":
                    dpe = dpe_text[0]

            return {
                "titre": titre,
                "prix": prix_brut,
                "surface": surface_brut,
                "nb_pieces": nb_pieces,
                "ville": ville,
                "code_postal": code_postal,
                "url_source": url_source,
                "dpe": dpe,
                "type_bien": "appartement",
                "type_transaction": "vente",
                "source": self.SOURCE,
            }
        except Exception as e:
            logger.debug(f"Erreur parsing card : {e}")
            return None

    async def scraper(
        self, ville: str, type_bien: str = "appartement", nb_pages: int = 3
    ) -> list[dict[str, Any]]:
        """Scrape plusieurs pages et retourne toutes les annonces brutes."""
        toutes_annonces: list[dict[str, Any]] = []

        async with httpx.AsyncClient(follow_redirects=True) as client:
            for page in range(1, nb_pages + 1):
                url = self._construire_url(ville, type_bien, page)
                logger.info(f"Scraping page {page}/{nb_pages} : {url}")

                annonces = await self.scraper_page(client, url)
                toutes_annonces.extend(annonces)

                if page < nb_pages:
                    await asyncio.sleep(self.DELAI_ENTRE_PAGES)

        logger.info(f"Scraping terminé : {len(toutes_annonces)} annonces brutes")
        return toutes_annonces


# ── Pipeline principal ─────────────────────────────────────────────────────────
async def pipeline_import(
    ville: str,
    type_bien: str,
    nb_pages: int,
    dry_run: bool,
) -> dict[str, int]:
    """
    Pipeline complet : scrape → nettoie → filtre → insère.
    dry_run=True : affiche les résultats sans insérer en base.
    """
    stats = {"scrapes": 0, "valides": 0, "inseres": 0, "ignores": 0, "erreurs": 0}

    # ── 1. Scraping ────────────────────────────────────────────────────────────
    logger.info(f"═══ IMPORT BIENS — {ville} | {type_bien} | {nb_pages} pages ═══")
    scraper = ScraperLogicImmo()
    annonces_brutes = await scraper.scraper(ville, type_bien, nb_pages)
    stats["scrapes"] = len(annonces_brutes)

    if not annonces_brutes:
        logger.warning("Aucune annonce récupérée — vérifiez la ville et le site")
        return stats

    # ── 2. Nettoyage ───────────────────────────────────────────────────────────
    logger.info(f"Nettoyage de {len(annonces_brutes)} annonces...")
    biens_propres: list[BienCreate] = []

    for brut in annonces_brutes:
        propre = nettoyer_bien(brut)
        if propre is None:
            stats["erreurs"] += 1
            continue
        try:
            biens_propres.append(BienCreate(**propre))
            stats["valides"] += 1
        except Exception as e:
            logger.debug(f"Validation Pydantic échouée : {e}")
            stats["erreurs"] += 1

    logger.info(
        f"Nettoyage : {stats['valides']} valides / "
        f"{stats['erreurs']} invalides sur {stats['scrapes']} scrappés"
    )

    if not biens_propres:
        logger.error("Aucun bien valide après nettoyage")
        return stats

    # ── 3. Dry-run : affiche sans insérer ─────────────────────────────────────
    if dry_run:
        logger.info("=== DRY-RUN — Aperçu des 3 premiers biens ===")
        for b in biens_propres[:3]:
            logger.info(
                f"  • {b.titre[:60]} | {b.ville} | {b.prix}€ | {b.surface}m²"
            )
        logger.info(f"=== DRY-RUN terminé — {len(biens_propres)} biens prêts (non insérés) ===")
        return stats

    # ── 4. Insertion en base ───────────────────────────────────────────────────
    logger.info(f"Insertion de {len(biens_propres)} biens en base...")
    async with AsyncSessionLocal() as db:
        inseres = await create_biens_bulk(db, biens_propres)
        stats["inseres"] = len(inseres)
        stats["ignores"] = len(biens_propres) - len(inseres)

    logger.info(
        f"═══ TERMINÉ — "
        f"{stats['inseres']} insérés | "
        f"{stats['ignores']} doublons ignorés | "
        f"{stats['erreurs']} invalides ═══"
    )
    return stats


# ── CLI ────────────────────────────────────────────────────────────────────────
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="IMMO-AI — Import de biens immobiliers via scraping",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Exemples :
  python scripts/import_biens.py --ville Paris --pages 3
  python scripts/import_biens.py --ville Lyon --type maison --pages 5
  python scripts/import_biens.py --ville Marseille --dry-run
        """,
    )
    parser.add_argument("--ville", required=True, help="Ville à scraper (ex: Paris, Lyon)")
    parser.add_argument("--type", dest="type_bien", default="appartement",
                        choices=["appartement", "maison"], help="Type de bien")
    parser.add_argument("--pages", type=int, default=3, metavar="N",
                        help="Nombre de pages à scraper (défaut: 3)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Affiche les résultats sans insérer en base")
    return parser.parse_args()


if __name__ == "__main__":
    # Crée le dossier logs/ si absent
    Path("logs").mkdir(exist_ok=True)

    args = parse_args()
    stats = asyncio.run(
        pipeline_import(
            ville=args.ville,
            type_bien=args.type_bien,
            nb_pages=args.pages,
            dry_run=args.dry_run,
        )
    )

    print("\n📊 Rapport final :")
    print(f"   Scrapés    : {stats['scrapes']}")
    print(f"   Valides    : {stats['valides']}")
    print(f"   Insérés    : {stats['inseres']}")
    print(f"   Ignorés    : {stats['ignores']} (doublons)")
    print(f"   Invalides  : {stats['erreurs']}")
