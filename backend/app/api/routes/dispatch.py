from fastapi import APIRouter, HTTPException

from app.services.dispatch.dispatch_simulator import start_dispatch_simulation
from app.services.session.session_manager import session_manager

router = APIRouter()


@router.post("/dispatch/{session_id}")
def dispatch_units(session_id: str):

    incident = session_manager.get_incident(session_id)

    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    # Prevent duplicate dispatch simulation
    if incident.get("dispatch_status") is not None:
        return {
            "message": "Dispatch already started",
            "session_id": session_id,
            "dispatch_status": incident.get("dispatch_status")
        }

    # start background simulation
    start_dispatch_simulation(session_manager, session_id)

    return {
        "message": "Dispatch simulation started",
        "session_id": session_id
    }