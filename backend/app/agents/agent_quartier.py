from typing import Any

from loguru import logger

from app.agents.base import AgentError, BaseAgent
from app.models.bien import Bien


# ── Résultat attendu (contrat de sortie) ──────────────────────────────────────
# {
#   "score_quartier": 7.2,
#   "proximite_services": {
#     "transports": 8, "ecoles": 7, "commerces": 9, "hopitaux": 6
#   },
#   "qualite_vie": 7,
#   "securite_estimee": 6,
#   "potentiel_valorisation": "fort" | "moyen" | "faible",
#   "points_attention": ["...", "..."],
#   "points_positifs": ["...", "..."],
#   "resume_quartier": "..."
# }


SYSTEM_PROMPT = """Tu es un expert en géographie urbaine et marché immobilier marocain.
Tu connais précisément les quartiers de toutes les villes du Maroc :
Casablanca (Anfa, Ain Diab, Hay Riad, Sidi Maarouf, Bourgogne, Maarif, Bouskoura...),
Rabat (Agdal, Hay Riad, Hassan, Souissi, Yacoub El Mansour...),
Marrakech (Guéliz, Hivernage, Palmeraie, Médina, Agdal...),
Tanger, Fès, Agadir, Meknès et les villes secondaires.
Tu évalues la qualité des quartiers avec rigueur en te basant sur des critères objectifs.
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ni après, sans bloc markdown."""

USER_PROMPT_TEMPLATE = """Évalue la qualité du quartier pour ce bien immobilier marocain.

BIEN À ÉVALUER :
- Ville / Quartier : {ville}
- Type de bien : {type_bien}
- Prix : {prix} DH | Surface : {surface} m²
- Prix/m² : {prix_m2} DH/m²

Évalue le quartier/secteur mentionné (ou le secteur probable selon la ville et le prix) et retourne EXACTEMENT ce JSON :
{{
  "score_quartier": <float 0-10, score global du quartier>,
  "proximite_services": {{
    "transports": <int 0-10, accès TCM, gare, bus, tram>,
    "ecoles": <int 0-10, proximité écoles publiques et privées>,
    "commerces": <int 0-10, commerces, marchés, centres commerciaux>,
    "hopitaux": <int 0-10, cliniques, hôpitaux, pharmacies>
  }},
  "qualite_vie": <int 0-10, cadre de vie, bruit, espaces verts, propreté>,
  "securite_estimee": <int 0-10, sécurité perçue du quartier>,
  "potentiel_valorisation": "fort" ou "moyen" ou "faible",
  "points_attention": ["liste des points négatifs ou risques du quartier, minimum 2"],
  "points_positifs": ["liste des atouts du quartier, minimum 2"],
  "resume_quartier": "synthèse en 2-3 phrases du quartier, de son ambiance et de son évolution"
}}"""


