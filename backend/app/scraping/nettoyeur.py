import re
import unicodedata
from typing import Any

from loguru import logger


# ── Constantes de validation ───────────────────────────────────────────────────
PRIX_MIN_VENTE    = 50_000        # vente : prix d'achat minimum en DH
PRIX_MIN_LOCATION = 300           # location : loyer mensuel minimum en DH
PRIX_MAX = 200_000_000            # maximum absolu (villa Palmeraie haut de gamme)
SURFACE_MIN = 5.0                 # m² minimum (studio cave)
SURFACE_MAX = 10_000.0            # m² maximum (domaine/terrain)
PRIX_M2_MIN = 1_000               # min DH/m² plausible au Maroc (zone rurale)
PRIX_M2_MAX = 150_000             # max DH/m² (Casablanca Anfa / Marrakech Palmeraie)

# Mapping normalisation type de bien
TYPE_BIEN_MAP: dict[str, str] = {
    "appart": "appartement", "appartement": "appartement", "apt": "appartement",
    "maison": "maison", "villa": "villa", "pavillon": "maison",
    "studio": "studio", "chambre": "chambre",
    "loft": "loft", "duplex": "duplex", "triplex": "triplex",
    "riad": "riad", "dar": "riad",
    "terrain": "terrain", "parcelle": "terrain", "lot": "terrain",
    "local": "local commercial", "commerce": "local commercial",
    "bureau": "bureau", "bureaux": "bureau",
    "parking": "parking", "garage": "parking", "box": "parking",
    "immeuble": "immeuble", "ferme": "ferme", "villa": "villa",
}

# Mapping état / statut
STATUT_MAP: dict[str, str] = {
    "disponible": "disponible", "en vente": "disponible", "actif": "disponible",
    "vendu": "vendu", "sold": "vendu",
    "loué": "loué", "loue": "loué",
    "retiré": "retiré", "expiré": "retiré", "suspendu": "retiré",
}


# ── Nettoyage prix ─────────────────────────────────────────────────────────────
def nettoyer_prix(valeur: Any, transaction: str = "vente") -> float | None:
    """
    Normalise un prix brut en float.
    Gère : "450 000 DH", "450.000", "450,000", 450000, "NC", None.
    Filtre les valeurs hors bornes selon le type de transaction :
      - vente    : [50 000 DH, 200 000 000 DH]
      - location : [300 DH, 200 000 000 DH]
    """
    if valeur is None:
        return None

    if isinstance(valeur, (int, float)):
        prix = float(valeur)
    else:
        texte = str(valeur).strip()
        # Supprime les symboles monétaires (€, $, £, DH, MAD) et espaces insécables
        texte = re.sub(r"[€$£\s\u00a0]", "", texte)
        texte = re.sub(r"(?i)(dh|mad|dirham)s?", "", texte).strip()
        # Normalise séparateurs : 450.000 ou 450,000 → 450000
        if "," in texte and "." in texte:
            texte = texte.replace(".", "").replace(",", ".")
        elif "," in texte and texte.count(",") == 1:
            partie_decimale = texte.split(",")[1]
            if len(partie_decimale) <= 2:
                texte = texte.replace(",", ".")
            else:
                texte = texte.replace(",", "")
        elif "." in texte and texte.count(".") == 1:
            partie_decimale = texte.split(".")[1]
            if len(partie_decimale) > 2:
                texte = texte.replace(".", "")

        try:
            prix = float(texte)
        except ValueError:
            logger.debug(f"[nettoyeur] prix illisible : '{valeur}'")
            return None

    prix_min = PRIX_MIN_LOCATION if transaction == "location" else PRIX_MIN_VENTE
    if not (prix_min <= prix <= PRIX_MAX):
        logger.debug(f"[nettoyeur] prix hors bornes ({transaction}) : {prix}")
        return None

    return round(prix, 2)


# ── Nettoyage surface ──────────────────────────────────────────────────────────
def nettoyer_surface(valeur: Any) -> float | None:
    """
    Normalise une surface en float (m²).
    Gère : "65 m²", "65.5", "65,5", 65, None.
    Filtre les valeurs hors bornes [SURFACE_MIN, SURFACE_MAX].
    """
    if valeur is None:
        return None

    if isinstance(valeur, (int, float)):
        surface = float(valeur)
    else:
        texte = str(valeur).strip()
        texte = re.sub(r"[m²\s\u00a0]", "", texte, flags=re.IGNORECASE)
        texte = texte.replace(",", ".")
        try:
            surface = float(texte)
        except ValueError:
            logger.debug(f"[nettoyeur] surface illisible : '{valeur}'")
            return None

    if not (SURFACE_MIN <= surface <= SURFACE_MAX):
        logger.debug(f"[nettoyeur] surface hors bornes : {surface}")
        return None

    return round(surface, 1)


# ── Nettoyage ville ────────────────────────────────────────────────────────────
def nettoyer_ville(valeur: Any) -> str | None:
    """
    Normalise un nom de ville :
    - Supprime les accents → les remet (normalisation Unicode)
    - Capitalise chaque mot
    - Extrait la ville si format "Paris 11e" ou "Lyon (69)"
    - Retourne None si vide ou trop court
    """
    if not valeur:
        return None

    texte = str(valeur).strip()

    # Supprime les codes postaux collés : "Paris 75011" → "Paris"
    texte = re.sub(r"\s*\d{5}\s*", " ", texte).strip()

    # Supprime les arrondissements : "Paris 11e" → "Paris"
    texte = re.sub(r"\s+\d{1,2}(e|er|ème|eme)?\s*$", "", texte, flags=re.IGNORECASE).strip()

    # Supprime les départements entre parenthèses : "Lyon (69)" → "Lyon"
    texte = re.sub(r"\s*\(\d+\)\s*", "", texte).strip()

    # Normalisation Unicode : supprime caractères de contrôle
    texte = "".join(
        c for c in unicodedata.normalize("NFC", texte)
        if unicodedata.category(c) not in ("Cc", "Cf")
    )

    if len(texte) < 2:
        return None

    # Capitalise chaque mot (gère "saint-" et tirets)
    return " ".join(
        "-".join(mot.capitalize() for mot in partie.split("-"))
        for partie in texte.split()
    )


# ── Nettoyage type de bien ─────────────────────────────────────────────────────
def nettoyer_type_bien(valeur: Any) -> str:
    """
    Normalise le type de bien vers les valeurs standardisées.
    Retourne "appartement" par défaut si non reconnu.
    """
    if not valeur:
        return "appartement"

    texte = str(valeur).strip().lower()
    texte = re.sub(r"[^a-zàâéèêëîïôùûü\s-]", "", texte).strip()

    for cle, type_normalise in TYPE_BIEN_MAP.items():
        if cle in texte:
            return type_normalise

    logger.debug(f"[nettoyeur] type_bien non reconnu : '{valeur}' → appartement")
    return "appartement"


# ── Nettoyage statut ───────────────────────────────────────────────────────────
def nettoyer_statut(valeur: Any) -> str:
    """
    Normalise le statut d'une annonce vers les valeurs acceptées.
    Retourne "disponible" par défaut.
    """
    if not valeur:
        return "disponible"

    texte = str(valeur).strip().lower()
    return STATUT_MAP.get(texte, "disponible")


# ── Calcul prix m² ─────────────────────────────────────────────────────────────
def calculer_prix_m2(prix: float | None, surface: float | None) -> float | None:
    """
    Calcule le prix au m² et valide la cohérence du résultat.
    Retourne None si le prix/m² est hors bornes plausibles.
    """
    if not prix or not surface or surface <= 0:
        return None

    prix_m2 = prix / surface

    if not (PRIX_M2_MIN <= prix_m2 <= PRIX_M2_MAX):
        logger.debug(
            f"[nettoyeur] prix/m² suspect : {prix_m2:.0f}€ "
            f"(prix={prix}, surface={surface})"
        )
        return None

    return round(prix_m2, 2)


