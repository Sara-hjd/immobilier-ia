from typing import Any

from loguru import logger
from sqlalchemy import func as sqlfunc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentError, BaseAgent
from app.models.bien import Bien


# ── Résultat attendu (contrat de sortie) ──────────────────────────────────────
# {
#   "points_forts": ["...", "..."],
#   "points_faibles": ["...", "..."],
#   "conformite_annonce": "conforme" | "douteuse" | "trompeuse",
#   "alertes": ["...", "..."],
#   "score_qualite": 7.5,
#   "resume": "..."
# }


SYSTEM_PROMPT = """Tu es un expert immobilier marocain spécialisé dans l'analyse critique d'annonces.
Tu connais parfaitement le marché immobilier du Maroc : Casablanca, Rabat, Marrakech, Fès, Tanger, Agadir et toutes les autres villes.
Tu analyses les biens avec rigueur en tenant compte du contexte marocain (prix en DH, quartiers, standing).
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ni après.
Ne mets jamais de bloc markdown (```json). Juste le JSON brut."""

USER_PROMPT_TEMPLATE = """Analyse ce bien immobilier marocain et retourne un JSON avec exactement ces clés :

BIEN À ANALYSER :
- Titre : {titre}
- Type : {type_bien} ({type_transaction})
- Ville / Quartier : {ville}
- Prix : {prix} DH
- Surface : {surface} m²
- Prix/m² : {prix_m2} DH/m²
- Pièces : {nb_pieces} | Chambres : {nb_chambres}
- Étage : {etage}
- Année construction : {annee_construction}
- Ascenseur : {ascenseur} | Parking : {parking} | Balcon : {balcon}
- Terrasse : {terrasse} | Jardin : {jardin} | Piscine : {piscine}
- Meublé : {meuble} | Gardien : {securite}
- Description : {description}

CONTEXTE MARCHÉ MAROCAIN :
{contexte}

STATISTIQUES RÉELLES (base IMMO-AI — biens similaires en base) :
{stats_marche}

Retourne EXACTEMENT ce JSON (sans aucun texte autour) :
{{
  "points_forts": ["liste des atouts du bien, minimum 2"],
  "points_faibles": ["liste des défauts ou risques, minimum 2"],
  "conformite_annonce": "conforme" ou "douteuse" ou "trompeuse",
  "alertes": ["alertes importantes si prix anormal, surface suspecte, quartier risqué, etc."],
  "score_qualite": <nombre décimal entre 0 et 10>,
  "indice_tension_marche": <float 0-10 : >500 annonces similaires=fort(8-10), 200-500=moyen(5-7), <200=faible(0-4)>,
  "comparaison_marche": "ex: Ce bien est 12% au-dessus de la moyenne du marché casablancais",
  "resume": "synthèse en 2-3 phrases du bien et de sa qualité sur le marché marocain"
}}"""


