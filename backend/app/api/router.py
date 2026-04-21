from fastapi import APIRouter

from app.api.routes.health import router as health_router
from app.api.routes.session import router as session_router
from app.api.routes.incident import router as incident_router
from app.api.routes.voice import router as voice_router
from app.api.routes.upload import router as upload_router
from app.api.routes.summary import router as summary_router
from app.api.routes.report import router as report_router


api_router = APIRouter()

api_router.include_router(health_router, tags=["Health"])
api_router.include_router(session_router, prefix="/session", tags=["Session"])
api_router.include_router(incident_router, prefix="/incident", tags=["Incident"])
api_router.include_router(voice_router, prefix="/voice", tags=["Voice"])
api_router.include_router(upload_router, prefix="/upload", tags=["Upload"])
api_router.include_router(summary_router, prefix="/summary", tags=["Summary"])
api_router.include_router(report_router, prefix="/report", tags=["Report"])