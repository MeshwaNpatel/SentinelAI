from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.services.session.session_manager import session_manager
from app.services.reporting.summary_formatter import summary_formatter
from app.services.reporting.pdf_generator import pdf_generator

router = APIRouter()


@router.get("/{session_id}")
def get_report_summary(session_id: str):
    incident = session_manager.get_incident(session_id)

    if incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    session_manager.add_timeline_event(
        session_id,
        "Structured report requested",
        "Structured JSON report generated for this incident.",
    )

    report = summary_formatter.build_structured_report(incident)
    return report


@router.get("/{session_id}/pdf")
def download_report_pdf(session_id: str):
    incident = session_manager.get_incident(session_id)

    if incident is None:
        raise HTTPException(status_code=404, detail="Incident session not found")

    session_manager.add_timeline_event(
        session_id,
        "PDF report requested",
        "PDF incident report generated and downloaded.",
    )

    report = summary_formatter.build_structured_report(incident)
    pdf_bytes = pdf_generator.generate_incident_report(report)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="incident_report_{session_id}.pdf"'
        },
    )