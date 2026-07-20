"""
Scraper complet pour mubawab.ma — 1er site immobilier du Maroc.
Couvre toutes les villes marocaines, tous types de biens, vente + location.
Stratégie : listing pages → extraction → detail pages pour max de données.
"""

import asyncio
import re
from dataclasses import dataclass, field
from typing import Any

import httpx
from bs4 import BeautifulSoup, Tag
from fake_useragent import UserAgent
from loguru import logger


# ── Toutes les villes marocaines couvertes par mubawab ────────────────────────
VILLES_MAROC: list[dict[str, str]] = [
    {"nom": "Casablanca",    "slug": "casablanca"},
    {"nom": "Rabat",         "slug": "rabat"},
    {"nom": "Marrakech",     "slug": "marrakech"},
    {"nom": "Fès",           "slug": "fes"},
    {"nom": "Tanger",        "slug": "tanger"},
    {"nom": "Agadir",        "slug": "agadir"},
    {"nom": "Meknès",        "slug": "meknes"},
    {"nom": "Oujda",         "slug": "oujda"},
    {"nom": "Kénitra",       "slug": "kenitra"},
    {"nom": "Tétouan",       "slug": "tetouan"},
    {"nom": "Salé",          "slug": "sale"},
    {"nom": "Témara",        "slug": "temara"},
    {"nom": "Mohammedia",    "slug": "mohammedia"},
    {"nom": "El Jadida",     "slug": "el-jadida"},
    {"nom": "Safi",          "slug": "safi"},
    {"nom": "Béni Mellal",   "slug": "beni-mellal"},
    {"nom": "Nador",         "slug": "nador"},
    {"nom": "Settat",        "slug": "settat"},
    {"nom": "Khouribga",     "slug": "khouribga"},
    {"nom": "Khénifra",      "slug": "khenifra"},
    {"nom": "Laâyoune",      "slug": "laayoune"},
    {"nom": "Dakhla",        "slug": "dakhla"},
    {"nom": "Ouarzazate",    "slug": "ouarzazate"},
    {"nom": "Errachidia",    "slug": "errachidia"},
    {"nom": "Ifrane",        "slug": "ifrane"},
    {"nom": "Al Hoceima",    "slug": "al-hoceima"},
    {"nom": "Tiznit",        "slug": "tiznit"},
    {"nom": "Essaouira",     "slug": "essaouira"},
    {"nom": "Larache",       "slug": "larache"},
    {"nom": "Berkane",       "slug": "berkane"},
]

# ── Types de biens + slugs mubawab ────────────────────────────────────────────
TYPES_BIENS: list[dict[str, str]] = [
    {"nom": "appartement",      "slug_vente": "appartements-a-vendre",    "slug_location": "appartements-a-louer"},
    {"nom": "villa",            "slug_vente": "villas-a-vendre",          "slug_location": "villas-a-louer"},
    {"nom": "maison",           "slug_vente": "maisons-a-vendre",         "slug_location": "maisons-a-louer"},
    {"nom": "terrain",          "slug_vente": "terrains-a-vendre",        "slug_location": None},
    {"nom": "bureau",           "slug_vente": "bureaux-a-vendre",         "slug_location": "bureaux-a-louer"},
    {"nom": "local commercial", "slug_vente": "locaux-commerciaux-a-vendre", "slug_location": "locaux-commerciaux-a-louer"},
    {"nom": "riad",             "slug_vente": "riads-a-vendre",           "slug_location": "riads-a-louer"},
]

BASE_URL = "https://www.mubawab.ma"
SEMAPHORE_LIMIT = 4      # requêtes simultanées max
DELAI_ENTRE_PAGES = 1.5  # secondes entre pages
DELAI_ENTRE_VILLES = 2.5 # secondes entre villes

