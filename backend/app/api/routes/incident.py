from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.schemas.incident import IncidentResponse
from app.services.session.session_manager import session_manager
from app.services.nova.lite_service import nova_lite_service

router = APIRouter()


@router.get("/{session_id}", response_model=IncidentResponse)
def get_incident(session_id: str):
    incident = session_manager.get_incident(session_id)

    if incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    return IncidentResponse(**incident)


@router.get("/{session_id}/stream")
def stream_incident_summary(session_id: str):
    """
    SSE endpoint — streams a live Nova Lite situation summary for the command center.
    Frontend subscribes with EventSource and shows text appearing in real-time.
    """
    incident = session_manager.get_incident(session_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    transcript = incident.get("transcript", "")
    incident_type = incident.get("incident_type", "Emergency")
    severity = incident.get("severity", "UNKNOWN")
    retrieved_context = incident.get("retrieved_context", "")

    prompt = f"""You are SentinelAI, an AI emergency command assistant.
Provide a concise real-time situation brief for emergency commanders based on the following incident data.

Incident Type: {incident_type}
Severity: {severity}
Caller Transcript: {transcript}
Retrieved Protocol Context: {retrieved_context or 'N/A'}

Write 3-4 sentences covering: what happened, immediate risks, and recommended command priorities.
Be direct and professional. Do not use bullet points."""

    def event_generator():
        for chunk in nova_lite_service.converse_stream(prompt):
            # SSE format: "data: <chunk>\n\n"
            yield f"data: {chunk}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )