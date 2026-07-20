from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator


# ── Schema de base partagé ─────────────────────────────────────────────────────
# Contient uniquement les champs communs à Create et Read.
# On hérite de lui pour éviter la duplication.
class BienBase(BaseModel):
    titre: str = Field(..., min_length=3, max_length=500)
    description: str | None = Field(default=None)
    source: str | None = Field(default=None, max_length=100)

    photo_principale: str | None = Field(default=None, max_length=1000)
    photos: list[str] | None = Field(default=None)

    type_bien: str = Field(..., max_length=50)
    type_transaction: Literal["vente", "location"] = Field(default="vente")

    ville: str = Field(..., min_length=1, max_length=200)
    code_postal: str | None = Field(default=None, max_length=10)
    adresse: str | None = Field(default=None, max_length=500)
    departement: str | None = Field(default=None, max_length=100)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)

    prix: float | None = Field(default=None, ge=0)
    prix_m2: float | None = Field(default=None, ge=0)
    charges: float | None = Field(default=None, ge=0)

    surface: float | None = Field(default=None, ge=0)
    surface_terrain: float | None = Field(default=None, ge=0)
    nb_pieces: int | None = Field(default=None, ge=1)
    nb_chambres: int | None = Field(default=None, ge=0)
    nb_sdb: int | None = Field(default=None, ge=0)
    etage: int | None = Field(default=None, ge=0)
    nb_etages: int | None = Field(default=None, ge=0)
    annee_construction: int | None = Field(default=None, ge=1800, le=2100)

    ascenseur: bool = Field(default=False)
    parking: bool = Field(default=False)
    cave: bool = Field(default=False)
    balcon: bool = Field(default=False)
    terrasse: bool = Field(default=False)
    jardin: bool = Field(default=False)
    meuble: bool = Field(default=False)

    dpe: Literal["A", "B", "C", "D", "E", "F", "G"] | None = Field(default=None)
    ges: Literal["A", "B", "C", "D", "E", "F", "G"] | None = Field(default=None)

    date_publication: datetime | None = Field(default=None)


# ── BienCreate ─────────────────────────────────────────────────────────────────
# Utilisé pour valider les données en ENTRÉE (POST /biens).
# Ne contient PAS : id, date_import, date_maj (générés par le serveur).
# L'url_source est optionnelle mais validée si présente.
class BienCreate(BienBase):
    url_source: str | None = Field(default=None, max_length=1000)

    @field_validator("url_source")
    @classmethod
    def url_source_must_be_valid(cls, v: str | None) -> str | None:
        if v and not v.startswith(("http://", "https://")):
            raise ValueError("url_source doit commencer par http:// ou https://")
        return v


# ── BienRead ───────────────────────────────────────────────────────────────────
# Utilisé pour sérialiser les données en SORTIE (réponse de l'API).
# Contient TOUS les champs y compris ceux générés par le serveur (id, dates).
# from_attributes=True permet de convertir un objet SQLAlchemy en Pydantic.
class BienRead(BienBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url_source: str | None = None
    statut: str
    date_import: datetime
    date_maj: datetime


# ── BienBonneAffaire ───────────────────────────────────────────────────────────
# Utilisé pour GET /biens/bonnes-affaires.
# Hérite de BienRead et ajoute le champ de comparaison marché calculé côté DB.
class BienBonneAffaire(BienRead):
    ecart_marche_pct: float
    # Écart en % entre le prix/m² du bien et la moyenne de son groupe (ville + type).
    # Valeur négative : bien sous-évalué (ex: -18.5 = 18.5% moins cher que la moyenne)


# ── BienFilter ─────────────────────────────────────────────────────────────────
class BienFilter(BaseModel):
    ville: str | None = Field(default=None, max_length=200)
    type_bien: str | None = Field(default=None, max_length=50)
    type_transaction: Literal["vente", "location"] | None = Field(default=None)

    prix_min: float | None = Field(default=None, ge=0)
    prix_max: float | None = Field(default=None, ge=0)

    surface_min: float | None = Field(default=None, ge=0)
    surface_max: float | None = Field(default=None, ge=0)

    nb_pieces_min: int | None = Field(default=None, ge=1)
    nb_pieces_max: int | None = Field(default=None, ge=1)

    dpe: Literal["A", "B", "C", "D", "E", "F", "G"] | None = Field(default=None)

    page: int = Field(default=1, ge=1)
    limit: int = Field(default=20, ge=1, le=100)

    @field_validator("prix_max")
    @classmethod
    def prix_max_gte_min(cls, v: float | None, info) -> float | None:
        prix_min = info.data.get("prix_min")
        if v is not None and prix_min is not None and v < prix_min:
            raise ValueError("prix_max doit être supérieur à prix_min")
        return v
