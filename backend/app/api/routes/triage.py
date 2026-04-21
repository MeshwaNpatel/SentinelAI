from fastapi import APIRouter

from app.services.session.session_manager import session_manager
from app.services.triage.triage_service import triage_service

router = APIRouter()


@router.post("/triage/start/{session_id}")
def start_triage(session_id: str):

    incident = session_manager.get_incident(session_id)

    if not incident:
        return {"error": "incident not found"}

    question = triage_service.start_triage(incident)

    return question


@router.post("/triage/chat/{session_id}")
def triage_chat(session_id: str, payload: dict):

    incident = session_manager.get_incident(session_id)

    if not incident:
        return {"error": "incident not found"}

    user_answer = payload.get("answer")

    question = triage_service.triage_chat(
        incident,
        user_answer
    )

    return question


@router.post("/triage/report/{session_id}")
def generate_report(session_id: str):

    incident = session_manager.get_incident(session_id)

    if not incident:
        return {"error": "incident not found"}

    report = triage_service.generate_report(incident)

    return report


@router.post("/triage/responder-briefs/{session_id}")
def generate_responder_briefs(session_id: str):
    """
    Generates role-specific pre-arrival intelligence briefings for
    Fire Brigade, EMS/Ambulance, and Police based on completed triage conversation.
    """
    incident = session_manager.get_incident(session_id)

    if not incident:
        return {"error": "incident not found"}

    briefs = triage_service.generate_responder_briefs(incident)

    return briefs