class AgentAnalyse(BaseAgent):
    """
    Agent 1/4 du pipeline IMMO-AI.
    Rôle : analyse qualitative du bien — points forts/faibles,
    conformité de l'annonce, alertes, score qualité.
    """

    async def analyser(
        self, bien: Bien, contexte: str = "", db: AsyncSession | None = None
    ) -> dict[str, Any]:
        """
        Analyse un bien et retourne un dict structuré.

        Args:
            bien: objet SQLAlchemy Bien à analyser
            contexte: données marché optionnelles
            db: session async SQLAlchemy (optionnel — si fourni, enrichit le contexte
                avec les stats réelles de la base de données)

        Returns:
            dict avec les clés : points_forts, points_faibles,
            conformite_annonce, alertes, score_qualite,
            indice_tension_marche, comparaison_marche, resume
        """
        logger.info(f"[AgentAnalyse] démarrage analyse bien id={bien.id} — {bien.ville}")

        # Récupération des stats marché depuis la BDD si session disponible
        stats: dict[str, Any] = {}
        if db is not None:
            stats = await self._recuperer_stats_marche(bien, db)

        user_prompt = USER_PROMPT_TEMPLATE.format(
            titre=bien.titre or "Non renseigné",
            type_bien=bien.type_bien or "Non renseigné",
            type_transaction=bien.type_transaction or "vente",
            ville=bien.ville or "Non renseigné",
            prix=f"{bien.prix:,.0f}" if bien.prix else "Non renseigné",
            surface=bien.surface or "Non renseigné",
            prix_m2=f"{bien.prix_m2:,.0f}" if bien.prix_m2 else "Non calculé",
            nb_pieces=bien.nb_pieces or "Non renseigné",
            nb_chambres=bien.nb_chambres or "Non renseigné",
            etage=bien.etage if bien.etage is not None else "Non renseigné",
            annee_construction=bien.annee_construction or "Non renseigné",
            ascenseur="Oui" if bien.ascenseur else "Non",
            parking="Oui" if bien.parking else "Non",
            balcon="Oui" if bien.balcon else "Non",
            terrasse="Oui" if bien.terrasse else "Non",
            jardin="Oui" if bien.jardin else "Non",
            piscine="Oui" if getattr(bien, 'piscine', False) else "Non",
            securite="Oui" if getattr(bien, 'securite', False) else "Non",
            meuble="Oui" if bien.meuble else "Non",
            description=bien.description[:500] if bien.description else "Aucune description",
            contexte=contexte if contexte else "Marché immobilier marocain — pas de données de contexte supplémentaires.",
            stats_marche=self._formater_stats_prompt(stats, bien),
        )

        try:
            reponse_brute = await self._call_groq(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.2,
                max_tokens=1024,
            )
        except AgentError as e:
            logger.error(f"[AgentAnalyse] échec appel LLM bien id={bien.id} : {e}")
            return self._resultat_erreur(str(e))

        resultat = self._nettoyer_json(reponse_brute)

        # Validation et normalisation du résultat
        resultat = self._valider_et_normaliser(resultat, bien)

        # Calcul déterministe des champs marché (override la valeur LLM)
        nb_annonces = stats.get("nb_annonces", 0)
        resultat["indice_tension_marche"] = self._calculer_indice_tension(nb_annonces)
        resultat["comparaison_marche"] = self._calculer_comparaison_marche(bien, stats)

        logger.info(
            f"[AgentAnalyse] terminé bien id={bien.id} — "
            f"score={resultat.get('score_qualite')} | "
            f"conformité={resultat.get('conformite_annonce')} | "
            f"tension={resultat.get('indice_tension_marche')}"
        )
        return resultat

    # ── Requête stats marché ──────────────────────────────────────────────────
    async def _recuperer_stats_marche(
        self, bien: Bien, db: AsyncSession
    ) -> dict[str, Any]:
        """Requête SQL pour récupérer les stats des biens similaires en base."""
        ville_base = (
            bien.ville.split(",")[0].split()[0] if bien.ville else ""
        )
        try:
            stmt = select(
                sqlfunc.count(Bien.id).label("nb_annonces"),
                sqlfunc.avg(Bien.prix).label("prix_moyen"),
                sqlfunc.avg(Bien.prix_m2).label("prix_m2_moyen"),
                sqlfunc.min(Bien.prix).label("prix_min"),
                sqlfunc.max(Bien.prix).label("prix_max"),
            ).where(
                Bien.ville.ilike(f"%{ville_base}%"),
                Bien.type_bien == bien.type_bien,
                Bien.type_transaction == bien.type_transaction,
                Bien.prix.isnot(None),
                Bien.id != bien.id,
            )
            row = (await db.execute(stmt)).fetchone()

            # Médiane via percentile_cont (PostgreSQL)
            stmt_med = select(
                sqlfunc.percentile_cont(0.5)
                .within_group(Bien.prix.asc())
                .label("prix_median")
            ).where(
                Bien.ville.ilike(f"%{ville_base}%"),
                Bien.type_bien == bien.type_bien,
                Bien.type_transaction == bien.type_transaction,
                Bien.prix.isnot(None),
                Bien.id != bien.id,
            )
            row_med = (await db.execute(stmt_med)).fetchone()

            return {
                "nb_annonces": int(row.nb_annonces) if row and row.nb_annonces else 0,
                "prix_moyen": round(float(row.prix_moyen)) if row and row.prix_moyen else None,
                "prix_median": round(float(row_med.prix_median)) if row_med and row_med.prix_median else None,
                "prix_m2_moyen": round(float(row.prix_m2_moyen)) if row and row.prix_m2_moyen else None,
                "prix_min": round(float(row.prix_min)) if row and row.prix_min else None,
                "prix_max": round(float(row.prix_max)) if row and row.prix_max else None,
            }
        except Exception as e:
            logger.warning(f"[AgentAnalyse] stats marché indisponibles : {e}")
            return {}

    def _formater_stats_prompt(self, stats: dict[str, Any], bien: Bien) -> str:
        """Formate les stats marché en texte lisible pour le prompt LLM."""
        if not stats or not stats.get("nb_annonces"):
            return "Aucune donnée comparative disponible en base pour cette ville/type."

        lignes = [
            f"- Annonces similaires ({bien.type_bien} / {bien.type_transaction}) "
            f"en base : {stats['nb_annonces']}",
        ]
        if stats.get("prix_moyen"):
            lignes.append(f"- Prix moyen observé : {stats['prix_moyen']:,} DH")
        if stats.get("prix_median"):
            lignes.append(f"- Prix médian observé : {stats['prix_median']:,} DH")
        if stats.get("prix_m2_moyen"):
            lignes.append(f"- Prix/m² moyen : {stats['prix_m2_moyen']:,} DH/m²")
        if stats.get("prix_min") and stats.get("prix_max"):
            lignes.append(
                f"- Fourchette de marché : {stats['prix_min']:,} DH → {stats['prix_max']:,} DH"
            )
        return "\n".join(lignes)

    def _calculer_indice_tension(self, nb_annonces: int) -> float:
        """Calcule l'indice de tension marché (0-10) depuis le nb d'annonces."""
        if nb_annonces >= 500:
            return round(min(10.0, 8.0 + (nb_annonces - 500) / 500), 1)
        if nb_annonces >= 200:
            return round(5.0 + (nb_annonces - 200) / 100, 1)
        return round(min(4.0, nb_annonces / 50), 1)

    def _calculer_comparaison_marche(self, bien: Bien, stats: dict[str, Any]) -> str:
        """Calcule l'écart entre le prix du bien et la moyenne du marché."""
        if not bien.prix or not stats.get("prix_moyen"):
            return "Comparaison impossible — données insuffisantes."

        ecart_pct = (bien.prix - stats["prix_moyen"]) / stats["prix_moyen"] * 100
        ville_base = bien.ville.split(",")[0] if "," in (bien.ville or "") else (bien.ville or "cette ville")

        if abs(ecart_pct) < 3:
            return (
                f"Ce bien est dans la moyenne du marché de {ville_base} "
                f"({stats['prix_moyen']:,} DH en moyenne)."
            )
        if ecart_pct > 0:
            return (
                f"Ce bien est {ecart_pct:.1f}% au-dessus de la moyenne du marché "
                f"de {ville_base} ({stats['prix_moyen']:,} DH en moyenne)."
            )
        return (
            f"Ce bien est {abs(ecart_pct):.1f}% en-dessous de la moyenne du marché "
            f"de {ville_base} ({stats['prix_moyen']:,} DH en moyenne) — "
            f"potentielle bonne affaire."
        )

    def _valider_et_normaliser(
        self, resultat: dict[str, Any], bien: Bien
    ) -> dict[str, Any]:
        """
        Vérifie que toutes les clés attendues sont présentes.
        Fournit des valeurs par défaut si le LLM a omis des champs.
        """
        valeurs_defaut: dict[str, Any] = {
            "points_forts": [],
            "points_faibles": [],
            "conformite_annonce": "douteuse",
            "alertes": [],
            "score_qualite": 5.0,
            "indice_tension_marche": 0.0,
            "comparaison_marche": "Données insuffisantes.",
            "resume": f"Analyse du bien situé à {bien.ville}.",
        }

        for cle, defaut in valeurs_defaut.items():
            if cle not in resultat or resultat[cle] is None:
                logger.warning(
                    f"[AgentAnalyse] clé '{cle}' absente/null de la réponse LLM — "
                    f"valeur par défaut appliquée"
                )
                resultat[cle] = defaut

        # Borne le score entre 0 et 10
        try:
            score = float(resultat["score_qualite"])
            resultat["score_qualite"] = round(max(0.0, min(10.0, score)), 1)
        except (ValueError, TypeError):
            resultat["score_qualite"] = 5.0

        # Garantit que les listes sont bien des listes
        for cle in ("points_forts", "points_faibles", "alertes"):
            if not isinstance(resultat[cle], list):
                resultat[cle] = [str(resultat[cle])]

        return resultat

    @staticmethod
    def _resultat_erreur(message: str) -> dict[str, Any]:
        """Retourne un résultat d'erreur structuré si le LLM est inaccessible."""
        return {
            "points_forts": [],
            "points_faibles": [],
            "conformite_annonce": "douteuse",
            "alertes": [f"Analyse indisponible : {message}"],
            "score_qualite": 0.0,
            "indice_tension_marche": 0.0,
            "comparaison_marche": "Analyse indisponible.",
            "resume": "L'analyse n'a pas pu être effectuée suite à une erreur technique.",
            "erreur": message,
        }
