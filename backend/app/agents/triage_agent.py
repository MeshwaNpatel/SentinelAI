# from typing import Dict, Optional

# from app.services.nova.lite_service import nova_lite_service
# from app.services.nova.prompt_templates import triage_prompt


# class TriageAgent:
#     def assess(
#         self,
#         context: dict,
#         incident: Optional[dict] = None,
#         evidence_analysis: Optional[dict] = None,
#     ) -> Dict:
#         transcript = (context.get("normalized_transcript") or "").lower()
#         evidence_notes = (evidence_analysis or {}).get("evidence_notes", [])
#         visual_findings = (evidence_analysis or {}).get("visual_findings", [])
#         severity_hints = (evidence_analysis or {}).get("severity_hints", [])
#         incident_type_hints = (evidence_analysis or {}).get("incident_type_hints", [])

#         # Try Nova first
#         nova_result = nova_lite_service.converse_json(
#             triage_prompt(
#                 transcript=context.get("normalized_transcript", ""),
#                 evidence_notes=evidence_notes + visual_findings,
#             )
#         )

#         if nova_result:
#             incident_type = nova_result.get("incident_type", "General Emergency")
#             severity = nova_result.get("severity", "MEDIUM")
#             raw_score = float(nova_result.get("severity_score", 5.0))

#             severity_score = raw_score * 10 if raw_score <= 1.0 else raw_score

#             possible_cause = nova_result.get("possible_cause", "Unknown")

#             return {
#                 "incident_type": incident_type,
#                 "severity": severity,
#                 "severity_score": round(severity_score, 1),
#                 "possible_cause": possible_cause,
#             }

#         # Fallback logic
#         severity = "MEDIUM"
#         severity_score = 5.0
#         incident_type = "General Emergency"
#         possible_cause = "Unclear situation"

#         if "Fire Emergency" in incident_type_hints:
#             incident_type = "Fire Emergency"
#             severity = "HIGH"
#             severity_score = 9.0
#             possible_cause = "Visual evidence suggests electrical/fire hazard"

#         elif "Medical Emergency" in incident_type_hints:
#             incident_type = "Medical Emergency"
#             severity = "HIGH"
#             severity_score = 8.5
#             possible_cause = "Visual evidence suggests medical emergency"

#         elif "Injury Emergency" in incident_type_hints:
#             incident_type = "Injury Emergency"
#             severity = "MEDIUM"
#             severity_score = 6.8
#             possible_cause = "Visual evidence suggests physical injury"

#         if any(
#             word in transcript
#             for word in ["collapsed", "unconscious", "not breathing", "fainted"]
#         ):
#             incident_type = "Medical Emergency"
#             severity = "HIGH"
#             severity_score = 8.7
#             possible_cause = "Loss of consciousness"

#         elif any(word in transcript for word in ["fire", "smoke", "burning"]):
#             incident_type = "Fire Emergency"
#             severity = "HIGH"
#             severity_score = 9.1
#             possible_cause = "Fire or smoke outbreak"

#         elif any(word in transcript for word in ["bleeding", "injury", "hurt", "cut"]):
#             incident_type = "Injury Emergency"
#             severity = "MEDIUM"
#             severity_score = 6.8
#             possible_cause = "Physical injury"

#         return {
#             "incident_type": incident_type,
#             "severity": severity,
#             "severity_score": severity_score,
#             "possible_cause": possible_cause,
#         }

#     # NEW FUNCTION 1
#     def generate_triage_questions(self, incident: dict):

#         prompt = f"""
# You are an emergency medical triage assistant helping responders assess a situation.

# Incident Type: {incident.get("incident_type")}
# Severity: {incident.get("severity")}
# Possible Cause: {incident.get("possible_cause")}

# Ask 3–5 short and clear questions to better understand the patient's condition.

# Focus on:
# - consciousness
# - breathing
# - bleeding
# - responsiveness
# - medical history
# """

#         result = nova_lite_service.converse_json(prompt)

#         return result

#     # NEW FUNCTION 2
#     def generate_emergency_report(self, incident: dict):

#         prompt = f"""
# You are assisting emergency responders.

# Incident Type: {incident.get("incident_type")}
# Severity: {incident.get("severity")}
# Possible Cause: {incident.get("possible_cause")}

# Patient Condition:
# {incident.get("patient_condition")}

# Generate a short emergency response report including:

# 1. Situation summary
# 2. Immediate actions for the person on site
# 3. Instructions for responders arriving on scene
# 4. Critical warnings if any

# Keep the response concise and structured.
# """

#         result = nova_lite_service.converse_json(prompt)

#         return result


# triage_agent = TriageAgent()

from typing import Dict, Optional, List

from app.services.nova.lite_service import nova_lite_service
from app.services.nova.prompt_templates import triage_prompt


