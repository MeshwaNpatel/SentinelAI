from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.incident import IncidentResponse
from app.services.session.session_manager import session_manager

router = APIRouter()


@router.post("/evidence", response_model=IncidentResponse)
def upload_evidence(
    session_id: str = Form(...),
    file: UploadFile = File(...),
):
    updated_incident = session_manager.save_evidence(
        session_id=session_id,
        file=file,
    )

    if updated_incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    return IncidentResponse(**updated_incident)