class AgentQuartier(BaseAgent):
    """
    Agent 5/5 du pipeline IMMO-AI.
    Rôle : évaluation qualitative du quartier — accessibilité aux services,
    qualité de vie, sécurité, potentiel de valorisation.
    """

    async def analyser(self, bien: Bien) -> dict[str, Any]:
        """
        Évalue le quartier d'un bien et retourne un dict structuré.

        Args:
            bien: objet SQLAlchemy Bien à évaluer

        Returns:
            dict avec les clés : score_quartier, proximite_services,
            qualite_vie, securite_estimee, potentiel_valorisation,
            points_attention, points_positifs, resume_quartier
        """
        logger.info(
            f"[AgentQuartier] démarrage évaluation bien id={bien.id} — {bien.ville}"
        )

        user_prompt = USER_PROMPT_TEMPLATE.format(
            ville=bien.ville or "Non renseigné",
            type_bien=bien.type_bien or "Non renseigné",
            prix=f"{bien.prix:,.0f}" if bien.prix else "Non renseigné",
            surface=bien.surface or "Non renseigné",
            prix_m2=f"{bien.prix_m2:,.0f}" if bien.prix_m2 else "Non calculé",
        )

        try:
            reponse_brute = await self._call_groq(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.2,
                max_tokens=1024,
            )
        except AgentError as e:
            logger.error(
                f"[AgentQuartier] échec appel LLM bien id={bien.id} : {e}"
            )
            return self._resultat_erreur(str(e))

        resultat = self._nettoyer_json(reponse_brute)
        resultat = self._valider_et_normaliser(resultat)

        logger.info(
            f"[AgentQuartier] terminé bien id={bien.id} — "
            f"score_quartier={resultat.get('score_quartier')} | "
            f"potentiel={resultat.get('potentiel_valorisation')}"
        )
        return resultat

    def _valider_et_normaliser(self, resultat: dict[str, Any]) -> dict[str, Any]:
        """
        Vérifie toutes les clés attendues, borne les scores entre 0 et 10.
        Si score_quartier est invalide, le recalcule comme moyenne des sous-scores.
        """
        # ── Valeurs par défaut ────────────────────────────────────────────────
        defaut_services = {"transports": 5, "ecoles": 5, "commerces": 5, "hopitaux": 5}
        valeurs_defaut: dict[str, Any] = {
            "score_quartier": None,
            "proximite_services": defaut_services,
            "qualite_vie": 5,
            "securite_estimee": 5,
            "potentiel_valorisation": "moyen",
            "points_attention": [],
            "points_positifs": [],
            "resume_quartier": "Évaluation du quartier non disponible.",
        }

        for cle, defaut in valeurs_defaut.items():
            if cle not in resultat:
                logger.warning(
                    f"[AgentQuartier] clé '{cle}' absente de la réponse LLM — "
                    f"valeur par défaut appliquée"
                )
                resultat[cle] = defaut

        # ── Normalisation proximite_services ─────────────────────────────────
        if not isinstance(resultat["proximite_services"], dict):
            resultat["proximite_services"] = defaut_services
        else:
            for sous_cle in ("transports", "ecoles", "commerces", "hopitaux"):
                try:
                    val = int(float(resultat["proximite_services"].get(sous_cle, 5)))
                    resultat["proximite_services"][sous_cle] = max(0, min(10, val))
                except (ValueError, TypeError):
                    resultat["proximite_services"][sous_cle] = 5

        # ── Normalisation scores entiers ──────────────────────────────────────
        for cle in ("qualite_vie", "securite_estimee"):
            try:
                val = int(float(resultat[cle]))
                resultat[cle] = max(0, min(10, val))
            except (ValueError, TypeError):
                resultat[cle] = 5

        # ── Validation et recalcul score_quartier ─────────────────────────────
        try:
            score = float(resultat["score_quartier"])
            if not (0.0 <= score <= 10.0):
                raise ValueError("hors bornes")
            resultat["score_quartier"] = round(score, 1)
        except (ValueError, TypeError):
            # Recalcul comme moyenne de tous les sous-scores
            services = resultat["proximite_services"]
            sous_scores = [
                services["transports"],
                services["ecoles"],
                services["commerces"],
                services["hopitaux"],
                resultat["qualite_vie"],
                resultat["securite_estimee"],
            ]
            resultat["score_quartier"] = round(sum(sous_scores) / len(sous_scores), 1)
            logger.warning(
                f"[AgentQuartier] score_quartier recalculé depuis sous-scores : "
                f"{resultat['score_quartier']}"
            )

        # ── Validation potentiel_valorisation ────────────────────────────────
        valeurs_valides = {"fort", "moyen", "faible"}
        if resultat["potentiel_valorisation"] not in valeurs_valides:
            resultat["potentiel_valorisation"] = "moyen"

        # ── Garantit que les listes sont bien des listes ──────────────────────
        for cle in ("points_attention", "points_positifs"):
            if not isinstance(resultat[cle], list):
                resultat[cle] = [str(resultat[cle])] if resultat[cle] else []

        return resultat

    @staticmethod
    def _resultat_erreur(message: str) -> dict[str, Any]:
        """Retourne un résultat d'erreur structuré si le LLM est inaccessible."""
        return {
            "score_quartier": 0.0,
            "proximite_services": {
                "transports": 0,
                "ecoles": 0,
                "commerces": 0,
                "hopitaux": 0,
            },
            "qualite_vie": 0,
            "securite_estimee": 0,
            "potentiel_valorisation": "faible",
            "points_attention": [f"Évaluation indisponible : {message}"],
            "points_positifs": [],
            "resume_quartier": "L'évaluation du quartier n'a pas pu être effectuée.",
            "erreur": message,
        }
