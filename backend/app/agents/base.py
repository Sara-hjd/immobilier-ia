import json
import re
from abc import ABC, abstractmethod
from typing import Any

from groq import Groq, APITimeoutError, APIConnectionError, RateLimitError
from loguru import logger
from tenacity import (
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
    before_sleep_log,
)
import logging

from app.config import get_settings

settings = get_settings()


class BaseAgent(ABC):
    """
    Classe abstraite dont héritent tous les agents IMMO-AI.
    Fournit :
      - un client Groq partagé
      - _call_groq() avec retry automatique
      - _nettoyer_json() pour réparer le JSON cassé du LLM
      - logs structurés via loguru
    """

    # Client Groq partagé entre toutes les instances (instancié une fois)
    _groq_client: Groq | None = None

    def __init__(self) -> None:
        self.model = settings.GROQ_MODEL
        self.agent_name = self.__class__.__name__
        logger.info(f"[{self.agent_name}] initialisé avec modèle {self.model}")

    @classmethod
    def _get_client(cls) -> Groq:
        """Singleton du client Groq — instancié une seule fois pour tout le projet."""
        if cls._groq_client is None:
            cls._groq_client = Groq(api_key=settings.GROQ_API_KEY)
            logger.debug("Client Groq instancié")
        return cls._groq_client

    # ── Appel LLM avec retry ───────────────────────────────────────────────────
    async def _call_groq(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
        max_tokens: int = 2048,
    ) -> str:
        """
        Appelle l'API Groq et retourne le contenu texte de la réponse.
        Retry automatique sur timeout, connexion perdue et rate limit :
          - tentative 1 immédiate
          - tentative 2 après 2 secondes
        Lève AgentError si les 2 tentatives échouent.
        """
        attempt_number = 0

        async def _appel() -> str:
            nonlocal attempt_number
            attempt_number += 1
            logger.debug(
                f"[{self.agent_name}] appel Groq tentative {attempt_number}/2"
            )
            client = self._get_client()
            response = client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=temperature,
                max_tokens=max_tokens,
            )
            content = response.choices[0].message.content
            logger.debug(
                f"[{self.agent_name}] réponse reçue ({len(content)} caractères)"
            )
            return content

        # Retry manuel sur 2 tentatives avec pause de 2s entre les deux
        for tentative in range(1, 3):
            try:
                return await _appel()
            except (APITimeoutError, APIConnectionError) as e:
                logger.warning(
                    f"[{self.agent_name}] tentative {tentative}/2 échouée "
                    f"(timeout/connexion) : {e}"
                )
                if tentative == 2:
                    raise AgentError(
                        f"[{self.agent_name}] Groq inaccessible après 2 tentatives : {e}"
                    ) from e
                import asyncio
                await asyncio.sleep(2)
            except RateLimitError as e:
                logger.warning(
                    f"[{self.agent_name}] rate limit Groq — attente 5s : {e}"
                )
                if tentative == 2:
                    raise AgentError(
                        f"[{self.agent_name}] rate limit persistant : {e}"
                    ) from e
                import asyncio
                await asyncio.sleep(5)
            except Exception as e:
                # Erreur inattendue : on ne réessaie pas
                logger.error(f"[{self.agent_name}] erreur inattendue Groq : {e}")
                raise AgentError(f"[{self.agent_name}] erreur Groq : {e}") from e

        raise AgentError(f"[{self.agent_name}] échec après 2 tentatives")

    # ── Nettoyage JSON cassé ───────────────────────────────────────────────────
    def _nettoyer_json(self, texte: str) -> dict[str, Any]:
        """
        Extrait et répare le JSON retourné par le LLM.
        Le LLM envoie souvent du JSON entouré de texte parasite ou de blocs markdown.
        Stratégies appliquées dans l'ordre :
          1. Parse direct
          2. Extraction du bloc ```json ... ```
          3. Extraction de la première accolade { ... } trouvée
          4. Retourne un dict d'erreur si tout échoue
        """
        if not texte or not texte.strip():
            logger.warning(f"[{self.agent_name}] réponse LLM vide")
            return {"erreur": "réponse vide", "brut": texte}

        # Stratégie 1 — parse direct
        try:
            return json.loads(texte.strip())
        except json.JSONDecodeError:
            pass

        # Stratégie 2 — bloc markdown ```json ... ```
        match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", texte, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass

        # Stratégie 3 — première accolade ouvrante jusqu'à la dernière fermante
        start = texte.find("{")
        end = texte.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(texte[start : end + 1])
            except json.JSONDecodeError as e:
                logger.warning(
                    f"[{self.agent_name}] JSON extrait mais invalide : {e}"
                )

        # Stratégie 4 — échec total : log + retour brut pour debugging
        logger.error(
            f"[{self.agent_name}] impossible de parser le JSON LLM.\n"
            f"Réponse brute : {texte[:300]}..."
        )
        return {"erreur": "JSON invalide", "brut": texte[:500]}

    # ── Méthode abstraite à implémenter par chaque agent ─────────────────────
    @abstractmethod
    async def analyser(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        """
        Point d'entrée principal de chaque agent.
        Chaque sous-classe DOIT implémenter cette méthode.
        """
        ...


# ── Exception custom ──────────────────────────────────────────────────────────
class AgentError(Exception):
    """Levée quand un agent échoue après toutes ses tentatives de retry."""
    pass
