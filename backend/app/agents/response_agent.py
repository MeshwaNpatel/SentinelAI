from typing import Dict, List

from app.services.nova.lite_service import nova_lite_service
from app.services.nova.prompt_templates import response_prompt


class ResponseAgent:
    def generate(
        self,
        incident: dict,
        triage: dict,
        evidence_analysis: dict,
        retrieval: dict,
        resource_recommendation: dict,
        action_plan: dict,
    ) -> Dict:
        incident_type = triage["incident_type"]
        severity = triage["severity"]
        evidence_notes: List[str] = evidence_analysis.get("evidence_notes", [])
        retrieved_context = retrieval.get("retrieved_context", "")
        recommended_resources = resource_recommendation.get("recommended_resources", [])
        dispatch_priority = resource_recommendation.get("dispatch_priority", "MEDIUM")
        resource_rationale = resource_recommendation.get("resource_rationale", "")
        immediate_action_plan = action_plan.get("immediate_action_plan", [])
        responder_action_plan = action_plan.get("responder_action_plan", [])

        guidance_steps = []
        summary = (
            "An emergency situation has been reported. "
            "Further assessment is recommended."
        )

        nova_result = nova_lite_service.converse_json(
            response_prompt(
                incident_type=incident_type,
                severity=severity,
                transcript=incident.get("transcript") or "",
                retrieved_context=retrieved_context,
                evidence_notes=evidence_notes,
                recommended_resources=recommended_resources,
                resource_rationale=resource_rationale,
                immediate_action_plan=immediate_action_plan,
                responder_action_plan=responder_action_plan,
            )
        )

        if nova_result:
            summary = nova_result.get("summary", summary)
            responder_summary = nova_result.get("responder_summary", "")
            immediate_action_plan = nova_result.get(
                "immediate_action_plan", immediate_action_plan
            )
            responder_action_plan = nova_result.get(
                "responder_action_plan", responder_action_plan
            )
        else:
            if incident_type == "Medical Emergency":
                summary = (
                    "Possible medical emergency reported. "
                    "An individual may be unconscious or collapsed. "
                    "Immediate emergency assistance is recommended."
                )
            elif incident_type == "Fire Emergency":
                summary = (
                    "Possible fire emergency reported with smoke or fire indicators. "
                    "Immediate evacuation and emergency response are recommended."
                )
            elif incident_type == "Injury Emergency":
                summary = (
                    "A physical injury may have occurred. "
                    "Basic first aid and further medical evaluation may be needed."
                )

            responder_summary = (
                f"Incident Type: {incident_type}\n"
                f"Severity: {severity}\n"
                f"Dispatch Priority: {dispatch_priority}\n"
                f"Transcript: {incident.get('transcript') or 'N/A'}\n"
                f"Recommended Resources: {', '.join(recommended_resources) if recommended_resources else 'N/A'}\n"
                f"Resource Rationale: {resource_rationale or 'N/A'}\n"
                f"Evidence Notes: {' '.join(evidence_notes) if evidence_notes else 'No uploaded evidence notes.'}"
            )

        if evidence_notes:
            summary += " Evidence received: " + " ".join(evidence_notes)

        if retrieved_context:
            summary += " Protocol guidance has been retrieved from the emergency knowledge base."

        structured_report = {
            "incident_type": incident_type,
            "severity": severity,
            "severity_score": triage["severity_score"],
            "transcript": incident.get("transcript") or "",
            "recommended_resources": recommended_resources,
            "dispatch_priority": dispatch_priority,
            "resource_rationale": resource_rationale,
            "immediate_action_plan": immediate_action_plan,
            "responder_action_plan": responder_action_plan,
            "evidence_notes": evidence_notes,
        }

        return {
            "incident_type": incident_type,
            "severity": severity,
            "severity_score": triage["severity_score"],
            "guidance_steps": guidance_steps,
            "summary": summary,
            "retrieved_context": retrieved_context,
            "recommended_resources": recommended_resources,
            "dispatch_priority": dispatch_priority,
            "resource_rationale": resource_rationale,
            "responder_summary": responder_summary,
            "immediate_action_plan": immediate_action_plan,
            "responder_action_plan": responder_action_plan,
            "structured_report": structured_report,
        }


response_agent = ResponseAgent()