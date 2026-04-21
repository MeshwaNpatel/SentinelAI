from fastapi import APIRouter, HTTPException

from app.schemas.incident import IncidentResponse
from app.schemas.voice import VoiceInputRequest
from app.services.session.session_manager import session_manager

# ADD THIS IMPORT
from app.services.dispatch.dispatch_simulator import start_dispatch_simulation

router = APIRouter()


@router.post("/input", response_model=IncidentResponse)
def submit_voice_input(payload: VoiceInputRequest):

    updated_incident = session_manager.update_transcript(
        session_id=payload.session_id,
        transcript=payload.transcript,
    )

    if updated_incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    """
    AUTOMATIC DISPATCH START
    As soon as emergency is submitted, responder lifecycle begins
    """

    start_dispatch_simulation(session_manager, payload.session_id)

    return IncidentResponse(**updated_incident)