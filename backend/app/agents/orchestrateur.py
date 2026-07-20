"""
Orchestrateur du pipeline multi-agent IMMO-AI.
Chaîne les 5 agents dans l'ordre, passe le contexte entre eux,
calcule le score global et génère la synthèse finale.
"""

from typing import Any

from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.agent_analyse import AgentAnalyse
from app.agents.agent_estimation import AgentEstimation
from app.agents.agent_quartier import AgentQuartier
from app.agents.agent_renovation import AgentRenovation
from app.agents.agent_rentabilite import AgentRentabilite
from app.models.analyse import Analyse
from app.models.bien import Bien


class OrchestreurAnalyse:
    """
    Orchestrateur central du pipeline IMMO-AI.
    Reçoit une session DB et un analyse_id, exécute les 5 agents en séquence,
    calcule le score global et sauvegarde tous les résultats.

    Pipeline :
      AgentAnalyse → AgentEstimation → AgentRenovation → AgentRentabilite → AgentQuartier → Synthèse
    """

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self._agent_analyse = AgentAnalyse()
        self._agent_estimation = AgentEstimation()
        self._agent_renovation = AgentRenovation()
        self._agent_rentabilite = AgentRentabilite()
        self._agent_quartier = AgentQuartier()

    # ── Point d'entrée principal ───────────────────────────────────────────────
    async def executer(self, analyse_id: int) -> None:
        """
        Exécute le pipeline complet pour une analyse donnée.
        Met à jour le statut et les résultats dans la table `analyses` au fur
        et à mesure de l'avancement.
        """
        logger.info(f"[Orchestrateur] démarrage pipeline analyse_id={analyse_id}")

        # ── 1. Chargement de l'analyse + bien ─────────────────────────────────
        analyse = await self._charger_analyse(analyse_id)
        if not analyse:
            logger.error(f"[Orchestrateur] analyse_id={analyse_id} introuvable")
            return

        bien = await self.db.get(Bien, analyse.bien_id)
        if not bien:
            await self._marquer_erreur(analyse, f"Bien id={analyse.bien_id} introuvable")
            return

        # ── 2. Passage en "en_cours" ───────────────────────────────────────────
        await self._mettre_a_jour_statut(analyse, "en_cours")
        logger.info(
            f"[Orchestrateur] bien id={bien.id} — {bien.type_bien} à {bien.ville} "
            f"({bien.prix or '?'} DH)"
        )

        try:
            # ── 3. Agent 1 : Analyse qualitative ──────────────────────────────
            logger.info(f"[Orchestrateur] → Agent 1/4 : Analyse")
            ra = await self._agent_analyse.analyser(bien, db=self.db)
            analyse.resultat_analyse = ra
            await self.db.commit()

            # ── 4. Agent 2 : Estimation de valeur ─────────────────────────────
            logger.info(f"[Orchestrateur] → Agent 2/4 : Estimation")
            contexte_estimation = self._contexte_depuis_analyse(ra)
            re = await self._agent_estimation.analyser(
                bien, contexte=contexte_estimation, db=self.db
            )
            analyse.resultat_estimation = re
            await self.db.commit()

            # ── 5. Agent 3 : Rénovation ────────────────────────────────────────
            logger.info(f"[Orchestrateur] → Agent 3/4 : Rénovation")
            contexte_renovation = self._contexte_depuis_estimation(re)
            rr = await self._agent_renovation.analyser(bien, contexte=contexte_renovation)
            analyse.resultat_renovation = rr
            await self.db.commit()

            # ── 6. Agent 4 : Rentabilité ───────────────────────────────────────
            logger.info(f"[Orchestrateur] → Agent 4/4 : Rentabilité")
            contexte_renta = self._contexte_depuis_renovation(rr)
            contexte_renovation_str = self._resumé_renovation(rr)
            rrr = await self._agent_rentabilite.analyser(
                bien,
                contexte=contexte_renta,
                contexte_renovation=contexte_renovation_str,
                db=self.db,
            )
            analyse.resultat_rentabilite = rrr
            await self.db.commit()

            # ── 7. Agent 5 : Évaluation quartier ─────────────────────────────────
            logger.info(f"[Orchestrateur] → Agent 5/5 : Quartier")
            rq = await self._agent_quartier.analyser(bien)
            analyse.resultat_quartier = rq
            await self.db.commit()

            # ── 8. Score global + recommandation ──────────────────────────────
            score = self._calculer_score_global(ra, re, rr, rrr, rq)
            recommandation = self._determiner_recommandation(score, re, rrr)

            # ── 9. Synthèse finale ────────────────────────────────────────────────
            synthese = self._generer_synthese(bien, ra, re, rr, rrr, rq, score)

            # ── 10. Sauvegarde finale ────────────────────────────────────────────
            analyse.score_global = score
            analyse.recommandation = recommandation
            analyse.synthese = synthese
            analyse.statut = "terminé"
            analyse.erreur = None
            await self.db.commit()

            logger.info(
                f"[Orchestrateur] ✓ terminé analyse_id={analyse_id} | "
                f"score={score} | recommandation={recommandation}"
            )

        except Exception as e:
            logger.exception(
                f"[Orchestrateur] ✗ erreur pipeline analyse_id={analyse_id} : {e}"
            )
            await self._marquer_erreur(analyse, str(e))

    # ── Helpers contexte inter-agents ─────────────────────────────────────────
    def _contexte_depuis_analyse(self, ra: dict[str, Any]) -> str:
        """Extrait les alertes et résumé de AgentAnalyse pour AgentEstimation."""
        alertes = ra.get("alertes", [])
        resume = ra.get("resume", "")
        score = ra.get("score_qualite", 5.0)
        comparaison = ra.get("comparaison_marche", "")
        lignes = [f"Qualité du bien (score {score}/10) : {resume}"]
        if comparaison:
            lignes.append(f"Positionnement marché : {comparaison}")
        if alertes:
            lignes.append(f"Alertes : {' | '.join(alertes[:3])}")
        return "\n".join(lignes)

    def _contexte_depuis_estimation(self, re: dict[str, Any]) -> str:
        """Extrait le résumé de AgentEstimation pour AgentRenovation."""
        prix_estime = re.get("prix_estime")
        ecart = re.get("ecart_annonce_pct", 0)
        tendance = re.get("tendance_marche", "stable")
        resume = re.get("resume", "")
        lignes = [f"Estimation : {resume}", f"Tendance marché : {tendance}"]
        if prix_estime:
            lignes.append(f"Prix estimé : {prix_estime:,} DH (écart annonce : {ecart:+.1f}%)")
        return "\n".join(lignes)

    def _contexte_depuis_renovation(self, rr: dict[str, Any]) -> str:
        """Extrait les travaux et coûts de AgentRenovation pour AgentRentabilite."""
        resume = rr.get("resume", "")
        cout_max = rr.get("cout_estime_max", 0)
        roi = rr.get("roi_travaux_pct", 0)
        lignes = [f"Travaux : {resume}"]
        if cout_max:
            lignes.append(f"Budget travaux max : {cout_max:,} DH (ROI estimé : {roi:.0f}%)")
        return "\n".join(lignes)

    def _resumé_renovation(self, rr: dict[str, Any]) -> str:
        """Résumé condensé des travaux pour le contexte_renovation d'AgentRentabilite."""
        travaux = rr.get("travaux_urgents", [])
        cout_min = rr.get("cout_estime_min", 0)
        cout_max = rr.get("cout_estime_max", 0)
        if not travaux and not cout_max:
            return "Aucun travaux majeurs détectés."
        txt = ""
        if travaux:
            txt += f"Travaux urgents : {', '.join(travaux[:3])}. "
        if cout_max:
            txt += f"Budget estimé : {cout_min:,}–{cout_max:,} DH."
        return txt.strip()

    # ── Calcul score global ──────────────────────────────────────────────────
    def _calculer_score_global(
        self,
        ra: dict[str, Any],
        re: dict[str, Any],
        rr: dict[str, Any],
        rrr: dict[str, Any],
        rq: dict[str, Any] | None = None,
    ) -> float:
        """
        Score global 0-10 pondéré (5 agents) :
          - 28% score qualité (AgentAnalyse)
          - 17% fiabilité estimation * 10 (AgentEstimation)
          - 10% ROI travaux / 10 clippé (AgentRenovation)
          - 25% rendement net * 1.5 clippé (AgentRentabilite)
          - 20% score quartier (AgentQuartier)
        """
        try:
            score_qualite = float(ra.get("score_qualite", 5.0))
            fiabilite = float(re.get("fiabilite", 0.5)) * 10.0
            roi = min(10.0, max(0.0, float(rr.get("roi_travaux_pct", 0)) / 10.0))
            rendement = min(10.0, max(0.0, float(rrr.get("rendement_net_pct", 0)) * 1.5))
            score_quartier = float((rq or {}).get("score_quartier", 5.0))

            score = (
                score_qualite * 0.28
                + fiabilite * 0.17
                + roi * 0.10
                + rendement * 0.25
                + score_quartier * 0.20
            )
            return round(min(10.0, max(0.0, score)), 1)
        except (TypeError, ValueError) as e:
            logger.warning(f"[Orchestrateur] calcul score global échoué : {e}")
            return 5.0

    def _determiner_recommandation(
        self, score: float, re: dict[str, Any], rrr: dict[str, Any]
    ) -> str:
        """
        Recommandation finale basée sur le score global et les indicateurs clés.
        """
        ecart = float(re.get("ecart_annonce_pct", 0))
        verdict_renta = rrr.get("verdict", "moyen")

        if score >= 7.5 and ecart >= 0:
            return "acheter"
        if score >= 7.5 and ecart < -10:
            return "négocier"
        if score >= 6.0:
            return "négocier" if ecart < -5 else "acheter"
        if score >= 4.0 or verdict_renta == "bon":
            return "surveiller"
        return "éviter"

    # ── Synthèse programmatique ────────────────────────────────────────────────
    def _generer_synthese(
        self,
        bien: Bien,
        ra: dict[str, Any],
        re: dict[str, Any],
        rr: dict[str, Any],
        rrr: dict[str, Any],
        rq: dict[str, Any] | None,
        score: float,
    ) -> str:
        """Génère une synthèse textuelle sans appel LLM supplémentaire."""
        ville = bien.ville.split(",")[0] if bien.ville else "cette ville"
        type_b = bien.type_bien or "bien"
        surface = f"{bien.surface:.0f}m²" if bien.surface else "surface inconnue"
        prix = f"{bien.prix:,.0f} DH" if bien.prix else "prix non communiqué"

        # Positionnement prix
        ecart = float(re.get("ecart_annonce_pct", 0))
        if ecart > 5:
            prix_txt = f"Le prix affiché est {abs(ecart):.0f}% en-dessous de l'estimation — opportunité intéressante."
        elif ecart < -10:
            prix_txt = f"Le prix affiché est {abs(ecart):.0f}% au-dessus de l'estimation — négociation recommandée."
        else:
            prix_txt = "Le prix affiché est cohérent avec l'estimation de marché."

        # Travaux
        cout_max = rr.get("cout_estime_max", 0)
        travaux_txt = (
            f"Budget travaux estimé jusqu'à {cout_max:,.0f} DH."
            if cout_max else "Peu ou pas de travaux identifiés."
        )

        # Rentabilité
        rendement = rrr.get("rendement_net_pct", 0)
        cashflow = rrr.get("cashflow_mensuel", 0)
        renta_txt = (
            f"Rentabilité locative nette estimée à {rendement:.1f}% "
            f"(cashflow {cashflow:+,.0f} DH/mois)."
            if rendement else "Données de rentabilité insuffisantes."
        )

        # Quartier
        score_q = (rq or {}).get("score_quartier")
        potentiel = (rq or {}).get("potentiel_valorisation", "")
        quartier_txt = (
            f"Quartier : score {score_q}/10, potentiel {potentiel}."
            if score_q is not None else ""
        )

        return (
            f"Ce {type_b} de {surface} à {ville} est affiché à {prix}. "
            f"{prix_txt} {travaux_txt} {renta_txt} {quartier_txt} "
            f"Score global IMMO-AI : {score}/10."
        ).strip()

    # ── Helpers DB ─────────────────────────────────────────────────────────────
    async def _charger_analyse(self, analyse_id: int) -> Analyse | None:
        """Charge une analyse depuis la base de données."""
        return await self.db.get(Analyse, analyse_id)

    async def _mettre_a_jour_statut(self, analyse: Analyse, statut: str) -> None:
        """Met à jour le statut d'une analyse et commit immédiatement."""
        analyse.statut = statut
        await self.db.commit()

    async def _marquer_erreur(self, analyse: Analyse, message: str) -> None:
        """Marque l'analyse comme en erreur avec le message explicatif."""
        analyse.statut = "erreur"
        analyse.erreur = message[:1000]
        await self.db.commit()
        logger.error(f"[Orchestrateur] analyse_id={analyse.id} marquée en erreur : {message[:200]}")
