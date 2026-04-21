from fastapi import APIRouter

from app.schemas.session import StartSessionResponse
from app.services.session.session_manager import session_manager

router = APIRouter()


@router.post("/start", response_model=StartSessionResponse)
def start_session():
    session_id = session_manager.start_session()

    session_manager.add_timeline_event(
        session_id,
        "Session started",
        "Emergency handling workflow initiated.",
    )

    return StartSessionResponse(
        session_id=session_id,
        status="created",
        message="Emergency session started successfully",
    )