"""
Service de recherche sémantique par embeddings.

Architecture :
  - Modèle sentence-transformers all-MiniLM-L6-v2 (22 Mo, 384 dimensions)
  - Embeddings numpy en mémoire — reconstruit au démarrage ou à la demande
  - Similarité cosinus pure numpy : <5 ms pour ~1000 biens

Usage :
    from app.services.embedding_store import embedding_store
    await embedding_store.build(db)                         # au démarrage
    results = embedding_store.search("studio calme", 10)    # à chaque requête
"""

from __future__ import annotations

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import numpy as np
from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="embedding")


class EmbeddingStore:
    def __init__(self) -> None:
        self._model: Any = None
        self._embeddings: np.ndarray | None = None   # (N, 384) float32
        self._biens_cache: list[Any] = []
        self._bien_ids: list[int] = []
        self._built_at: float | None = None
        self._building: bool = False

    # ── Texte représentatif d'un bien ─────────────────────────────────────────
    @staticmethod
    def _to_text(bien: Any) -> str:
        parts = [
            bien.type_bien or "",
            bien.type_transaction or "",
            (bien.ville or "").split(",")[0],
            bien.titre or "",
            (bien.description or "")[:400],
        ]
        return " ".join(p for p in parts if p).strip()

    # ── Chargement du modèle (lazy, une seule fois) ────────────────────────────
    def _load_model(self) -> None:
        if self._model is not None:
            return
        from sentence_transformers import SentenceTransformer
        logger.info("Chargement du modèle SentenceTransformer (all-MiniLM-L6-v2)…")
        t0 = time.perf_counter()
        self._model = SentenceTransformer("all-MiniLM-L6-v2")
        logger.info(f"Modèle chargé en {time.perf_counter() - t0:.2f}s")

    # ── Construction de l'index ────────────────────────────────────────────────
    async def build(self, db: AsyncSession) -> None:
        if self._building:
            return
        self._building = True
        try:
            from app.models.bien import Bien

            result = await db.execute(select(Bien))
            biens  = list(result.scalars().all())

            if not biens:
                logger.warning("EmbeddingStore : aucun bien en base, index vide.")
                return

            texts = [self._to_text(b) for b in biens]

            loop = asyncio.get_event_loop()
            t0   = time.perf_counter()

            def _encode() -> np.ndarray:
                self._load_model()
                return self._model.encode(
                    texts,
                    batch_size=64,
                    show_progress_bar=False,
                    normalize_embeddings=True,
                    convert_to_numpy=True,
                )

            embeddings = await loop.run_in_executor(_executor, _encode)

            self._embeddings  = embeddings.astype(np.float32)
            self._biens_cache = biens
            self._bien_ids    = [b.id for b in biens]
            self._built_at    = time.time()

            logger.info(
                f"EmbeddingStore : {len(biens)} biens indexés en "
                f"{time.perf_counter() - t0:.2f}s"
            )
        except Exception as exc:
            logger.error(f"EmbeddingStore build échoué : {exc}")
        finally:
            self._building = False

    # ── Recherche ──────────────────────────────────────────────────────────────
    def search(
        self,
        query: str,
        top_n: int = 10,
        prix_min: float | None = None,
        prix_max: float | None = None,
        ville: str | None = None,
        type_transaction: str | None = None,
        type_bien: str | None = None,
    ) -> list[dict]:
        if self._embeddings is None or not self._biens_cache:
            return []

        self._load_model()
        q_vec = self._model.encode(
            [query],
            normalize_embeddings=True,
            convert_to_numpy=True,
        )[0].astype(np.float32)

        scores = self._embeddings @ q_vec
        order  = np.argsort(-scores)

        results: list[dict] = []
        for idx in order:
            if len(results) >= top_n:
                break
            bien  = self._biens_cache[idx]
            score = float(scores[idx])

            if prix_min is not None and bien.prix is not None and bien.prix < prix_min:
                continue
            if prix_max is not None and bien.prix is not None and bien.prix > prix_max:
                continue
            if ville and ville.lower() not in (bien.ville or "").lower():
                continue
            if type_transaction and bien.type_transaction != type_transaction:
                continue
            if type_bien and bien.type_bien != type_bien:
                continue

            results.append({"score_similarite": round(score, 4), "bien": bien})

        return results

    # ── Helpers ────────────────────────────────────────────────────────────────
    @property
    def is_ready(self) -> bool:
        return self._embeddings is not None

    @property
    def nb_indexed(self) -> int:
        return len(self._bien_ids)

    def reset(self) -> None:
        self._embeddings  = None
        self._biens_cache = []
        self._bien_ids    = []
        self._built_at    = None
        logger.info("EmbeddingStore réinitialisé.")


# ── Singleton global ────────────────────────────────────────────────────────────
embedding_store = EmbeddingStore()
