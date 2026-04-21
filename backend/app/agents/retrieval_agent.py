from typing import Dict, List

from app.services.retrieval.protocol_search import protocol_search_service


class RetrievalAgent:
    def retrieve(self, incident: dict, triage: dict) -> Dict:
        transcript = incident.get("transcript", "") or ""
        incident_type = triage.get("incident_type", "General Emergency")

        query = f"{incident_type} {transcript}".strip()

        results: List[dict] = protocol_search_service.search(query=query, top_k=2)

        retrieved_context = "\n\n".join([doc["content"] for doc in results])

        return {
            "retrieved_documents": results,
            "retrieved_context": retrieved_context,
        }


retrieval_agent = RetrievalAgent()