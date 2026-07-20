from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ── Schema de base partagé ─────────────────────────────────────────────────────
class AnalyseBase(BaseModel):
    bien_id: int = Field(..., gt=0)
    # ID du bien à analyser — doit exister dans la table biens


# ── AnalyseCreate ──────────────────────────────────────────────────────────────
# Utilisé pour déclencher une nouvelle analyse (POST /analyses).
# On n'a besoin que du bien_id — le pipeline multi-agent remplit le reste.
class AnalyseCreate(AnalyseBase):
    pass


# ── AnalyseRead ────────────────────────────────────────────────────────────────
# Utilisé pour retourner le résultat complet d'une analyse (GET /analyses/{id}).
# Les champs JSON de PostgreSQL arrivent ici sous forme de dict Python.
class AnalyseRead(AnalyseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int

    # Résultats des 4 agents — stockés en JSON dans PostgreSQL, dict en Python
    resultat_analyse: dict[str, Any] | None = Field(default=None)
    # Résultat de AgentAnalyse : points forts/faibles, conformité de l'annonce

    resultat_estimation: dict[str, Any] | None = Field(default=None)
    # Résultat de AgentEstimation : fourchette de prix, comparaison marché

    resultat_renovation: dict[str, Any] | None = Field(default=None)
    # Résultat de AgentRenovation : travaux estimés, coût, gain potentiel

    resultat_rentabilite: dict[str, Any] | None = Field(default=None)
    # Résultat de AgentRentabilite : rendement brut/net, cashflow, TRI,
    # scenarios (pessimiste/realiste/optimiste), comparaison_villes

    resultat_quartier: dict[str, Any] | None = Field(default=None)
    # Résultat de AgentQuartier : score quartier, proximité services, potentiel valorisation

    scenarios: dict[str, Any] | None = Field(default=None)
    # Extrait de resultat_rentabilite.scenarios pour accès direct depuis le frontend

    synthese: str | None = Field(default=None)
    # Synthèse finale en langage naturel générée par le LLM

    score_global: float | None = Field(default=None, ge=0.0, le=10.0)
    # Score d'opportunité de 0 (mauvais) à 10 (excellent)

    recommandation: Literal["acheter", "négocier", "éviter", "louer"] | None = Field(
        default=None
    )
    # Recommandation finale du pipeline

    statut: Literal["en_attente", "en_cours", "terminé", "erreur"] = Field(
        default="en_attente"
    )
    # État courant du pipeline multi-agent

    erreur: str | None = Field(default=None)
    # Message d'erreur si le pipeline a échoué

    date_creation: datetime
    date_maj: datetime

    @model_validator(mode="after")
    def _extraire_scenarios(self) -> "AnalyseRead":
        """
        Extrait automatiquement le champ 'scenarios' depuis resultat_rentabilite
        pour l'exposer au niveau racine du schema (accès direct frontend).
        """
        if self.scenarios is None and self.resultat_rentabilite:
            self.scenarios = self.resultat_rentabilite.get("scenarios")
        return self


# ── AnalyseStatus ──────────────────────────────────────────────────────────────
# Schema léger pour polling du statut (GET /analyses/{id}/status).
# Évite de renvoyer tout le JSON des agents à chaque vérification.
class AnalyseStatus(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bien_id: int
    statut: str
    score_global: float | None = None
    recommandation: str | None = None
    date_maj: datetime
