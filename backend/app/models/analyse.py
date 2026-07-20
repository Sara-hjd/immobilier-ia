from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.bien import Bien


class Analyse(Base):
    __tablename__ = "analyses"

    # ── Clé primaire ───────────────────────────────────────────────────────────
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # ── Clé étrangère vers biens ───────────────────────────────────────────────
    bien_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("biens.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Référence vers le bien analysé.
    # ondelete="CASCADE" : si le bien est supprimé, toutes ses analyses le sont aussi.

    # ── Résultats des agents ───────────────────────────────────────────────────
    resultat_analyse: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Résultat brut de AgentAnalyse : points forts/faibles, conformité annonce

    resultat_estimation: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Résultat de AgentEstimation : fourchette de prix estimée, comparaison marché

    resultat_renovation: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Résultat de AgentRenovation : travaux détectés, coût estimé, gain potentiel

    resultat_rentabilite: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Résultat de AgentRentabilite : rendement brut/net, cashflow, TRI estimé

    resultat_quartier: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Résultat de AgentQuartier : score quartier, proximité services, potentiel valorisation

    synthese: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Synthèse finale en langage naturel générée par le LLM (Groq)

    # ── Score global ───────────────────────────────────────────────────────────
    score_global: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Score d'opportunité de 0 à 10 calculé à partir des 4 agents

    recommandation: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # Recommandation finale : "acheter", "négocier", "éviter", "louer"

    # ── Statut du pipeline ─────────────────────────────────────────────────────
    statut: Mapped[str] = mapped_column(
        String(50), nullable=False, default="en_attente"
    )
    # État du pipeline multi-agent :
    # "en_attente" → "en_cours" → "terminé" | "erreur"

    erreur: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Message d'erreur si le pipeline a échoué (pour debugging)

    # ── Métadonnées ────────────────────────────────────────────────────────────
    date_creation: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    # Date de lancement de l'analyse

    date_maj: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )
    # Date de dernière mise à jour (mis à jour à chaque étape du pipeline)

    # ── Relation SQLAlchemy vers Bien ──────────────────────────────────────────
    bien: Mapped["Bien"] = relationship("Bien", back_populates="analyses")
    # Permet d'accéder au bien depuis une analyse : analyse.bien.titre
    # back_populates="analyses" crée la relation inverse : bien.analyses
