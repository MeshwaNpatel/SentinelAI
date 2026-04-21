from typing import Dict


class IntakeAgent:
    def extract_context(self, incident: dict) -> Dict:
        transcript = (incident.get("transcript") or "").strip()

        extracted = {
            "normalized_transcript": transcript,
            "keywords": transcript.lower().split(),
            "has_transcript": bool(transcript),
        }

        return extracted


intake_agent = IntakeAgent()