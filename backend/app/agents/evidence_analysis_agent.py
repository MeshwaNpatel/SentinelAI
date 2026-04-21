from typing import Dict, List

from app.services.nova.lite_service import nova_lite_service


class EvidenceAnalysisAgent:
    def _analyze_image_with_nova(self, file_path: str, file_name: str) -> Dict:
        prompt = """
You are an emergency-scene vision assistant for SentinelAI.

Analyze the uploaded image for emergency-relevant details.

Return ONLY valid JSON with this exact structure:
{
  "scene_summary": "short description",
  "detected_risks": ["risk 1", "risk 2"],
  "suggested_incident_type": "Medical Emergency | Fire Emergency | Injury Emergency | General Emergency",
  "suggested_severity": "LOW | MEDIUM | HIGH"
}
""".strip()

        nova_result = nova_lite_service.analyze_image_json(
            image_path=file_path,
            prompt=prompt,
        )

        if nova_result:
            scene_summary = nova_result.get("scene_summary", f"Image analyzed: {file_name}")
            detected_risks = nova_result.get("detected_risks", [])
            suggested_incident_type = nova_result.get("suggested_incident_type", "General Emergency")
            suggested_severity = nova_result.get("suggested_severity", "MEDIUM")

            return {
                "scene_summary": scene_summary,
                "detected_risks": detected_risks,
                "suggested_incident_type": suggested_incident_type,
                "suggested_severity": suggested_severity,
                "used_nova": True,
            }

        return {
            "scene_summary": f"Image uploaded: {file_name}",
            "detected_risks": [],
            "suggested_incident_type": "General Emergency",
            "suggested_severity": "MEDIUM",
            "used_nova": False,
        }

    def analyze(self, incident: dict) -> Dict:
        evidence: List[dict] = incident.get("evidence", []) or []

        evidence_notes = []
        image_count = 0
        video_count = 0
        document_count = 0
        visual_findings = []
        severity_hints = []
        incident_type_hints = []

        for item in evidence:
            file_type = (item.get("file_type") or "").lower()
            file_name = item.get("file_name") or "unknown file"
            file_path = item.get("file_path") or ""

            if file_type.startswith("image/"):
                image_count += 1
                evidence_notes.append(f"Image uploaded: {file_name}")

                image_result = self._analyze_image_with_nova(
                    file_path=file_path,
                    file_name=file_name,
                )

                visual_findings.append(image_result.get("scene_summary", ""))
                severity_hints.append(image_result.get("suggested_severity", "MEDIUM"))
                incident_type_hints.append(
                    image_result.get("suggested_incident_type", "General Emergency")
                )

                for risk in image_result.get("detected_risks", []):
                    evidence_notes.append(f"Detected visual risk: {risk}")

            elif file_type.startswith("video/"):
                video_count += 1
                evidence_notes.append(f"Video uploaded: {file_name}")

            else:
                document_count += 1
                evidence_notes.append(f"Document uploaded: {file_name}")

        return {
            "evidence_notes": evidence_notes,
            "image_count": image_count,
            "video_count": video_count,
            "document_count": document_count,
            "visual_findings": visual_findings,
            "severity_hints": severity_hints,
            "incident_type_hints": incident_type_hints,
        }


evidence_analysis_agent = EvidenceAnalysisAgent()