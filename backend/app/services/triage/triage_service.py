from app.agents.triage_agent import triage_agent


class TriageService:

    def start_triage(self, incident):

        incident["triage_conversation"] = []

        question = triage_agent.generate_followup_question(
            incident,
            incident["triage_conversation"]
        )

        incident["triage_conversation"].append({
            "role": "ai",
            "text": question["question"]
        })

        return question

    def triage_chat(self, incident, user_answer):

        if "triage_conversation" not in incident:
            incident["triage_conversation"] = []

        incident["triage_conversation"].append({
            "role": "user",
            "text": user_answer
        })

        next_question = triage_agent.generate_followup_question(
            incident,
            incident["triage_conversation"]
        )

        if not next_question.get("done"):
            incident["triage_conversation"].append({
                "role": "ai",
                "text": next_question.get("question", "")
            })

        return next_question

    def generate_report(self, incident):

        report = triage_agent.generate_emergency_report(incident)

        incident["emergency_report"] = report

        return report

    def generate_responder_briefs(self, incident):

        briefs = triage_agent.generate_responder_briefs(incident)

        # Store full briefs on incident for polling by responder pages
        incident["responder_briefs"] = {
            "fire_brigade": briefs.get("fire_brigade", {"points": []}),
            "ems": briefs.get("ems", {"points": []}),
            "police": briefs.get("police", {"points": []}),
        }

        # Store bystander instructions separately for citizen page
        incident["bystander_instructions"] = briefs.get("bystander", {}).get("points", [])

        return briefs


triage_service = TriageService()