# ── URLs mubawab.ma ────────────────────────────────────────────────────────────
# La page générale couvre tous types : /fr/ct/{city}/immobilier-a-vendre
# Pagination : /fr/ct/{city}/immobilier-a-vendre:p:2
# Types spécifiques : /fr/sc/{city}/{type}-a-vendre  (sc = sous-catégorie)
TYPE_SLUG_MAP: dict[str, dict[str, str]] = {
    "appartement":     {"vente": "immobilier-a-vendre",  "location": "immobilier-a-louer"},
    "villa":           {"vente": "immobilier-a-vendre",  "location": "immobilier-a-louer"},
    "terrain":         {"vente": "immobilier-a-vendre",  "location": None},
    "bureau":          {"vente": "immobilier-a-vendre",  "location": "immobilier-a-louer"},
    "local commercial":{"vente": "immobilier-a-vendre",  "location": "immobilier-a-louer"},
    "riad":            {"vente": "immobilier-a-vendre",  "location": "immobilier-a-louer"},
}


@dataclass
class BienBrut:
    """Structure brute extraite de mubawab avant nettoyage."""
    titre: str = ""
    description: str = ""
    prix: str = ""
    surface: str = ""
    nb_pieces: str = ""
    nb_chambres: str = ""
    nb_sdb: str = ""
    etage: str = ""
    ville: str = ""
    quartier: str = ""
    type_bien: str = "appartement"
    transaction: str = "vente"
    url_source: str = ""
    parking: bool = False
    ascenseur: bool = False
    terrasse: bool = False
    balcon: bool = False
    jardin: bool = False
    piscine: bool = False
    meuble: bool = False
    securite: bool = False
    annee_construction: str = ""
    etat: str = ""
    source: str = "mubawab"
    photos: list = field(default_factory=list)
    extras: dict = field(default_factory=dict)


