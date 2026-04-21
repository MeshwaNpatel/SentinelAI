from typing import List, Dict

from app.services.retrieval.knowledge_loader import knowledge_loader


class ProtocolSearchService:
    def __init__(self) -> None:
        self.documents = knowledge_loader.load_protocols()

    def refresh_documents(self) -> None:
        self.documents = knowledge_loader.load_protocols()

    def search(self, query: str, top_k: int = 2) -> List[Dict]:
        # ── Primary: Amazon Titan Embed v2 vector similarity ──────────────────
        try:
            from app.services.nova.embeddings_service import embeddings_service
            if embeddings_service.is_available():
                results = embeddings_service.search(query, top_k=top_k)
                if results:
                    print(f"[ProtocolSearch] RAG (Titan Embed) returned {len(results)} doc(s)")
                    return results
        except Exception as exc:
            print(f"[ProtocolSearch] Vector search error: {exc}")

        # ── Fallback: keyword matching ─────────────────────────────────────────
        print("[ProtocolSearch] Falling back to keyword search")
        query_lower = query.lower().strip()
        if not query_lower:
            return []

        scored_docs = []
        for doc in self.documents:
            content = doc["content"].lower()
            score = sum(1 for word in query_lower.split() if word in content)
            if score > 0:
                scored_docs.append((score, doc))

        scored_docs.sort(key=lambda x: x[0], reverse=True)
        return [doc for _, doc in scored_docs[:top_k]]


protocol_search_service = ProtocolSearchService()