# ── Nettoyage complet d'un bien brut ──────────────────────────────────────────
def nettoyer_bien(bien_brut: dict[str, Any]) -> dict[str, Any] | None:
    """
    Applique tous les nettoyages sur un dict brut issu du scraping.
    Retourne None si le bien est invalide (pas de ville, pas de prix ni surface).
    Le dict retourné est compatible avec BienCreate.
    """
    ville = nettoyer_ville(bien_brut.get("ville"))
    if not ville:
        logger.debug("[nettoyeur] bien ignoré : ville absente ou invalide")
        return None

    transaction = str(bien_brut.get("type_transaction", "vente")).lower()
    prix = nettoyer_prix(bien_brut.get("prix"), transaction=transaction)
    surface = nettoyer_surface(bien_brut.get("surface"))

    # Un bien sans prix ET sans surface n'est pas exploitable
    if prix is None and surface is None:
        logger.debug(f"[nettoyeur] bien ignoré : prix et surface absents ({ville})")
        return None

    # Prix/m² uniquement pour la vente (pas de sens pour un loyer mensuel)
    prix_m2_brut = nettoyer_prix(bien_brut.get("prix_m2"), transaction="vente") if transaction == "vente" else None
    prix_m2 = prix_m2_brut or (calculer_prix_m2(prix, surface) if transaction == "vente" else None)

    return {
        "titre": str(bien_brut.get("titre", "")).strip()[:500] or f"Bien à {ville}",
        "description": str(bien_brut.get("description", "")).strip() or None,
        "url_source": str(bien_brut.get("url_source", "")).strip() or None,
        "source": str(bien_brut.get("source", "")).strip()[:100] or None,
        "type_bien": nettoyer_type_bien(bien_brut.get("type_bien")),
        "type_transaction": str(bien_brut.get("type_transaction", "vente")).lower(),
        "ville": ville,
        "code_postal": str(bien_brut.get("code_postal", "")).strip()[:10] or None,
        "adresse": str(bien_brut.get("adresse", "")).strip()[:500] or None,
        "departement": str(bien_brut.get("departement", "")).strip()[:100] or None,
        "prix": prix,
        "prix_m2": prix_m2,
        "surface": surface,
        "charges": nettoyer_prix(bien_brut.get("charges")),
        "nb_pieces": _to_int(bien_brut.get("nb_pieces")),
        "nb_chambres": _to_int(bien_brut.get("nb_chambres")),
        "nb_sdb": _to_int(bien_brut.get("nb_sdb")),
        "etage": _to_int(bien_brut.get("etage")),
        "nb_etages": _to_int(bien_brut.get("nb_etages")),
        "annee_construction": _to_int(bien_brut.get("annee_construction")),
        "ascenseur": bool(bien_brut.get("ascenseur", False)),
        "parking": bool(bien_brut.get("parking", False)),
        "cave": bool(bien_brut.get("cave", False)),
        "balcon": bool(bien_brut.get("balcon", False)),
        "terrasse": bool(bien_brut.get("terrasse", False)),
        "jardin": bool(bien_brut.get("jardin", False)),
        "meuble": bool(bien_brut.get("meuble", False)),
        "dpe": _nettoyer_dpe(bien_brut.get("dpe")),
        "ges": _nettoyer_dpe(bien_brut.get("ges")),
        "statut": nettoyer_statut(bien_brut.get("statut")),
        "photo_principale": str(bien_brut["photo_principale"]).strip() or None if bien_brut.get("photo_principale") else None,
        "photos": bien_brut.get("photos") or None,
    }


# ── Helpers internes ───────────────────────────────────────────────────────────
def _to_int(valeur: Any) -> int | None:
    """Convertit en int ou retourne None si invalide."""
    if valeur is None:
        return None
    try:
        return int(float(str(valeur).strip()))
    except (ValueError, TypeError):
        return None


def _nettoyer_dpe(valeur: Any) -> str | None:
    """Normalise un DPE/GES vers une lettre majuscule A-G."""
    if not valeur:
        return None
    lettre = str(valeur).strip().upper()
    return lettre if lettre in "ABCDEFG" and len(lettre) == 1 else None
