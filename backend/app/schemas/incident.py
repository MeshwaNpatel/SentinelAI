from typing import List, Optional, Dict, Any

from pydantic import BaseModel


class EvidenceItem(BaseModel):
    file_name: str
    file_type: str
    file_path: str


class TimelineEvent(BaseModel):
    timestamp: str
    event: str
    details: str


class IncidentResponse(BaseModel):
    session_id: str
    incident_type: str
    severity: str
    severity_score: float
    transcript: Optional[str] = None
    guidance_steps: List[str]
    summary: str
    evidence: List[EvidenceItem] = []
    retrieved_context: Optional[str] = None
    recommended_resources: List[str] = []
    dispatch_priority: Optional[str] = None
    resource_rationale: Optional[str] = None
    responder_summary: Optional[str] = None
    immediate_action_plan: List[str] = []
    responder_action_plan: List[str] = []
    structured_report: Optional[Dict[str, Any]] = None
    timeline: List[TimelineEvent] = []
    dispatch_status: Optional[str] = None
    assigned_units: List[str] = []
    eta_seconds: Optional[int] = None
    unit_locations: Optional[List[Dict[str, float]]] = None
    routes: Optional[List[Any]] = None
    triage_conversation: Optional[List[Dict[str, str]]] = None
    responder_briefs: Optional[Dict[str, Any]] = None
    bystander_instructions: Optional[List[str]] = None