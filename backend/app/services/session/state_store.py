from typing import Dict, Optional
from datetime import datetime


class InMemorySessionStore:
    def __init__(self) -> None:
        self._sessions: Dict[str, dict] = {}

    def _timestamp(self) -> str:
        return datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    def create_session(self, session_id: str) -> dict:
        incident = {
            "session_id": session_id,
            "incident_type": "General Emergency",
            "severity": "LOW",
            "severity_score": 2.0,
            "transcript": "",
            "guidance_steps": [],
            "summary": "Emergency session created. Awaiting incident details.",
            "evidence": [],
            "retrieved_context": "",
            "recommended_resources": [],
            "dispatch_priority": "MEDIUM",
            "resource_rationale": "",
            "responder_summary": "",
            "immediate_action_plan": [],
            "responder_action_plan": [],
            
            "structured_report": None,
            "timeline": [
                {
                    "timestamp": self._timestamp(),
                    "event": "Incident session created",
                    "details": "New emergency incident session initialized.",
                }
            ],
        }
        self._sessions[session_id] = incident
        return incident

    def get_session(self, session_id: str) -> Optional[dict]:
        return self._sessions.get(session_id)

    def update_session(self, session_id: str, data: dict) -> Optional[dict]:
        if session_id not in self._sessions:
            return None

        self._sessions[session_id].update(data)
        return self._sessions[session_id]

    def add_evidence(self, session_id: str, evidence_item: dict) -> Optional[dict]:
        if session_id not in self._sessions:
            return None

        if "evidence" not in self._sessions[session_id]:
            self._sessions[session_id]["evidence"] = []

        self._sessions[session_id]["evidence"].append(evidence_item)
        return self._sessions[session_id]

    def get_all_sessions(self) -> Dict[str, dict]:
        return self._sessions

    def add_timeline_event(self, session_id: str, event: str, details: str) -> Optional[dict]:
        if session_id not in self._sessions:
            return None

        if "timeline" not in self._sessions[session_id]:
            self._sessions[session_id]["timeline"] = []

        self._sessions[session_id]["timeline"].append(
            {
                "timestamp": self._timestamp(),
                "event": event,
                "details": details,
            }
        )
        return self._sessions[session_id]


session_store = InMemorySessionStore()