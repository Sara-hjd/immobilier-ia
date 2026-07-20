from typing import Any

from loguru import logger
from sqlalchemy import and_, func as sqlfunc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentError, BaseAgent
from app.models.bien import Bien


# ── Résultat attendu (contrat de sortie) ──────────────────────────────────────
# {
#   "prix_estime": 420000,
#   "fourchette_basse": 390000,
#   "fourchette_haute": 450000,
#   "prix_m2_estime": 6461,
#   "ecart_annonce_pct": -6.7,
#   "tendance_marche": "stable" | "hausse" | "baisse",
#   "methode": "...",
#   "fiabilite": 0.82,
#   "resume": "..."
# }


SYSTEM_PROMPT = """Tu es un expert en estimation immobilière au Maroc avec 20 ans d'expérience.
Tu connais les prix du marché dans toutes les villes marocaines : Casablanca (Anfa, Ain Diab, Hay Riad, Sidi Maarouf...),
Rabat, Marrakech (Guéliz, Palmeraie, Hivernage...), Fès, Tanger, Agadir, et les villes secondaires.
Tous les prix sont en Dirham marocain (DH).
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ni après, sans bloc markdown."""

USER_PROMPT_TEMPLATE = """Estime la valeur marchande de ce bien immobilier marocain et retourne un JSON précis.

BIEN À ESTIMER :
- Type : {type_bien} ({type_transaction})
- Ville / Quartier : {ville}
- Prix affiché : {prix} DH
- Surface : {surface} m² | Prix/m² affiché : {prix_m2} DH/m²
- Pièces : {nb_pieces} | Chambres : {nb_chambres}
- Étage : {etage} | Ascenseur : {ascenseur}
- Année construction : {annee_construction}
- Parking : {parking} | Terrasse : {terrasse} | Jardin : {jardin} | Piscine : {piscine}
- Meublé : {meuble}

CONTEXTE MARCHÉ MAROCAIN :
{contexte}

BIENS COMPARABLES (données réelles IMMO-AI — même ville + même type) :
{stats_comparables}

Retourne EXACTEMENT ce JSON (sans aucun texte autour) :
{{
  "prix_estime": <entier en DH>,
  "fourchette_basse": <entier en DH, estimation basse>,
  "fourchette_haute": <entier en DH, estimation haute>,
  "prix_m2_estime": <entier en DH/m²>,
  "ecart_annonce_pct": <décimal, % d'écart entre prix affiché et estimé, négatif si surévalué>,
  "tendance_marche": "stable" ou "hausse" ou "baisse",
  "methode": "courte explication de la méthode d'estimation utilisée",
  "fiabilite": <décimal entre 0 et 1, niveau de confiance de l'estimation>,
  "nb_biens_comparables": <int, nombre de biens similaires trouvés en base>,
  "position_marche": "sous-évalué" ou "dans la moyenne" ou "sur-évalué",
  "resume": "synthèse en 2-3 phrases de l'estimation et du contexte du marché marocain"
}}"""


