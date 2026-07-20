from typing import Any

from loguru import logger
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentError, BaseAgent
from app.models.bien import Bien


# ── Résultat attendu (contrat de sortie) ──────────────────────────────────────
# {
#   "loyer_estime": 1400,
#   "rendement_brut_pct": 3.73,
#   "rendement_net_pct": 2.8,
#   "cashflow_mensuel": -120,
#   "cashflow_annuel": -1440,
#   "tri_5ans": 4.2,
#   "duree_remboursement_ans": 22,
#   "vacance_locative_pct": 5.0,
#   "charges_annuelles_estimees": 3200,
#   "fiscalite_recommandee": "LMNP" | "nu" | "SCI" | "...",
#   "verdict": "bon" | "moyen" | "mauvais",
#   "resume": "..."
# }


SYSTEM_PROMPT = """Tu es un expert en investissement immobilier locatif au Maroc.
Tu calcules la rentabilité réelle des biens marocains en Dirham (DH), en prenant en compte
la fiscalité marocaine (IR revenus fonciers, TVA, taxe urbaine, taxe de services communaux),
la vacance locative, les charges de copropriété, le crédit immobilier marocain (~5-6%).
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ni après, sans bloc markdown."""

USER_PROMPT_TEMPLATE = """Calcule la rentabilité locative de ce bien immobilier marocain et retourne un JSON précis.

BIEN À ANALYSER :
- Type : {type_bien} | Meublé : {meuble}
- Ville / Quartier : {ville}
- Prix d'achat affiché : {prix} DH
- Surface : {surface} m²
- Pièces : {nb_pieces} | Chambres : {nb_chambres}
- Charges copropriété : {charges} DH/mois
- Année construction : {annee_construction}
- Parking : {parking} | Piscine : {piscine}

DONNÉES RÉNOVATION (si disponibles) :
{contexte_renovation}

CONTEXTE MARCHÉ LOCATIF MAROCAIN :
{contexte}

RENDEMENTS MOYENS PAR VILLE (données IMMO-AI) :
{comparaison_villes_txt}

Hypothèses de calcul à utiliser (contexte marocain) :
- Apport : 20% du prix d'achat
- Taux crédit immobilier Maroc : 5.5% sur 20 ans (taux moyen 2024)
- Frais d'acquisition (CRI + notaire + enregistrement) : ~6% du prix
- Vacance locative : 5-8% selon la ville (Casablanca/Rabat = 5%, villes secondaires = 8%)
- Charges propriétaire : taxe urbaine + taxe de services communaux + charges copro + syndic
- Fiscalité : IR sur revenus fonciers Maroc (taux progressif, ab.40% charges réelles, ou forfait 40%)
- Pas de LMNP ni Pinel au Maroc : penser au régime réel ou forfaitaire marocain

Génère les 3 scénarios avec ces hypothèses EXACTES :
- pessimiste : loyer -15%, vacance 15%, charges +10% vs scénario réaliste
- realiste   : hypothèses standard ci-dessus (scénario central)
- optimiste  : loyer +10%, vacance 3%, charges inchangées vs scénario réaliste

Retourne EXACTEMENT ce JSON (sans aucun texte autour) :
{{
  "loyer_estime": <entier, loyer mensuel estimé en DH — scénario réaliste>,
  "rendement_brut_pct": <décimal, loyer annuel / prix achat * 100>,
  "rendement_net_pct": <décimal, après charges, fiscalité et vacance>,
  "cashflow_mensuel": <entier en DH, peut être négatif>,
  "cashflow_annuel": <entier en DH, cashflow_mensuel * 12>,
  "tri_5ans": <décimal, taux de rendement interne estimé sur 5 ans>,
  "duree_remboursement_ans": <entier, durée pour rembourser via les loyers>,
  "vacance_locative_pct": <décimal, taux de vacance estimé selon la ville marocaine>,
  "charges_annuelles_estimees": <entier en DH, total charges annuelles propriétaire>,
  "fiscalite_recommandee": "régime réel IR" ou "forfait 40% IR" ou "SCI transparente" selon le cas,
  "verdict": "bon" ou "moyen" ou "mauvais",
  "resume": "synthèse en 2-3 phrases de la rentabilité dans le contexte marocain",
  "scenarios": {{
    "pessimiste": {{"loyer_estime": <entier>, "rendement_brut_pct": <décimal>, "rendement_net_pct": <décimal>, "cashflow_mensuel": <entier>, "cashflow_annuel": <entier>, "verdict": "bon" ou "moyen" ou "mauvais"}},
    "realiste":   {{"loyer_estime": <entier>, "rendement_brut_pct": <décimal>, "rendement_net_pct": <décimal>, "cashflow_mensuel": <entier>, "cashflow_annuel": <entier>, "verdict": "bon" ou "moyen" ou "mauvais"}},
    "optimiste":  {{"loyer_estime": <entier>, "rendement_brut_pct": <décimal>, "rendement_net_pct": <décimal>, "cashflow_mensuel": <entier>, "cashflow_annuel": <entier>, "verdict": "bon" ou "moyen" ou "mauvais"}}
  }}
}}"""