class TriageAgent:

    def assess(
        self,
        context: dict,
        incident: Optional[dict] = None,
        evidence_analysis: Optional[dict] = None,
    ) -> Dict:

        transcript = (context.get("normalized_transcript") or "").lower()
        evidence_notes = (evidence_analysis or {}).get("evidence_notes", [])
        visual_findings = (evidence_analysis or {}).get("visual_findings", [])
        incident_type_hints = (evidence_analysis or {}).get("incident_type_hints", [])

        # Try Nova classification first
        nova_result = nova_lite_service.converse_json(
            triage_prompt(
                transcript=context.get("normalized_transcript", ""),
                evidence_notes=evidence_notes + visual_findings,
            )
        )

        if nova_result:

            incident_type = nova_result.get("incident_type", "General Emergency")
            severity = nova_result.get("severity", "MEDIUM")
            raw_score = float(nova_result.get("severity_score", 5.0))

            severity_score = raw_score * 10 if raw_score <= 1.0 else raw_score

            possible_cause = nova_result.get("possible_cause", "Unknown")

            return {
                "incident_type": incident_type,
                "severity": severity,
                "severity_score": round(severity_score, 1),
                "possible_cause": possible_cause,
            }

        # Fallback logic
        severity = "MEDIUM"
        severity_score = 5.0
        incident_type = "General Emergency"
        possible_cause = "Unclear situation"

        if "Fire Emergency" in incident_type_hints:
            incident_type = "Fire Emergency"
            severity = "HIGH"
            severity_score = 9.0
            possible_cause = "Visual evidence suggests electrical/fire hazard"

        elif "Medical Emergency" in incident_type_hints:
            incident_type = "Medical Emergency"
            severity = "HIGH"
            severity_score = 8.5
            possible_cause = "Visual evidence suggests medical emergency"

        elif "Injury Emergency" in incident_type_hints:
            incident_type = "Injury Emergency"
            severity = "MEDIUM"
            severity_score = 6.8
            possible_cause = "Visual evidence suggests physical injury"

        if any(
            word in transcript
            for word in ["collapsed", "unconscious", "not breathing", "fainted"]
        ):
            incident_type = "Medical Emergency"
            severity = "HIGH"
            severity_score = 8.7
            possible_cause = "Loss of consciousness"

        elif any(word in transcript for word in ["fire", "smoke", "burning"]):
            incident_type = "Fire Emergency"
            severity = "HIGH"
            severity_score = 9.1
            possible_cause = "Fire or smoke outbreak"

        elif any(word in transcript for word in ["bleeding", "injury", "hurt", "cut"]):
            incident_type = "Injury Emergency"
            severity = "MEDIUM"
            severity_score = 6.8
            possible_cause = "Physical injury"

        return {
            "incident_type": incident_type,
            "severity": severity,
            "severity_score": severity_score,
            "possible_cause": possible_cause,
        }

    def generate_followup_question(self, incident: dict, conversation: List[dict]):

        question_count = sum(1 for m in conversation if m["role"] == "ai")

        incident_type = incident.get("incident_type", "General Emergency")

        # Fallback questions ordered by incident type and question number
        fallback_questions = {
            "Fire Emergency": [
                "Where exactly is the fire — which room or floor?",
                "Is anyone trapped inside the building?",
                "Are there visible flames or just smoke?",
                "Has the building been evacuated?",
            ],
            "Medical Emergency": [
                "Is the person conscious and responding to you?",
                "Is the person breathing normally?",
                "How many people are affected?",
                "Does the person have any known medical conditions?",
            ],
            "Injury Emergency": [
                "Where is the person injured — which part of the body?",
                "Is there active bleeding?",
                "Is the person conscious and able to speak?",
                "How many people are injured?",
            ],
            "General Emergency": [
                "Can you describe what is happening right now?",
                "Is anyone injured or in immediate danger?",
                "How many people are involved?",
                "Is the situation still ongoing?",
            ],
        }

        questions = fallback_questions.get(incident_type, fallback_questions["General Emergency"])

        prompt = f"""
You are an emergency operator helping someone at an incident scene.

Incident Information:
Type: {incident_type}
Severity: {incident.get("severity")}
Possible Cause: {incident.get("possible_cause")}

Conversation so far ({question_count} questions asked):
{conversation}

Ask ONE short focused question relevant to a {incident_type}.
For fire emergencies focus on: fire location, trapped people, evacuation status, spread of fire.
For medical emergencies focus on: consciousness, breathing, victim count, medical history.
For injury emergencies focus on: injury location, bleeding, consciousness, victim count.

Stop (done=true) when you know enough to brief responders, or after 4 questions.

Return ONLY valid JSON:
{{
    "question": "your next question, or empty string if done",
    "done": false
}}
"""

        result = nova_lite_service.converse_json(prompt)

        if not result:
            if question_count >= 4:
                return {"question": "", "done": True}
            # Use incident-appropriate fallback question
            q = questions[question_count] if question_count < len(questions) else ""
            return {"question": q, "done": not q}

        # Enforce hard cap
        if question_count >= 5:
            result["done"] = True
            result["question"] = ""

        return result

    def generate_emergency_report(self, incident: dict):

        prompt = f"""
You are assisting emergency responders.

Incident Type: {incident.get("incident_type")}
Severity: {incident.get("severity")}
Possible Cause: {incident.get("possible_cause")}

Patient Condition Conversation:
{incident.get("triage_conversation")}

Generate a short emergency response report including:

1. Situation summary
2. Immediate actions for the person on site
3. Instructions for responders arriving on scene
4. Critical warnings

Return JSON format.
"""

        result = nova_lite_service.converse_json(prompt)

        return result

    def generate_responder_briefs(self, incident: dict) -> dict:
        """
        Generates separate pre-arrival intelligence briefings for Fire Brigade,
        EMS/Ambulance, and Police based on the completed triage conversation.
        Each brief is a list of specific, actionable bullet points derived from
        what the caller actually reported — no generic advice.
        """
        incident_type = incident.get("incident_type", "General Emergency")
        severity = incident.get("severity", "HIGH")
        possible_cause = incident.get("possible_cause", "Unknown")
        conversation = incident.get("triage_conversation", [])

        # Format conversation as readable Q&A
        conversation_text = "\n".join(
            f"{'Dispatcher' if m['role'] == 'ai' else 'Caller'}: {m['text']}"
            for m in conversation
        )

        prompt = f"""You are SentinelAI, an AI emergency dispatch intelligence system.

A caller has completed emergency triage. Based ONLY on what the caller reported, generate
pre-arrival intelligence briefings for THREE different responder teams.

INCIDENT DATA:
Type: {incident_type}
Severity: {severity}
Cause: {possible_cause}

TRIAGE CONVERSATION:
{conversation_text}

Generate specific, actionable intelligence for each team. Each point must be derived from
what the caller actually said — not generic advice. If a detail was not mentioned, do not
invent it. Focus on what responders need to know BEFORE they arrive.

FIRE BRIGADE: Focus on — fire location and spread, floor/room, trapped persons, evacuation
status, entry/exit points, structural risks, gas/electrical hazards, water access.

EMS/AMBULANCE: Focus on — number of victims, injury types (burns, smoke inhalation, trauma),
consciousness level, breathing status, victim location, equipment to pre-stage, triage priority.

POLICE: Focus on — evacuation progress, crowd/bystander control needed, access routes to keep
clear, building entry coordination, any criminal/suspicious elements, witness preservation.

BYSTANDER (the caller/person on scene): Practical immediate safety instructions for the
person who just called. What should they do RIGHT NOW while waiting for responders? Focus on
their immediate safety, what NOT to do, and how to help without putting themselves at risk.
3-4 short, calm, direct instructions. This will be spoken aloud to them.

Return ONLY valid JSON in this exact format:
{{
  "fire_brigade": {{
    "points": ["point 1", "point 2", "point 3", "point 4", "point 5"]
  }},
  "ems": {{
    "points": ["point 1", "point 2", "point 3", "point 4"]
  }},
  "police": {{
    "points": ["point 1", "point 2", "point 3"]
  }},
  "bystander": {{
    "points": ["point 1", "point 2", "point 3", "point 4"]
  }}
}}

Each point must be a complete, direct sentence. 4-6 points per responder team, 3-4 for bystander. No sub-bullets."""

        result = nova_lite_service.converse_json(prompt)

        # Fallback structure if Nova fails
        if not result:
            result = {
                "fire_brigade": {"points": [
                    f"Incident type: {incident_type} — severity {severity}.",
                    "Verify exact location and floor with on-scene personnel.",
                    "Check for trapped occupants before entering.",
                ]},
                "ems": {"points": [
                    "Stand by for casualties — exact count unconfirmed.",
                    "Prepare for smoke inhalation and burns.",
                    "Await fire brigade all-clear before scene entry.",
                ]},
                "police": {"points": [
                    "Establish perimeter and keep public back.",
                    "Coordinate evacuation routes with fire incident command.",
                    "Document witnesses and bystanders.",
                ]},
                "bystander": {"points": [
                    "Move to a safe location away from immediate danger.",
                    "Do not re-enter the building or approach the hazard.",
                    "Keep the area clear for incoming emergency responders.",
                    "Stay on the line if instructed by dispatch.",
                ]},
            }

        return result


triage_agent = TriageAgent()