class AgentEstimation(BaseAgent):
    """
    Agent 2/4 du pipeline IMMO-AI.
    Rôle : estimation de la valeur marchande du bien — fourchette de prix,
    écart avec l'annonce, tendance marché, niveau de fiabilité.
    """

    async def analyser(
        self, bien: Bien, contexte: str = "", db: AsyncSession | None = None
    ) -> dict[str, Any]:
        """
        Estime la valeur d'un bien et retourne un dict structuré.

        Args:
            bien: objet SQLAlchemy Bien à estimer
            contexte: données marché optionnelles (contexte texte depuis AgentAnalyse)
            db: session async SQLAlchemy (optionnel — si fourni, récupère les biens
                comparables réels pour ancrer l'estimation sur des données concrètes)

        Returns:
            dict avec les clés : prix_estime, fourchette_basse, fourchette_haute,
            prix_m2_estime, ecart_annonce_pct, tendance_marche, methode, fiabilite,
            nb_biens_comparables, position_marche, resume
        """
        logger.info(
            f"[AgentEstimation] démarrage estimation bien id={bien.id} — {bien.ville}"
        )

        # Récupération des biens comparables depuis la BDD si session disponible
        stats: dict[str, Any] = {}
        if db is not None:
            stats = await self._recuperer_biens_comparables(bien, db)

        user_prompt = USER_PROMPT_TEMPLATE.format(
            type_bien=bien.type_bien or "Non renseigné",
            type_transaction=bien.type_transaction or "vente",
            ville=bien.ville or "Non renseigné",
            prix=f"{bien.prix:,.0f}" if bien.prix else "Non renseigné",
            surface=bien.surface or "Non renseigné",
            prix_m2=f"{bien.prix_m2:,.0f}" if bien.prix_m2 else "Non calculé",
            nb_pieces=bien.nb_pieces or "Non renseigné",
            nb_chambres=bien.nb_chambres or "Non renseigné",
            etage=bien.etage if bien.etage is not None else "Non renseigné",
            ascenseur="Oui" if bien.ascenseur else "Non",
            annee_construction=bien.annee_construction or "Non renseigné",
            parking="Oui" if bien.parking else "Non",
            terrasse="Oui" if bien.terrasse else "Non",
            jardin="Oui" if bien.jardin else "Non",
            piscine="Oui" if getattr(bien, 'piscine', False) else "Non",
            meuble="Oui" if bien.meuble else "Non",
            contexte=contexte if contexte else "Marché immobilier marocain — pas de données supplémentaires.",
            stats_comparables=self._formater_stats_comparables(stats, bien),
        )

        try:
            reponse_brute = await self._call_groq(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.1,
                max_tokens=1024,
            )
        except AgentError as e:
            logger.error(
                f"[AgentEstimation] échec appel LLM bien id={bien.id} : {e}"
            )
            return self._resultat_erreur(str(e))

        resultat = self._nettoyer_json(reponse_brute)
        resultat = self._valider_et_normaliser(resultat, bien)

        # Champs déterministes injectés après normalisation (override LLM)
        nb_comparables = stats.get("nb_biens", 0)
        resultat["nb_biens_comparables"] = nb_comparables
        resultat["position_marche"] = self._calculer_position_marche(
            resultat.get("ecart_annonce_pct", 0.0)
        )

        logger.info(
            f"[AgentEstimation] terminé bien id={bien.id} — "
            f"estimé={resultat.get('prix_estime')} DH | "
            f"écart={resultat.get('ecart_annonce_pct')}% | "
            f"position={resultat.get('position_marche')} | "
            f"comparables={nb_comparables}"
        )
        return resultat

    def _valider_et_normaliser(
        self, resultat: dict[str, Any], bien: Bien
    ) -> dict[str, Any]:
        """
        Vérifie les clés, borne les valeurs numériques,
        calcule l'écart annonce/estimation si absent.
        """
        valeurs_defaut: dict[str, Any] = {
            "prix_estime": bien.prix or 0,
            "fourchette_basse": 0,
            "fourchette_haute": 0,
            "prix_m2_estime": bien.prix_m2 or 0,
            "ecart_annonce_pct": 0.0,
            "tendance_marche": "stable",
            "methode": "Estimation basée sur les données disponibles",
            "fiabilite": 0.5,
            "nb_biens_comparables": 0,
            "position_marche": "dans la moyenne",
            "resume": f"Estimation pour un bien situé à {bien.ville}.",
        }

        for cle, defaut in valeurs_defaut.items():
            if cle not in resultat or resultat[cle] is None:
                logger.warning(
                    f"[AgentEstimation] clé '{cle}' absente/null — valeur par défaut appliquée"
                )
                resultat[cle] = defaut

        # Calcul automatique de l'écart si le LLM l'a omis ou si prix connus
        try:
            prix_estime = float(resultat["prix_estime"])
            if bien.prix and bien.prix > 0 and prix_estime > 0:
                ecart = ((bien.prix - prix_estime) / prix_estime) * 100
                resultat["ecart_annonce_pct"] = round(ecart, 1)
        except (ValueError, TypeError):
            pass

        # Borne la fiabilité entre 0 et 1
        try:
            resultat["fiabilite"] = round(
                max(0.0, min(1.0, float(resultat["fiabilite"]))), 2
            )
        except (ValueError, TypeError):
            resultat["fiabilite"] = 0.5

        # Convertit les prix en entiers
        for cle in ("prix_estime", "fourchette_basse", "fourchette_haute", "prix_m2_estime"):
            try:
                resultat[cle] = int(float(resultat[cle]))
            except (ValueError, TypeError):
                resultat[cle] = 0

        return resultat

    @staticmethod
    def _resultat_erreur(message: str) -> dict[str, Any]:
        return {
            "prix_estime": 0,
            "fourchette_basse": 0,
            "fourchette_haute": 0,
            "prix_m2_estime": 0,
            "ecart_annonce_pct": 0.0,
            "tendance_marche": "stable",
            "methode": "Estimation indisponible",
            "fiabilite": 0.0,
            "nb_biens_comparables": 0,
            "position_marche": "dans la moyenne",
            "resume": "L'estimation n'a pas pu être effectuée suite à une erreur technique.",
            "erreur": message,
        }

    # ── Requête biens comparables ───────────────────────────────────────────
    async def _recuperer_biens_comparables(
        self, bien: Bien, db: AsyncSession
    ) -> dict[str, Any]:
        """
        Requête SQL en deux passes :
          1. Même ville + même type + surface ±30 %
          2. Si < 3 résultats : élargit à toute la ville sans filtre surface
        Retourne : nb_biens, prix_moyen, prix_median, prix_m2_moyen, prix_min, prix_max
        """
        ville_base = (
            bien.ville.split(",")[0].split()[0] if bien.ville else ""
        )

        def _colonnes_stats():
            return (
                sqlfunc.count(Bien.id).label("nb_biens"),
                sqlfunc.avg(Bien.prix).label("prix_moyen"),
                sqlfunc.percentile_cont(0.5)
                    .within_group(Bien.prix.asc())
                    .label("prix_median"),
                sqlfunc.avg(Bien.prix_m2).label("prix_m2_moyen"),
                sqlfunc.min(Bien.prix).label("prix_min"),
                sqlfunc.max(Bien.prix).label("prix_max"),
            )

        def _filtre_base():
            return [
                Bien.ville.ilike(f"%{ville_base}%"),
                Bien.type_bien == bien.type_bien,
                Bien.type_transaction == bien.type_transaction,
                Bien.prix.isnot(None),
                Bien.id != bien.id,
            ]

        try:
            # Passe 1 : avec filtre surface ±30 %
            if bien.surface:
                surf_min = bien.surface * 0.7
                surf_max = bien.surface * 1.3
                stmt = select(*_colonnes_stats()).where(
                    and_(
                        *_filtre_base(),
                        Bien.surface.between(surf_min, surf_max),
                    )
                )
                row = (await db.execute(stmt)).fetchone()
                if row and row.nb_biens >= 3:
                    return self._row_to_stats(row)

                logger.debug(
                    f"[AgentEstimation] < 3 comparables avec filtre surface "
                    f"({row.nb_biens if row else 0}) — élargissement ville"
                )

            # Passe 2 : toute la ville sans filtre surface
            stmt_large = select(*_colonnes_stats()).where(and_(*_filtre_base()))
            row_large = (await db.execute(stmt_large)).fetchone()
            return self._row_to_stats(row_large) if row_large else {}

        except Exception as e:
            logger.warning(f"[AgentEstimation] comparables indisponibles : {e}")
            return {}

    @staticmethod
    def _row_to_stats(row) -> dict[str, Any]:
        """Convertit un Row SQLAlchemy en dict de stats nettoyé."""
        return {
            "nb_biens": int(row.nb_biens) if row.nb_biens else 0,
            "prix_moyen": round(float(row.prix_moyen)) if row.prix_moyen else None,
            "prix_median": round(float(row.prix_median)) if row.prix_median else None,
            "prix_m2_moyen": round(float(row.prix_m2_moyen)) if row.prix_m2_moyen else None,
            "prix_min": round(float(row.prix_min)) if row.prix_min else None,
            "prix_max": round(float(row.prix_max)) if row.prix_max else None,
        }

    def _formater_stats_comparables(self, stats: dict[str, Any], bien: Bien) -> str:
        """Formate les stats des biens comparables en texte lisible pour le LLM."""
        if not stats or not stats.get("nb_biens"):
            return "Aucun bien comparable trouvé en base — estimation basée sur les connaissances marché."

        perimetre = "surface ±30%" if bien.surface else "toute la ville"
        lignes = [
            f"- Biens comparables ({perimetre}) : {stats['nb_biens']}",
        ]
        if stats.get("prix_moyen"):
            lignes.append(f"- Prix moyen : {stats['prix_moyen']:,} DH")
        if stats.get("prix_median"):
            lignes.append(f"- Prix médian : {stats['prix_median']:,} DH")
        if stats.get("prix_m2_moyen"):
            lignes.append(f"- Prix/m² moyen : {stats['prix_m2_moyen']:,} DH/m²")
        if stats.get("prix_min") and stats.get("prix_max"):
            lignes.append(
                f"- Fourchette observée : {stats['prix_min']:,} DH → {stats['prix_max']:,} DH"
            )
        return "\n".join(lignes)

    @staticmethod
    def _calculer_position_marche(ecart_pct) -> str:
        """
        Détermine la position du bien par rapport au marché.
        ecart_annonce_pct = (prix_affiché - prix_estimé) / prix_estimé * 100
          < -10% → prix affiché bien inférieur à l'estimation → sous-évalué
          -10% à +10% → dans la moyenne
          > +10% → prix affiché bien supérieur à l'estimation → sur-évalué
        """
        try:
            ecart = float(ecart_pct)
        except (TypeError, ValueError):
            return "dans la moyenne"
        if ecart < -10:
            return "sous-évalué"
        if ecart > 10:
            return "sur-évalué"
        return "dans la moyenne"
