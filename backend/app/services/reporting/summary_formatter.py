from typing import Dict


class SummaryFormatter:
    def build_structured_report(self, incident: dict) -> Dict:
        return {
            "session_id": incident.get("session_id", ""),
            "incident_type": incident.get("incident_type", ""),
            "severity": incident.get("severity", ""),
            "severity_score": incident.get("severity_score", 0),
            "transcript": incident.get("transcript", ""),
            "recommended_resources": incident.get("recommended_resources", []),
            "resource_rationale": incident.get("resource_rationale", ""),
            "immediate_action_plan": incident.get("immediate_action_plan", []),
            "responder_action_plan": incident.get("responder_action_plan", []),
            "evidence": incident.get("evidence", []),
            "retrieved_context": incident.get("retrieved_context", ""),
            "responder_summary": incident.get("responder_summary", ""),
            "summary": incident.get("summary", ""),
        }


summary_formatter = SummaryFormatter()