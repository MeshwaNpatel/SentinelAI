from io import BytesIO
from typing import Dict

from reportlab.lib.pagesizes import letter
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


class PDFGenerator:
    def _draw_wrapped_text(self, c, text: str, x: int, y: int, max_width: int, font_name="Helvetica", font_size=11, line_gap=16):
        words = text.split()
        line = ""

        for word in words:
            test_line = f"{line} {word}".strip()
            width = stringWidth(test_line, font_name, font_size)

            if width <= max_width:
                line = test_line
            else:
                c.drawString(x, y, line)
                y -= line_gap
                line = word

        if line:
            c.drawString(x, y, line)
            y -= line_gap

        return y

    def _draw_list(self, c, title: str, items, x: int, y: int, max_width: int):
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x, y, title)
        y -= 18

        c.setFont("Helvetica", 11)

        if not items:
            c.drawString(x, y, "None")
            return y - 18

        for item in items:
            y = self._draw_wrapped_text(c, f"• {item}", x, y, max_width)
        return y - 6

    def generate_incident_report(self, report: Dict) -> bytes:
        buffer = BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)

        width, height = letter
        margin_x = 50
        y = height - 50
        max_width = width - 2 * margin_x

        c.setFont("Helvetica-Bold", 18)
        c.drawString(margin_x, y, "SentinelAI Incident Report")
        y -= 30

        c.setFont("Helvetica", 11)
        y = self._draw_wrapped_text(c, f"Session ID: {report.get('session_id', '')}", margin_x, y, max_width)
        y = self._draw_wrapped_text(c, f"Incident Type: {report.get('incident_type', '')}", margin_x, y, max_width)
        y = self._draw_wrapped_text(c, f"Severity: {report.get('severity', '')}", margin_x, y, max_width)
        y = self._draw_wrapped_text(c, f"Severity Score: {report.get('severity_score', '')}", margin_x, y, max_width)
        y -= 8

        c.setFont("Helvetica-Bold", 12)
        c.drawString(margin_x, y, "Transcript")
        y -= 18
        c.setFont("Helvetica", 11)
        y = self._draw_wrapped_text(c, report.get("transcript", "") or "N/A", margin_x, y, max_width)
        y -= 8

        y = self._draw_list(c, "Recommended Resources", report.get("recommended_resources", []), margin_x, y, max_width)

        c.setFont("Helvetica-Bold", 12)
        c.drawString(margin_x, y, "Resource Rationale")
        y -= 18
        c.setFont("Helvetica", 11)
        y = self._draw_wrapped_text(c, report.get("resource_rationale", "") or "N/A", margin_x, y, max_width)
        y -= 8

        y = self._draw_list(c, "Immediate Action Plan", report.get("immediate_action_plan", []), margin_x, y, max_width)
        y = self._draw_list(c, "Responder Action Plan", report.get("responder_action_plan", []), margin_x, y, max_width)

        c.setFont("Helvetica-Bold", 12)
        c.drawString(margin_x, y, "Responder Pre-Arrival Summary")
        y -= 18
        c.setFont("Helvetica", 11)
        y = self._draw_wrapped_text(c, report.get("responder_summary", "") or "N/A", margin_x, y, max_width)
        y -= 8

        c.setFont("Helvetica-Bold", 12)
        c.drawString(margin_x, y, "Incident Summary")
        y -= 18
        c.setFont("Helvetica", 11)
        y = self._draw_wrapped_text(c, report.get("summary", "") or "N/A", margin_x, y, max_width)

        c.showPage()
        c.save()

        pdf_bytes = buffer.getvalue()
        buffer.close()
        return pdf_bytes


pdf_generator = PDFGenerator()