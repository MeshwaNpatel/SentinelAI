from typing import Dict

from app.agents.intake_agent import intake_agent
from app.agents.triage_agent import triage_agent
from app.agents.evidence_analysis_agent import evidence_analysis_agent
from app.agents.retrieval_agent import retrieval_agent
from app.agents.resource_recommendation_agent import resource_recommendation_agent
from app.agents.action_plan_agent import action_plan_agent
from app.agents.response_agent import response_agent


class Orchestrator:
    def process_incident(self, incident: dict) -> Dict:
        context = intake_agent.extract_context(incident)
        evidence_analysis = evidence_analysis_agent.analyze(incident)

        # Enrich context with evidence findings
        visual_findings = evidence_analysis.get("visual_findings", []) or []
        if visual_findings:
            joined_findings = " ".join([x for x in visual_findings if x]).strip()
            if joined_findings:
                current_transcript = context.get("normalized_transcript", "") or ""
                context["normalized_transcript"] = f"{current_transcript} {joined_findings}".strip()

        triage = triage_agent.assess(
            context=context,
            incident=incident,
            evidence_analysis=evidence_analysis,
        )
        retrieval = retrieval_agent.retrieve(
            incident=incident,
            triage=triage,
        )
        resource_recommendation = resource_recommendation_agent.recommend(
            triage=triage,
            incident=incident,
        )
        action_plan = action_plan_agent.generate(
            triage=triage,
            incident=incident,
        )
        response = response_agent.generate(
            incident=incident,
            triage=triage,
            evidence_analysis=evidence_analysis,
            retrieval=retrieval,
            resource_recommendation=resource_recommendation,
            action_plan=action_plan,
        )

        updated_incident = {
            **incident,
            **response,
        }

        return updated_incident


orchestrator = Orchestrator()