"""
Amazon Titan Embed Text v2 — real vector RAG for SentinelAI

Generates embeddings at startup for all knowledge base documents,
then does cosine similarity search at query time.
No external vector DB needed — pure in-memory index.
"""

import json
import math
from typing import List, Tuple

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from app.config import settings


def _cosine_similarity(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


class EmbeddingsService:
    MODEL_ID = settings.TITAN_EMBED_MODEL_ID

    def __init__(self):
        self.enabled = settings.NOVA_ENABLED
        self.region = settings.AWS_REGION
        self.client = None
        self._index: List[Tuple[dict, List[float]]] = []  # (doc, vector)

        if self.enabled:
            try:
                self.client = boto3.client("bedrock-runtime", region_name=self.region)
                print(f"[EmbeddingsService] Ready — model={self.MODEL_ID}")
            except Exception as e:
                print(f"[EmbeddingsService] Init error: {e}")
                self.enabled = False

    def embed(self, text: str) -> List[float]:
        """Generate a Titan Embed v2 vector for a text string."""
        if not self.enabled or self.client is None:
            return []
        try:
            response = self.client.invoke_model(
                modelId=self.MODEL_ID,
                body=json.dumps({"inputText": text[:8192]}),
                contentType="application/json",
                accept="application/json",
            )
            body = json.loads(response["body"].read())
            return body.get("embedding", [])
        except (ClientError, BotoCoreError, Exception) as e:
            print(f"[EmbeddingsService] embed() error: {e}")
            return []

    def build_index(self, documents: List[dict]) -> None:
        """Pre-compute Titan embeddings for all knowledge base documents."""
        if not self.enabled:
            return
        print(f"[EmbeddingsService] Building vector index for {len(documents)} documents...")
        self._index = []
        for doc in documents:
            text = f"{doc['title']}\n{doc['content']}"
            vec = self.embed(text)
            if vec:
                self._index.append((doc, vec))
        print(f"[EmbeddingsService] Index ready — {len(self._index)} vectors indexed")

    def search(self, query: str, top_k: int = 2) -> List[dict]:
        """Vector similarity search: embed query → cosine similarity → top-k docs."""
        if not self._index:
            return []
        query_vec = self.embed(query)
        if not query_vec:
            return []
        scored = [
            (_cosine_similarity(query_vec, doc_vec), doc)
            for doc, doc_vec in self._index
        ]
        scored.sort(key=lambda x: x[0], reverse=True)
        top = scored[:top_k]
        for score, doc in top:
            print(f"[EmbeddingsService] Match: '{doc['title']}' score={score:.3f}")
        return [doc for _, doc in top]

    def is_available(self) -> bool:
        return self.enabled and bool(self._index)


embeddings_service = EmbeddingsService()
