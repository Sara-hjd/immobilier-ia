"""
Router /chat — Interface conversationnelle IMMO-AI.
Appelle AgentChat avec le contexte marché réel issu de /stats (sans requête HTTP).
"""

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from loguru import logger
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.agent_chat import AgentChat
from app.database import get_db
from app.routers.stats import stats_marche as _calculer_stats

router = APIRouter(prefix="/chat", tags=["Chat IA"])

# ── Schemas Pydantic ───────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    message: str = Field(..., min_length=3, max_length=500)
    # Historique optionnel de la conversation pour le contexte frontend.
    # Format : [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
    historique: Optional[list[dict[str, str]]] = Field(default_factory=list)


class ChatReponse(BaseModel):
    reponse: str
    timestamp: datetime


# ── Constante réponse d'erreur ─────────────────────────────────────────────────
_REPONSE_ERREUR = (
    "Désolé, je rencontre une difficulté technique. "
    "Réessayez dans quelques instants."
)


# ── Endpoint POST /chat/ ───────────────────────────────────────────────────────

@router.post(
    "/",
    response_model=ChatReponse,
    summary="Poser une question à l'assistant immobilier IMMO-AI",
    response_description="Réponse en langage naturel de l'assistant IA",
)
async def chat(
    payload: ChatMessage,
    db: AsyncSession = Depends(get_db),
) -> ChatReponse:
    """
    Pose une question à **IMMO-AI Assistant**, un expert immobilier marocain.

    L'assistant a accès aux données réelles du marché (prix moyens, top villes,
    rentabilités, distribution des biens) injectées directement depuis la base
    PostgreSQL — sans requête HTTP supplémentaire.

    Il répond uniquement aux questions liées à l'immobilier marocain.
    """
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Le message ne peut pas être vide.")

    logger.info(f"[Chat] nouvelle question : {message[:100]}...")

    # ── 1. Récupération du contexte marché (via cache ou calcul DB) ───────────
    try:
        contexte_marche: dict[str, Any] = await _calculer_stats(db=db)
    except Exception as e:
        logger.warning(f"[Chat] stats marché indisponibles : {e} — contexte vide utilisé")
        contexte_marche = {}

    # ── 2. Construction du message final (avec historique si fourni) ──────────
    message_complet = message
    if payload.historique:
        historique_txt = _formater_historique(payload.historique)
        if historique_txt:
            message_complet = f"{historique_txt}\n\n[Nouvelle question]\n{message}"

    # ── 3. Appel AgentChat ────────────────────────────────────────────────────
    agent = AgentChat()
    try:
        reponse = await agent.repondre(
            message=message_complet,
            contexte_marche=contexte_marche,
        )
    except Exception as e:
        logger.error(f"[Chat] erreur AgentChat : {e}")
        reponse = _REPONSE_ERREUR

    return ChatReponse(reponse=reponse, timestamp=datetime.now())


# ── Helper ─────────────────────────────────────────────────────────────────────

def _formater_historique(historique: list[dict[str, str]]) -> str:
    """
    Formate les derniers échanges (max 6 messages) en texte pour le contexte LLM.
    Exemple de sortie :
      [Historique de la conversation]
      Utilisateur : Quel est le prix moyen à Casablanca ?
      Assistant : Le prix moyen à Casablanca est...
    """
    if not historique:
        return ""

    # On garde uniquement les 6 derniers messages pour éviter de dépasser le contexte
    derniers = historique[-6:]
    lignes = ["[Historique de la conversation]"]
    for msg in derniers:
        role = msg.get("role", "")
        content = msg.get("content", "").strip()
        if not content:
            continue
        if role == "user":
            lignes.append(f"Utilisateur : {content}")
        elif role == "assistant":
            lignes.append(f"Assistant : {content}")
    return "\n".join(lignes) if len(lignes) > 1 else ""
