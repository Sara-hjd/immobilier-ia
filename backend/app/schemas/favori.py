from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.bien import BienRead


# ── FavoriCreate ───────────────────────────────────────────────────────────────
# Utilisé pour ajouter un bien aux favoris (POST /favoris/{bien_id}).
class FavoriCreate(BaseModel):
    bien_id: int = Field(..., gt=0)
    # ID du bien à ajouter aux favoris — doit exister dans la table biens

    session_id: str = Field(..., min_length=10, max_length=100)
    # UUID anonyme généré par le frontend (ex: "550e8400-e29b-41d4-a716-446655440000")

    note_personnelle: Optional[str] = Field(default=None, max_length=2000)
    # Commentaire libre optionnel sur le bien


# ── FavoriRead ─────────────────────────────────────────────────────────────────
# Utilisé pour sérialiser un favori en réponse API — inclut le bien complet.
class FavoriRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bien_id: int
    session_id: str
    date_ajout: datetime
    note_personnelle: Optional[str] = None

    bien: BienRead
    # Objet Bien complet chargé via la relation SQLAlchemy favori.bien