class AgentRentabilite(BaseAgent):
    """
    Agent 4/4 du pipeline IMMO-AI.
    Rôle : calcul complet de la rentabilité locative — rendement brut/net,
    cashflow mensuel, TRI, durée de remboursement, régime fiscal optimal.
    """

    async def analyser(
        self,
        bien: Bien,
        contexte: str = "",
        contexte_renovation: str = "",
        db: AsyncSession | None = None,
    ) -> dict[str, Any]:
        """
        Calcule la rentabilité d'un bien en 3 scénarios (pessimiste/réaliste/optimiste).

        Args:
            bien: objet SQLAlchemy Bien à analyser
            contexte: données marché locatif (loyers moyens du secteur, tension locative)
            contexte_renovation: résultat AgentRenovation pour intégrer les coûts travaux
            db: session async SQLAlchemy (optionnel — si fourni, enrichit avec
                la comparaison des rendements par ville depuis la base d'analyses)

        Returns:
            dict avec les clés : loyer_estime, rendement_brut/net, cashflow,
            tri_5ans, duree_remboursement, charges, fiscalite, verdict, resume,
            scenarios (3 scénarios), comparaison_villes
        """
        logger.info(
            f"[AgentRentabilite] démarrage bien id={bien.id} — "
            f"{bien.type_bien} {bien.ville} {bien.prix or '?'} DH"
        )

        # Récupération comparaison villes depuis analyses existantes
        comparaison_villes: dict[str, float] = {}
        if db is not None:
            comparaison_villes = await self._recuperer_comparaison_villes(db)

        user_prompt = USER_PROMPT_TEMPLATE.format(
            type_bien=bien.type_bien or "Non renseigné",
            meuble="Oui" if bien.meuble else "Non",
            ville=bien.ville or "Non renseigné",
            prix=f"{bien.prix:,.0f}" if bien.prix else "Non renseigné",
            surface=bien.surface or "Non renseigné",
            nb_pieces=bien.nb_pieces or "Non renseigné",
            nb_chambres=bien.nb_chambres or "Non renseigné",
            charges=f"{bien.charges:.0f}" if bien.charges else "Non renseigné",
            annee_construction=bien.annee_construction or "Non renseigné",
            parking="Oui" if bien.parking else "Non",
            piscine="Oui" if getattr(bien, 'piscine', False) else "Non",
            contexte_renovation=contexte_renovation if contexte_renovation else "Non disponible.",
            contexte=contexte if contexte else "Marché locatif marocain — pas de données supplémentaires.",
            comparaison_villes_txt=self._formater_comparaison_villes(comparaison_villes),
        )

        try:
            reponse_brute = await self._call_groq(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.1,
                max_tokens=2000,
            )
        except AgentError as e:
            logger.error(
                f"[AgentRentabilite] échec appel LLM bien id={bien.id} : {e}"
            )
            return self._resultat_erreur(str(e))

        resultat = self._nettoyer_json(reponse_brute)
        resultat = self._valider_et_normaliser(resultat, bien)

        # Injecté après normalisation (donnée déterministe, pas LLM)
        resultat["comparaison_villes"] = comparaison_villes

        logger.info(
            f"[AgentRentabilite] terminé bien id={bien.id} — "
            f"rendement_net={resultat.get('rendement_net_pct')}% | "
            f"cashflow={resultat.get('cashflow_mensuel')} DH/mois | "
            f"verdict={resultat.get('verdict')} | "
            f"scénarios={'oui' if resultat.get('scenarios') else 'non'}"
        )
        return resultat

    def _valider_et_normaliser(
        self, resultat: dict[str, Any], bien: Bien
    ) -> dict[str, Any]:
        """
        Valide les clés, calcule rendement brut si absent,
        détermine le verdict automatiquement si LLM l'a omis.
        """
        valeurs_defaut: dict[str, Any] = {
            "loyer_estime": 0,
            "rendement_brut_pct": 0.0,
            "rendement_net_pct": 0.0,
            "cashflow_mensuel": 0,
            "cashflow_annuel": 0,
            "tri_5ans": 0.0,
            "duree_remboursement_ans": 0,
            "vacance_locative_pct": 5.0,
            "charges_annuelles_estimees": 0,
            "fiscalite_recommandee": "forfait 40% IR",
            "verdict": "moyen",
            "resume": f"Analyse de rentabilité pour un bien à {bien.ville}.",
            "scenarios": None,
            "comparaison_villes": {},
        }

        for cle, defaut in valeurs_defaut.items():
            if cle not in resultat or resultat[cle] is None:
                logger.warning(
                    f"[AgentRentabilite] clé '{cle}' absente/null — valeur par défaut appliquée"
                )
                resultat[cle] = defaut

        # Calcul automatique du rendement brut si loyer et prix connus
        try:
            loyer = float(resultat["loyer_estime"])
            if bien.prix and bien.prix > 0 and loyer > 0:
                rendement_brut = (loyer * 12 / bien.prix) * 100
                resultat["rendement_brut_pct"] = round(rendement_brut, 2)
        except (ValueError, TypeError):
            pass

        # Calcul automatique du cashflow annuel
        try:
            resultat["cashflow_annuel"] = int(float(resultat["cashflow_mensuel"])) * 12
        except (ValueError, TypeError):
            pass

        # Verdict automatique basé sur le rendement net si LLM retourne valeur invalide
        verdicts_valides = {"bon", "moyen", "mauvais"}
        if resultat["verdict"] not in verdicts_valides:
            try:
                rnet = float(resultat["rendement_net_pct"])
                if rnet >= 5.0:
                    resultat["verdict"] = "bon"
                elif rnet >= 3.0:
                    resultat["verdict"] = "moyen"
                else:
                    resultat["verdict"] = "mauvais"
            except (ValueError, TypeError):
                resultat["verdict"] = "moyen"

        # Convertit les montants en types corrects
        for cle in ("loyer_estime", "cashflow_mensuel", "cashflow_annuel",
                    "duree_remboursement_ans", "charges_annuelles_estimees"):
            try:
                resultat[cle] = int(float(resultat[cle]))
            except (ValueError, TypeError):
                resultat[cle] = 0

        for cle in ("rendement_brut_pct", "rendement_net_pct",
                    "tri_5ans", "vacance_locative_pct"):
            try:
                resultat[cle] = round(float(resultat[cle]), 2)
            except (ValueError, TypeError):
                resultat[cle] = 0.0

        # Normalisation des 3 scénarios
        if isinstance(resultat.get("scenarios"), dict):
            resultat["scenarios"] = self._normaliser_scenarios(resultat["scenarios"])
        else:
            resultat["scenarios"] = None

        return resultat

    @staticmethod
    def _resultat_erreur(message: str) -> dict[str, Any]:
        return {
            "loyer_estime": 0,
            "rendement_brut_pct": 0.0,
            "rendement_net_pct": 0.0,
            "cashflow_mensuel": 0,
            "cashflow_annuel": 0,
            "tri_5ans": 0.0,
            "duree_remboursement_ans": 0,
            "vacance_locative_pct": 5.0,
            "charges_annuelles_estimees": 0,
            "fiscalite_recommandee": "Non disponible (erreur)",
            "verdict": "mauvais",
            "resume": "L'analyse de rentabilité n'a pas pu être effectuée.",
            "scenarios": None,
            "comparaison_villes": {},
            "erreur": message,
        }

    # ── Comparaison villes depuis analyses existantes ────────────────────────
    async def _recuperer_comparaison_villes(
        self, db: AsyncSession
    ) -> dict[str, float]:
        """
        Requête SQL pour calculer le rendement_net_pct moyen par ville
        depuis les analyses existantes (colonne JSON resultat_rentabilite).
        Retourne un dict {ville: rendement_moyen} ou {} si aucune analyse.
        """
        try:
            stmt = text("""
                SELECT
                    SPLIT_PART(b.ville, ',', 1) AS ville_clean,
                    ROUND(
                        AVG((a.resultat_rentabilite->>'rendement_net_pct')::float)::numeric,
                        2
                    ) AS rendement_moyen,
                    COUNT(*) AS nb
                FROM analyses a
                JOIN biens b ON a.bien_id = b.id
                WHERE
                    a.resultat_rentabilite IS NOT NULL
                    AND a.statut = 'termin\u00e9'
                    AND a.resultat_rentabilite->>'rendement_net_pct' IS NOT NULL
                GROUP BY ville_clean
                HAVING COUNT(*) >= 1
                ORDER BY rendement_moyen DESC
                LIMIT 15
            """)
            rows = (await db.execute(stmt)).fetchall()
            return {
                r.ville_clean.strip().lower(): float(r.rendement_moyen)
                for r in rows
                if r.rendement_moyen is not None
            }
        except Exception as e:
            logger.warning(f"[AgentRentabilite] comparaison villes indisponible : {e}")
            return {}

    @staticmethod
    def _formater_comparaison_villes(comparaison: dict[str, float]) -> str:
        """Formate la comparaison villes en texte lisible pour le prompt."""
        if not comparaison:
            return "Aucune donnée de comparaison disponible (premières analyses en cours)."
        lignes = [
            f"- {ville.capitalize()} : {rdt:.1f}% rendement net moyen"
            for ville, rdt in comparaison.items()
        ]
        return "\n".join(lignes)

    @staticmethod
    def _normaliser_scenarios(scenarios: dict[str, Any]) -> dict[str, Any]:
        """
        Normalise les 3 scénarios retournés par le LLM.
        Garantit que chaque scénario possède toutes les clés attendues.
        """
        cles_scenario = {
            "loyer_estime": 0,
            "rendement_brut_pct": 0.0,
            "rendement_net_pct": 0.0,
            "cashflow_mensuel": 0,
            "cashflow_annuel": 0,
            "verdict": "moyen",
        }
        verdicts_valides = {"bon", "moyen", "mauvais"}
        resultat: dict[str, Any] = {}

        for nom in ("pessimiste", "realiste", "optimiste"):
            sc = scenarios.get(nom) or {}
            sc_clean: dict[str, Any] = {}
            for cle, defaut in cles_scenario.items():
                try:
                    valeur = sc.get(cle, defaut)
                    if cle in ("loyer_estime", "cashflow_mensuel", "cashflow_annuel"):
                        sc_clean[cle] = int(float(valeur))
                    elif cle == "verdict":
                        sc_clean[cle] = str(valeur) if str(valeur) in verdicts_valides else "moyen"
                    else:
                        sc_clean[cle] = round(float(valeur), 2)
                except (ValueError, TypeError):
                    sc_clean[cle] = defaut
            resultat[nom] = sc_clean

        return resultat
