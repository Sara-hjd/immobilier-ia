from typing import Any

from loguru import logger

from app.agents.base import AgentError, BaseAgent
from app.models.bien import Bien


# ── Résultat attendu (contrat de sortie) ──────────────────────────────────────
# {
#   "travaux_detectes": ["...", "..."],
#   "travaux_urgents": ["...", "..."],
#   "cout_estime_min": 15000,
#   "cout_estime_max": 30000,
#   "gain_valeur_estime": 25000,
#   "roi_travaux_pct": 66.7,
#   "dpe_actuel": "F",
#   "dpe_apres_travaux": "C",
#   "priorites": [{"travaux": "...", "cout": 5000, "impact": "fort"}],
#   "resume": "..."
# }


SYSTEM_PROMPT = """Tu es un expert en rénovation immobilière et en estimation de travaux au Maroc.
Tu connais les coûts de la main d'œuvre et des matériaux au Maroc (moins élevés qu'en Europe).
Tous les montants sont en Dirham marocain (DH). Exemple : carrelage ~150-300 DH/m², peinture ~80-150 DH/m²,
plomberie ~200-500 DH/heure, électricité ~150-400 DH/heure.
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ni après, sans bloc markdown."""

USER_PROMPT_TEMPLATE = """Analyse les besoins en rénovation de ce bien immobilier marocain et retourne un JSON précis.

BIEN À ANALYSER :
- Type : {type_bien}
- Ville / Quartier : {ville}
- Surface : {surface} m²
- Année construction : {annee_construction}
- Étage : {etage} | Ascenseur : {ascenseur}
- Prix affiché : {prix} DH
- Pièces : {nb_pieces} | Chambres : {nb_chambres} | SDB : {nb_sdb}
- Parking : {parking} | Terrasse : {terrasse} | Jardin : {jardin}
- Description : {description}

CONTEXTE :
{contexte}

Prend en compte :
- L'année de construction pour estimer l'état des installations (plomberie, électricité, carrelage)
- Le type de bien : les riads nécessitent souvent une restauration spécifique
- La surface pour calibrer les coûts en DH (main d'œuvre moins chère qu'en Europe)
- La ville : Casablanca/Marrakech = plus cher que les villes secondaires
- Les villas et riads peuvent nécessiter des travaux de piscine, jardin, façade

Retourne EXACTEMENT ce JSON (sans aucun texte autour) :
{{
  "travaux_detectes": ["liste de tous les travaux probables"],
  "travaux_urgents": ["travaux prioritaires ou obligatoires (ex: mise aux normes électriques, plomberie)"],
  "cout_estime_min": <entier en DH, estimation basse>,
  "cout_estime_max": <entier en DH, estimation haute>,
  "gain_valeur_estime": <entier en DH, plus-value estimée après travaux>,
  "roi_travaux_pct": <décimal, retour sur investissement = gain / cout_moyen * 100>,
  "priorites": [
    {{"travaux": "nom du travail", "cout_estime": <entier en DH>, "impact": "fort" ou "moyen" ou "faible"}}
  ],
  "resume": "synthèse en 2-3 phrases des travaux et de leur rentabilité dans le contexte marocain"
}}"""


