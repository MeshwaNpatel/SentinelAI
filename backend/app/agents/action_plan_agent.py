from typing import Dict, List


class ActionPlanAgent:
    def generate(self, triage: dict, incident: dict) -> Dict:
        incident_type = triage.get("incident_type", "General Emergency")
        severity = triage.get("severity", "MEDIUM")
        transcript = (incident.get("transcript") or "").lower()

        immediate_actions: List[str] = [
            "Assess the scene and ensure immediate safety.",
            "Stay calm and gather critical details.",
            "Contact emergency services if the risk escalates.",
        ]

        responder_actions: List[str] = [
            "Review incident details before arrival.",
            "Prepare for on-site assessment.",
        ]

        if incident_type == "Medical Emergency":
            immediate_actions = [
                "Check if the person is responsive.",
                "Check breathing immediately.",
                "Call emergency medical services now.",
                "Keep the person flat and monitor until help arrives.",
            ]
            responder_actions = [
                "Prepare emergency medical equipment.",
                "Assess airway, breathing, and circulation on arrival.",
                "Review reported unconscious duration and symptoms.",
            ]

            if "not breathing" in transcript:
                immediate_actions.insert(3, "Begin CPR if trained and safe to do so.")
                responder_actions.insert(
                    1, "Prepare advanced airway and resuscitation support."
                )

        elif incident_type == "Fire Emergency":
            immediate_actions = [
                "Trigger the nearest fire alarm if available.",
                "Evacuate the area immediately.",
                "Do not use elevators.",
                "Call fire emergency services and report the location.",
                "Move to a safe assembly point.",
            ]
            responder_actions = [
                "Dispatch fire suppression units.",
                "Prepare evacuation and smoke exposure response.",
                "Secure the affected area on arrival.",
            ]

        elif incident_type == "Injury Emergency":
            immediate_actions = [
                "Assess the severity of the injury.",
                "Apply direct pressure with a clean cloth if bleeding is present.",
                "Keep the injured area stable.",
                "Call for medical assistance if bleeding is severe or persistent.",
            ]
            responder_actions = [
                "Prepare trauma or first-aid support.",
                "Evaluate bleeding severity and risk of shock on arrival.",
                "Stabilize the injured person and document injury details.",
            ]

        if severity == "HIGH":
            responder_actions.append("Treat incident as high-priority dispatch.")

        return {
            "immediate_action_plan": immediate_actions,
            "responder_action_plan": responder_actions,
        }


action_plan_agent = ActionPlanAgent()