class ScraperMubawab:
    """
    Scraper async complet pour mubawab.ma.
    - Listing pages pour découvrir les annonces
    - Detail pages pour extraction maximale de données
    - Semaphore pour contrôler la concurrence
    - Rotation User-Agent à chaque requête
    """

    def __init__(self, avec_details: bool = True) -> None:
        self.ua = UserAgent()
        self.avec_details = avec_details  # False = listing seulement, plus rapide
        self._semaphore = asyncio.Semaphore(SEMAPHORE_LIMIT)

    def _headers(self, referer: str | None = None) -> dict[str, str]:
        h = {
            "User-Agent": self.ua.random,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "Accept-Language": "fr-FR,fr;q=0.9,ar;q=0.8",
            "Accept-Encoding": "gzip, deflate, br",
            "DNT": "1",
            "Connection": "keep-alive",
            "Upgrade-Insecure-Requests": "1",
            "Referer": referer or BASE_URL,
            "Cache-Control": "no-cache",
        }
        return h

    async def _initialiser_session(self, client: httpx.AsyncClient) -> None:
        """Visite la page d'accueil pour obtenir les cookies de session."""
        try:
            await client.get(
                BASE_URL,
                headers=self._headers(),
                timeout=15,
            )
            await asyncio.sleep(1.0)
            logger.debug("Session initialisée (cookies obtenus)")
        except Exception as e:
            logger.debug(f"Init session échouée (non bloquant) : {e}")

    def _url_listing(self, ville_slug: str, transaction: str, page: int) -> str:
        slug = "immobilier-a-vendre" if transaction == "vente" else "immobilier-a-louer"
        if page == 1:
            return f"{BASE_URL}/fr/ct/{ville_slug}/{slug}"
        return f"{BASE_URL}/fr/ct/{ville_slug}/{slug}:p:{page}"

    # ── Requête HTTP avec retry ────────────────────────────────────────────────
    async def _get(self, client: httpx.AsyncClient, url: str, referer: str | None = None) -> str | None:
        async with self._semaphore:
            for tentative in range(1, 3):
                try:
                    r = await client.get(url, headers=self._headers(referer=referer or BASE_URL), timeout=20)
                    if r.status_code == 200:
                        return r.text
                    if r.status_code in (403, 429):
                        logger.warning(f"Bloqué ({r.status_code}) sur {url} — attente 10s")
                        await asyncio.sleep(10)
                    elif r.status_code == 404:
                        return None
                    else:
                        logger.debug(f"HTTP {r.status_code} sur {url}")
                except (httpx.TimeoutException, httpx.ConnectError) as e:
                    logger.warning(f"Timeout tentative {tentative}/2 : {url} — {e}")
                    await asyncio.sleep(3 * tentative)
            return None

    # ── Extraction depuis la page de listing ──────────────────────────────────
    def _parser_listing(
        self, html: str, ville: str, transaction: str
    ) -> list[BienBrut]:
        # mubawab.ma est du XHTML — html.parser est requis
        soup = BeautifulSoup(html, "html.parser")
        biens: list[BienBrut] = []

        for card in soup.select("div.listingBox"):
            bien = self._extraire_card(card, ville, transaction)
            if bien:
                biens.append(bien)

        return biens

    def _extraire_card(
        self, card: Tag, ville: str, transaction: str
    ) -> BienBrut | None:
        """
        Extrait les données d'une card mubawab.ma.
        Structure réelle confirmée par inspection HTML :
          - URL     : attribut 'linkref' du div.listingBox
          - Prix    : span.priceTag
          - Titre   : h2.listingTit
          - Quartier: span.listingH3
          - Surface : span sans classe contenant 'm²'
          - Pièces  : span sans classe contenant 'Pièces'
          - Chambres: span sans classe contenant 'Chambres'
          - SDB     : span sans classe contenant 'Salles de bains'
          - Équip.  : span.fSize12.centered (un par équipement)
        """
        try:
            b = BienBrut(ville=ville, transaction=transaction)

            # URL depuis l'attribut linkref (pas un <a> standard)
            b.url_source = card.get("linkref", "") or ""

            # Titre
            titre_el = card.select_one("h2.listingTit")
            if not titre_el:
                return None
            b.titre = titre_el.get_text(strip=True)

            # Prix en DH
            prix_el = card.select_one("span.priceTag")
            if prix_el:
                b.prix = prix_el.get_text(strip=True)

            # Quartier + Ville précise
            loc_el = card.select_one("span.listingH3")
            if loc_el:
                b.quartier = loc_el.get_text(separator=" ", strip=True).strip(" ,")

            # Description dans la card (souvent absente sur mubawab listing)
            desc_el = card.select_one("p.adDescription, p.listingDescription")
            if desc_el:
                b.description = desc_el.get_text(strip=True)

            # Spans de caractéristiques (surface, pièces, chambres, SDB)
            for span in card.select("span"):
                t = span.get_text(strip=True)
                if not t:
                    continue
                classes = " ".join(span.get("class", []))

                if "fSize12" in classes and "centered" in classes:
                    # Équipements : Terrasse, Garage, Ascenseur, etc.
                    self._detecter_equipements(t.lower(), b)
                elif "m²" in t:
                    m = re.search(r"(\d[\d\s.,]*)\s*m²", t)
                    if m and not b.surface:
                        b.surface = m.group(1).replace(" ", "").replace("\n", "")
                elif "Pièce" in t or "piece" in t.lower():
                    m = re.search(r"(\d+)", t)
                    if m and not b.nb_pieces:
                        b.nb_pieces = m.group(1)
                elif "Chambre" in t:
                    m = re.search(r"(\d+)", t)
                    if m and not b.nb_chambres:
                        b.nb_chambres = m.group(1)
                elif "Salle" in t or "SDB" in t:
                    m = re.search(r"(\d+)", t)
                    if m and not b.nb_sdb:
                        b.nb_sdb = m.group(1)

            # Photos depuis le slider de la card
            for img in card.select("img[data-lazy]"):
                src = img.get("data-lazy", "")
                if src and src.startswith("http") and src not in b.photos:
                    b.photos.append(src)

            # Type de bien depuis le titre
            b.type_bien = self._detecter_type_bien(b.titre)

            return b if b.titre and b.url_source else None

        except Exception as e:
            logger.debug(f"Erreur parsing card : {e}")
            return None

    def _detecter_type_bien(self, titre: str) -> str:
        """Infère le type de bien depuis le titre de l'annonce."""
        t = titre.lower()
        if "riad" in t:
            return "riad"
        if "villa" in t:
            return "villa"
        if "terrain" in t or "lot " in t or "parcelle" in t:
            return "terrain"
        if "bureau" in t or "plateaux" in t:
            return "bureau"
        if "local" in t or "commerce" in t or "commercial" in t:
            return "local commercial"
        if "studio" in t:
            return "studio"
        if "duplex" in t:
            return "duplex"
        if "appartement" in t or "appart" in t:
            return "appartement"
        return "appartement"

    # ── Extraction depuis la page de détail ───────────────────────────────────
    def _parser_detail(self, html: str, bien: BienBrut) -> BienBrut:
        """Enrichit un BienBrut avec les données de la page de détail."""
        soup = BeautifulSoup(html, "html.parser")

        # Prix complet
        if not bien.prix:
            prix_el = soup.select_one("h3.orangeTit, [class*='price'], .adPrice")
            if prix_el:
                bien.prix = prix_el.get_text(strip=True)

        # Description complète
        desc_el = (
            soup.select_one("p.adMainFeaturesDes")
            or soup.select_one("[class*='description']")
            or soup.select_one("#description")
        )
        if desc_el:
            bien.description = desc_el.get_text(separator=" ", strip=True)[:2000]

        # Caractéristiques générales (tableau/liste)
        features_sections = soup.select(
            "ul.adFeatures li, "
            "[class*='feature'] li, "
            "table.featuresTable tr, "
            "[class*='characteristic']"
        )

        for item in features_sections:
            texte = item.get_text(separator=" ", strip=True).lower()
            self._extraire_feature(texte, bien)

        # Tags équipements mubawab : span.fSize12.centered
        for tag in soup.select("span.fSize12"):
            self._detecter_equipements(tag.get_text(strip=True).lower(), bien)

        # Photos depuis la page de détail (galerie complète)
        for img in soup.select("img[data-lazy], img[data-src], .adSlider img, .photoMask img"):
            src = img.get("data-lazy") or img.get("data-src") or ""
            if src and src.startswith("http") and src not in bien.photos:
                bien.photos.append(src)

        # Quartier/localisation précise
        if not bien.quartier:
            loc_el = (
                soup.select_one("[class*='location']")
                or soup.select_one("[class*='zone']")
                or soup.select_one("h4[class*='city']")
            )
            if loc_el:
                bien.quartier = loc_el.get_text(strip=True)

        return bien

    def _extraire_feature(self, texte: str, bien: BienBrut) -> None:
        """Parse une ligne de caractéristique et met à jour le BienBrut."""
        # Surface
        m = re.search(r"(\d+[\.,]?\d*)\s*m²", texte)
        if m and not bien.surface and "terrain" not in texte:
            bien.surface = m.group(1)

        # Pièces
        m = re.search(r"(\d+)\s*(pièce|piece|room)", texte)
        if m and not bien.nb_pieces:
            bien.nb_pieces = m.group(1)

        # Chambres
        m = re.search(r"(\d+)\s*chambre", texte)
        if m and not bien.nb_chambres:
            bien.nb_chambres = m.group(1)

        # Salles de bain
        m = re.search(r"(\d+)\s*(salle.de.bain|sdb|bain)", texte)
        if m and not bien.nb_sdb:
            bien.nb_sdb = m.group(1)

        # Étage
        m = re.search(r"(\d+)\s*(ème|er|e)?\s*étage", texte)
        if m and not bien.etage:
            bien.etage = m.group(1)
        if "rez-de-chaussée" in texte or "rdc" in texte:
            bien.etage = "0"

        # Année
        m = re.search(r"(19|20)\d{2}", texte)
        if m and ("construit" in texte or "construction" in texte or "année" in texte):
            bien.annee_construction = m.group(0)

        # État du bien
        if "neuf" in texte or "nouveau" in texte:
            bien.etat = "neuf"
        elif "rénov" in texte or "refait" in texte:
            bien.etat = "rénové"
        elif "ancien" in texte:
            bien.etat = "ancien"

        # Équipements
        self._detecter_equipements(texte, bien)

    def _detecter_equipements(self, texte: str, bien: BienBrut) -> None:
        """Détecte les équipements booléens depuis un texte."""
        if any(k in texte for k in ("parking", "garage", "place de")):
            bien.parking = True
        if "ascenseur" in texte or "elevator" in texte:
            bien.ascenseur = True
        if "terrasse" in texte:
            bien.terrasse = True
        if "balcon" in texte:
            bien.balcon = True
        if "jardin" in texte or "garden" in texte:
            bien.jardin = True
        if "piscine" in texte or "pool" in texte:
            bien.piscine = True
        if "meublé" in texte or "meuble" in texte or "furnished" in texte:
            bien.meuble = True
        if "sécurité" in texte or "gardien" in texte or "surveillance" in texte:
            bien.securite = True

    def _extraire_depuis_description(self, bien: BienBrut) -> None:
        """Dernier recours : extraire données numériques depuis la description."""
        desc = bien.description.lower()

        m = re.search(r"(\d+[\.,]?\d*)\s*m²", desc)
        if m and not bien.surface:
            bien.surface = m.group(1)

        m = re.search(r"(\d+)\s*pièce", desc)
        if m and not bien.nb_pieces:
            bien.nb_pieces = m.group(1)

        m = re.search(r"(\d+)\s*chambre", desc)
        if m and not bien.nb_chambres:
            bien.nb_chambres = m.group(1)

        self._detecter_equipements(desc, bien)

    def _compter_pages(self, html: str) -> int:
        """Détecte le nombre total de pages depuis la pagination mubawab."""
        soup = BeautifulSoup(html, "html.parser")

        # Pagination mubawab : cherche le dernier numéro de page
        pag = soup.select("ul.pagination li a, [class*='pagination'] a")
        numeros = []
        for a in pag:
            m = re.search(r":p:(\d+)", str(a.get("href", "")))
            if m:
                numeros.append(int(m.group(1)))
            elif re.match(r"^\d+$", a.get_text(strip=True)):
                numeros.append(int(a.get_text(strip=True)))

        return max(numeros) if numeros else 1

    # ── Scraping d'une combinaison ville+transaction ─────────────────────────
    async def scraper_combinaison(
        self,
        client: httpx.AsyncClient,
        ville: dict,
        transaction: str,
        nb_pages_max: int,
    ) -> list[BienBrut]:
        """Scrape toutes les pages d'une ville + transaction (vente ou location)."""
        url_p1 = self._url_listing(ville["slug"], transaction, 1)
        referer_liste = f"{BASE_URL}/fr/ct/{ville['slug']}/"
        html_p1 = await self._get(client, url_p1, referer=referer_liste)
        if not html_p1:
            return []

        nb_pages = min(self._compter_pages(html_p1), nb_pages_max)
        logger.debug(f"  {ville['nom']} / {transaction} → {nb_pages} pages")

        biens: list[BienBrut] = []
        biens.extend(self._parser_listing(html_p1, ville["nom"], transaction))

        for page in range(2, nb_pages + 1):
            await asyncio.sleep(DELAI_ENTRE_PAGES)
            url = self._url_listing(ville["slug"], transaction, page)
            html = await self._get(client, url, referer=url_p1)
            if html:
                biens.extend(self._parser_listing(html, ville["nom"], transaction))

        logger.info(f"  ✓ {ville['nom']} / {transaction} → {len(biens)} annonces")
        return biens

    # ── Enrichissement via pages de détail ────────────────────────────────────
    async def enrichir_avec_details(
        self,
        client: httpx.AsyncClient,
        biens: list[BienBrut],
        max_concurrent: int = 5,
    ) -> list[BienBrut]:
        """
        Charge les pages de détail en parallèle (limité par semaphore).
        Enrichit chaque BienBrut avec les données supplémentaires.
        """
        async def enrichir_un(bien: BienBrut) -> BienBrut:
            if not bien.url_source:
                return bien
            html = await self._get(client, bien.url_source)
            if html:
                return self._parser_detail(html, bien)
            return bien

        taches = [enrichir_un(b) for b in biens]
        return list(await asyncio.gather(*taches, return_exceptions=False))

    # ── Point d'entrée principal ───────────────────────────────────────────────
    async def scraper_tout(
        self,
        villes: list[dict] | None = None,
        transactions: list[str] | None = None,
        nb_pages_max: int = 10,
    ) -> list[BienBrut]:
        """
        Scrape toutes les combinaisons ville × transaction.
        mubawab regroupe tous les types sur une seule page /immobilier-a-vendre.
        Le type de bien est détecté depuis le titre de chaque annonce.
        """
        villes = villes or VILLES_MAROC
        transactions = transactions or ["vente", "location"]

        total_biens: list[BienBrut] = []

        async with httpx.AsyncClient(
            follow_redirects=True,
            http2=True,
        ) as client:
            await self._initialiser_session(client)
            for ville in villes:
                biens_ville: list[BienBrut] = []

                for transaction in transactions:
                    try:
                        biens = await self.scraper_combinaison(
                            client, ville, transaction, nb_pages_max
                        )
                        biens_ville.extend(biens)
                    except Exception as e:
                        logger.error(
                            f"Erreur {ville['nom']}/{transaction} : {e}"
                        )

                # Enrichissement avec pages détail (optionnel)
                if self.avec_details and biens_ville:
                    logger.info(
                        f"Enrichissement détails : {len(biens_ville)} biens "
                        f"à {ville['nom']}..."
                    )
                    biens_ville = await self.enrichir_avec_details(client, biens_ville)

                total_biens.extend(biens_ville)
                logger.info(
                    f"Ville {ville['nom']} terminée — "
                    f"{len(biens_ville)} biens | Total : {len(total_biens)}"
                )
                await asyncio.sleep(DELAI_ENTRE_VILLES)

        return total_biens

    def bien_brut_to_dict(self, b: BienBrut) -> dict[str, Any]:
        """Convertit un BienBrut en dict compatible avec nettoyeur.nettoyer_bien()."""
        ville_complete = f"{b.ville} {b.quartier}".strip() if b.quartier else b.ville
        return {
            "titre": b.titre,
            "description": b.description,
            "prix": b.prix,
            "surface": b.surface,
            "nb_pieces": b.nb_pieces or None,
            "nb_chambres": b.nb_chambres or None,
            "nb_sdb": b.nb_sdb or None,
            "etage": b.etage or None,
            "ville": ville_complete,
            "type_bien": b.type_bien,
            "type_transaction": b.transaction,
            "url_source": b.url_source or None,
            "source": b.source,
            "parking": b.parking,
            "ascenseur": b.ascenseur,
            "terrasse": b.terrasse,
            "balcon": b.balcon,
            "jardin": b.jardin,
            "meuble": b.meuble,
            "annee_construction": b.annee_construction or None,
            "photo_principale": b.photos[0] if b.photos else None,
            "photos": b.photos if b.photos else None,
        }