class AgentRenovation(BaseAgent):
    """
    Agent 3/4 du pipeline IMMO-AI.
    Rôle : détection des travaux nécessaires, estimation des coûts,
    calcul du gain de valeur potentiel et du ROI rénovation.
    """

    async def analyser(self, bien: Bien, contexte: str = "") -> dict[str, Any]:
        """
        Analyse les besoins en rénovation d'un bien.

        Args:
            bien: objet SQLAlchemy Bien à analyser
            contexte: infos complémentaires (résultat AgentAnalyse, état décrit, etc.)

        Returns:
            dict avec les clés : travaux_detectes, travaux_urgents, cout_estime_min/max,
            gain_valeur_estime, roi_travaux_pct, dpe_actuel/apres, priorites, resume
        """
        logger.info(
            f"[AgentRenovation] démarrage bien id={bien.id} — "
            f"{bien.type_bien} {bien.ville} ({bien.annee_construction or '?'})"
        )

        user_prompt = USER_PROMPT_TEMPLATE.format(
            type_bien=bien.type_bien or "Non renseigné",
            ville=bien.ville or "Non renseigné",
            surface=bien.surface or "Non renseigné",
            annee_construction=bien.annee_construction or "Non renseigné",
            etage=bien.etage if bien.etage is not None else "Non renseigné",
            ascenseur="Oui" if bien.ascenseur else "Non",
            prix=f"{bien.prix:,.0f}" if bien.prix else "Non renseigné",
            nb_pieces=bien.nb_pieces or "Non renseigné",
            nb_chambres=bien.nb_chambres or "Non renseigné",
            nb_sdb=bien.nb_sdb or "Non renseigné",
            parking="Oui" if bien.parking else "Non",
            terrasse="Oui" if bien.terrasse else "Non",
            jardin="Oui" if bien.jardin else "Non",
            description=bien.description[:500] if bien.description else "Aucune description",
            contexte=contexte if contexte else "Marché immobilier marocain — pas de données supplémentaires.",
        )

        try:
            reponse_brute = await self._call_groq(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.2,
                max_tokens=1500,
            )
        except AgentError as e:
            logger.error(f"[AgentRenovation] échec appel LLM bien id={bien.id} : {e}")
            return self._resultat_erreur(str(e))

        resultat = self._nettoyer_json(reponse_brute)
        resultat = self._valider_et_normaliser(resultat, bien)

        logger.info(
            f"[AgentRenovation] terminé bien id={bien.id} — "
            f"coût={resultat.get('cout_estime_min')}–{resultat.get('cout_estime_max')}€ | "
            f"ROI={resultat.get('roi_travaux_pct')}%"
        )
        return resultat

    def _valider_et_normaliser(
        self, resultat: dict[str, Any], bien: Bien
    ) -> dict[str, Any]:
        """
        Valide toutes les clés, calcule le ROI si absent,
        normalise les types numériques et les listes.
        """
        valeurs_defaut: dict[str, Any] = {
            "travaux_detectes": [],
            "travaux_urgents": [],
            "cout_estime_min": 0,
            "cout_estime_max": 0,
            "gain_valeur_estime": 0,
            "roi_travaux_pct": 0.0,
            "dpe_actuel": bien.dpe or "Non renseigné",
            "dpe_apres_travaux": bien.dpe or "Non renseigné",
            "priorites": [],
            "resume": f"Analyse rénovation pour un bien à {bien.ville}.",
        }

        for cle, defaut in valeurs_defaut.items():
            if cle not in resultat or resultat[cle] is None:
                logger.warning(
                    f"[AgentRenovation] clé '{cle}' absente/null — valeur par défaut appliquée"
                )
                resultat[cle] = defaut

        # Convertit les montants en entiers
        for cle in ("cout_estime_min", "cout_estime_max", "gain_valeur_estime"):
            try:
                resultat[cle] = int(float(resultat[cle]))
            except (ValueError, TypeError):
                resultat[cle] = 0

        # Calcul automatique du ROI si LLM l'a omis
        try:
            cout_moyen = (resultat["cout_estime_min"] + resultat["cout_estime_max"]) / 2
            gain = resultat["gain_valeur_estime"]
            if cout_moyen > 0 and gain > 0:
                resultat["roi_travaux_pct"] = round((gain / cout_moyen) * 100, 1)
        except (ValueError, TypeError, ZeroDivisionError):
            pass

        # Garantit que les listes sont bien des listes
        for cle in ("travaux_detectes", "travaux_urgents", "priorites"):
            if not isinstance(resultat[cle], list):
                resultat[cle] = []

        # Valide le format de chaque priorité
        priorites_valides = []
        for p in resultat["priorites"]:
            if isinstance(p, dict) and "travaux" in p:
                p.setdefault("cout_estime", 0)
                p.setdefault("impact", "moyen")
                priorites_valides.append(p)
        resultat["priorites"] = priorites_valides

        return resultat

    @staticmethod
    def _resultat_erreur(message: str) -> dict[str, Any]:
        return {
            "travaux_detectes": [],
            "travaux_urgents": [],
            "cout_estime_min": 0,
            "cout_estime_max": 0,
            "gain_valeur_estime": 0,
            "roi_travaux_pct": 0.0,
            "dpe_actuel": "Non renseigné",
            "dpe_apres_travaux": "Non renseigné",
            "priorites": [],
            "resume": "L'analyse rénovation n'a pas pu être effectuée.",
            "erreur": message,
        }
