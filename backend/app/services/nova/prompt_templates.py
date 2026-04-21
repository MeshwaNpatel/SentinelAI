def triage_prompt(transcript: str, evidence_notes: list[str]) -> str:
    evidence_text = " ".join(evidence_notes) if evidence_notes else "No evidence notes."
    return f"""
You are an emergency triage AI for SentinelAI.

Classify the incident using the transcript and evidence notes.

Return ONLY valid JSON with this exact structure:
{{
  "incident_type": "Medical Emergency | Fire Emergency | Injury Emergency | General Emergency",
  "severity": "LOW | MEDIUM | HIGH",
  "severity_score": 0.0,
  "possible_cause": "short phrase"
}}

Transcript:
{transcript}

Evidence Notes:
{evidence_text}
""".strip()


def response_prompt(
    incident_type: str,
    severity: str,
    transcript: str,
    retrieved_context: str,
    evidence_notes: list[str],
    recommended_resources: list[str],
    resource_rationale: str,
    immediate_action_plan: list[str],
    responder_action_plan: list[str],
) -> str:
    evidence_text = " ".join(evidence_notes) if evidence_notes else "No evidence notes."
    resources_text = ", ".join(recommended_resources) if recommended_resources else "None"
    immediate_text = "\n".join([f"- {x}" for x in immediate_action_plan]) if immediate_action_plan else "None"
    responder_text = "\n".join([f"- {x}" for x in responder_action_plan]) if responder_action_plan else "None"

    return f"""
You are SentinelAI, an emergency-response reasoning assistant.

Use the transcript, retrieved protocol context, evidence notes, and recommended resources to produce grounded output.

Return ONLY valid JSON with this exact structure:
{{
  "summary": "short incident summary",
  "responder_summary": "concise pre-arrival summary",
  "immediate_action_plan": ["step 1", "step 2", "step 3"],
  "responder_action_plan": ["step 1", "step 2", "step 3"]
}}

Incident Type:
{incident_type}

Severity:
{severity}

Transcript:
{transcript}

Retrieved Protocol Context:
{retrieved_context}

Evidence Notes:
{evidence_text}

Recommended Resources:
{resources_text}

Resource Rationale:
{resource_rationale}

Current Immediate Action Plan:
{immediate_text}

Current Responder Action Plan:
{responder_text}
""".strip()


def dispatch_prompt(
    incident_type: str,
    severity: str,
    transcript: str,
    evidence_notes: list[str],
) -> str:
    evidence_text = " ".join(evidence_notes) if evidence_notes else "No evidence notes."

    return f"""
You are SentinelAI's dispatch recommendation agent. You must follow these strict rules:

UNIT ASSIGNMENT RULES:
1. Medical Emergency (fainted, unconscious, cardiac arrest, not breathing, sick, injured person):
   - Dispatch ONLY ambulances and paramedic teams. NEVER send fire trucks for a pure medical emergency.
   - Count the number of victims mentioned. If 2 people fainted, dispatch 2 ambulances.
   - HIGH severity: add an extra ambulance as backup.

2. Fire Emergency (fire, smoke, burning building):
   - Dispatch fire trucks (scale with severity: LOW=1, MEDIUM=2, HIGH=3+), 1 ambulance on standby.
   - IMMEDIATE/severe fire: add police for crowd control.
   - Never send more than needed.

3. Injury Emergency (bleeding, broken bone, cut, hurt):
   - Dispatch ambulance(s) based on victim count. Add police if violence is suspected.
   - No fire trucks unless there is an associated fire.

4. General Emergency:
   - Dispatch 1 emergency unit. Assess further.

VICTIM COUNT: Read the transcript carefully. If it says "two people", "3 coworkers", "multiple victims" — scale ambulances accordingly.
SEVERITY SCALING: LOW = minimal units, MEDIUM = standard, HIGH = +1 extra unit, IMMEDIATE = maximum.

Return ONLY valid JSON:
{{
  "recommended_resources": ["unit description 1", "unit description 2"],
  "dispatch_priority": "LOW | MEDIUM | HIGH | IMMEDIATE",
  "resource_rationale": "short explanation"
}}

Incident Type: {incident_type}
Severity: {severity}
Transcript: {transcript}
Evidence Notes: {evidence_text}
""".strip()