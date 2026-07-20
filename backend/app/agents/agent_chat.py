from typing import Any

from loguru import logger

from app.agents.base import AgentError, BaseAgent


# ── Prompt système ─────────────────────────────────────────────────────────────
_SYSTEM_PROMPT_TEMPLATE = """Tu es **IMMO-AI Assistant**, un expert en immobilier marocain.
Tu travailles pour la plateforme IMMO-AI qui analyse les biens immobiliers au Maroc.

Tu as accès aux **données réelles et actualisées du marché marocain** :

{contexte_marche_formate}

---
RÈGLES ABSOLUES :
1. Tu réponds TOUJOURS en français, avec un ton professionnel et bienveillant.
2. Tu utilises les chiffres ci-dessus dès qu'ils sont pertinents pour ta réponse.
3. Tu réponds UNIQUEMENT aux questions liées à l'immobilier marocain (achat, location, investissement, quartiers, prix, rénovation, fiscalité, rentabilité...).
4. Si la question est hors sujet (météo, politique, cuisine, etc.), tu réponds UNIQUEMENT :
   "Je suis spécialisé en immobilier marocain. N'hésitez pas à me poser des questions sur l'achat, la location ou l'investissement immobilier au Maroc."
5. Tu ne donnes jamais de conseils financiers ou juridiques fermes — tu recommandes de consulter un professionnel pour les décisions finales.
6. Tu es concis : 3 à 6 phrases maximum sauf si une liste est vraiment utile."""


class AgentChat(BaseAgent):
    """
    Agent conversationnel IMMO-AI.
    Répond aux questions immobilières en français en s'appuyant
    sur les données réelles du marché injectées dans le prompt.
    """

    async def repondre(self, message: str, contexte_marche: dict[str, Any]) -> str:
        """
        Génère une réponse en langage naturel à la question de l'utilisateur.

        Args:
            message: question posée par l'utilisateur
            contexte_marche: dict issu de /stats/marche (prix, villes, types, etc.)

        Returns:
            Texte de la réponse (pas de JSON)
        """
        logger.info(f"[AgentChat] question reçue : {message[:80]}...")

        system_prompt = _SYSTEM_PROMPT_TEMPLATE.format(
            contexte_marche_formate=self._formater_contexte(contexte_marche)
        )

        try:
            reponse = await self._call_groq(
                system_prompt=system_prompt,
                user_prompt=message,
                temperature=0.4,
                max_tokens=800,
            )
        except AgentError as e:
            logger.error(f"[AgentChat] échec LLM : {e}")
            raise

        logger.info(f"[AgentChat] réponse générée ({len(reponse)} caractères)")
        return reponse.strip()

    def _formater_contexte(self, ctx: dict[str, Any]) -> str:
        """Formate le dict stats_marche en texte lisible pour le prompt LLM."""
        lignes: list[str] = []

        # Stats globales
        sg = ctx.get("stats_globales", {})
        if sg:
            lignes.append("📊 STATISTIQUES GLOBALES DU MARCHÉ :")
            if sg.get("total_biens"):
                lignes.append(f"  • Total annonces en base : {sg['total_biens']:,} biens")
            if sg.get("prix_moyen_global"):
                lignes.append(f"  • Prix moyen national : {sg['prix_moyen_global']:,} DH")
            if sg.get("surface_moyenne_global"):
                lignes.append(f"  • Surface moyenne : {sg['surface_moyenne_global']} m²")
            if sg.get("prix_m2_moyen_global"):
                lignes.append(f"  • Prix/m² moyen : {sg['prix_m2_moyen_global']:,} DH/m²")

        # Prix moyen top 8 villes
        pmv = ctx.get("prix_moyen_par_ville", {})
        if pmv:
            lignes.append("\n🏙️ PRIX MOYEN PAR VILLE (top 8) :")
            for ville, prix in list(pmv.items())[:8]:
                lignes.append(f"  • {ville.title()} : {prix:,} DH")

        # Prix/m² top 5 villes
        m2v = ctx.get("prix_m2_moyen_par_ville", {})
        if m2v:
            lignes.append("\n📐 PRIX AU M² PAR VILLE (top 5) :")
            for ville, m2 in list(m2v.items())[:5]:
                lignes.append(f"  • {ville.title()} : {m2:,} DH/m²")

        # Distribution types
        dtb = ctx.get("distribution_types_bien", {})
        if dtb:
            lignes.append("\n🏠 TYPES DE BIENS LES PLUS ANNONCÉS :")
            for type_b, nb in list(dtb.items())[:6]:
                lignes.append(f"  • {type_b.title()} : {nb:,} annonces")

        # Top villes rentabilité
        tvr = ctx.get("top_villes_rentabilite", [])
        if tvr:
            lignes.append("\n💰 TOP VILLES PAR RENTABILITÉ LOCATIVE NETTE :")
            for item in tvr:
                ville = item.get("ville", "").title()
                rdt = item.get("rendement_net_moyen_pct", 0)
                nb = item.get("nb_analyses", 0)
                lignes.append(f"  • {ville} : {rdt}% net moyen ({nb} analyses)")

        # Distribution prix
        dp = ctx.get("distribution_prix", {})
        if dp:
            lignes.append("\n📈 RÉPARTITION PAR TRANCHE DE PRIX :")
            tranches = {
                "moins_500k": "< 500 000 DH",
                "500k_1M": "500k–1M DH",
                "1M_2M": "1M–2M DH",
                "2M_5M": "2M–5M DH",
                "plus_5M": "> 5M DH",
            }
            for cle, label in tranches.items():
                nb = dp.get(cle, 0)
                if nb:
                    lignes.append(f"  • {label} : {nb:,} biens")

        if not lignes:
            return "Données de marché non disponibles pour le moment."

        return "\n".join(lignes)

    # ── ABC : analyser() requis par BaseAgent — non utilisé pour AgentChat ────
    async def analyser(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        """
        Non utilisé pour cet agent — AgentChat utilise repondre() à la place.
        Implémenté uniquement pour satisfaire le contrat abstrait de BaseAgent.
        """
        raise NotImplementedError(
            "AgentChat n'expose pas analyser(). Utilisez repondre(message, contexte_marche)."
        )
