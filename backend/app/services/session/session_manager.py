# import os
# import json
# import shutil
# import uuid
# from typing import Optional

# from app.agents.orchestrator import orchestrator
# from app.services.session.state_store import session_store


# class SessionManager:
#     def __init__(self) -> None:
#         self.upload_dir = "uploads"
#         os.makedirs(self.upload_dir, exist_ok=True)

#     def start_session(self) -> str:
#         session_id = str(uuid.uuid4())
#         session_store.create_session(session_id)
#         return session_id

#     def get_incident(self, session_id: str) -> Optional[dict]:
#         return session_store.get_session(session_id)

#     def add_timeline_event(self, session_id: str, event: str, details: str) -> Optional[dict]:
#         return session_store.add_timeline_event(session_id, event, details)

#     def update_transcript(self, session_id: str, transcript: str) -> Optional[dict]:
#         incident = session_store.get_session(session_id)

#         if incident is None:
#             return None

#         session_store.add_timeline_event(
#             session_id,
#             "Voice input received",
#             f"Transcript submitted: {transcript}",
#         )

#         updated = session_store.update_session(
#             session_id,
#             {"transcript": transcript}
#         )

#         if updated is None:
#             return None

#         processed = orchestrator.process_incident(updated)
#         session_store.update_session(session_id, processed)

#         session_store.add_timeline_event(
#             session_id,
#             "Incident re-evaluated",
#             f"Classified as {processed.get('incident_type')} with severity {processed.get('severity')}.",
#         )

#         return session_store.get_session(session_id)
    

#     def save_evidence(self, session_id: str, file) -> Optional[dict]:
#         incident = session_store.get_session(session_id)

#         if incident is None:
#             return None

#         original_name = file.filename or "uploaded_file"
#         safe_name = f"{uuid.uuid4()}_{original_name}"
#         save_path = os.path.join(self.upload_dir, safe_name)

#         with open(save_path, "wb") as buffer:
#             shutil.copyfileobj(file.file, buffer)

#         evidence_item = {
#             "file_name": original_name,
#             "file_type": file.content_type or "application/octet-stream",
#             "file_path": save_path,
#         }

#         updated = session_store.add_evidence(session_id, evidence_item)

#         if updated is None:
#             return None

#         session_store.add_timeline_event(
#             session_id,
#             "Evidence uploaded",
#             f"Uploaded file: {original_name} ({file.content_type or 'unknown type'})",
#         )

#         processed = orchestrator.process_incident(updated)
#         session_store.update_session(session_id, processed)

#         session_store.add_timeline_event(
#             session_id,
#             "Evidence processed",
#             f"Incident re-evaluated after evidence upload. Current type: {processed.get('incident_type')}.",
#         )

#         return session_store.get_session(session_id)
    
#     def update_dispatch(self, session_id: str, status: str, units: list, eta: int):

#         incident = self.get_incident(session_id)

#         if not incident:
#             return None

#         incident["dispatch_status"] = status
#         incident["assigned_units"] = units
#         incident["eta_seconds"] = eta

#         return incident


# session_manager = SessionManager()

import os
import json
import shutil
import uuid
from typing import Optional

from app.agents.orchestrator import orchestrator
from app.services.session.state_store import session_store


class SessionManager:

    def __init__(self) -> None:

        self.upload_dir = "uploads"
        os.makedirs(self.upload_dir, exist_ok=True)

        # Persistent storage
        self.storage_file = "sessions.json"

        # Load sessions if file exists
        if os.path.exists(self.storage_file):

            try:
                with open(self.storage_file, "r") as f:
                    data = json.load(f)

                    for session_id, incident in data.items():
                        session_store.create_session(session_id)
                        session_store.update_session(session_id, incident)

            except Exception:
                pass

    def save_sessions(self):

        try:

            all_sessions = session_store.get_all_sessions()

            with open(self.storage_file, "w") as f:
                json.dump(all_sessions, f, indent=2)

        except Exception:
            pass

    def start_session(self) -> str:

        session_id = str(uuid.uuid4())

        session_store.create_session(session_id)

        self.save_sessions()

        return session_id

    def get_incident(self, session_id: str) -> Optional[dict]:

        return session_store.get_session(session_id)

    def add_timeline_event(self, session_id: str, event: str, details: str) -> Optional[dict]:

        updated = session_store.add_timeline_event(session_id, event, details)

        self.save_sessions()

        return updated

    def update_transcript(self, session_id: str, transcript: str) -> Optional[dict]:

        incident = session_store.get_session(session_id)

        if incident is None:
            return None

        session_store.add_timeline_event(
            session_id,
            "Voice input received",
            f"Transcript submitted: {transcript}",
        )

        updated = session_store.update_session(
            session_id,
            {"transcript": transcript}
        )

        if updated is None:
            return None

        processed = orchestrator.process_incident(updated)

        session_store.update_session(session_id, processed)

        session_store.add_timeline_event(
            session_id,
            "Incident re-evaluated",
            f"Classified as {processed.get('incident_type')} with severity {processed.get('severity')}.",
        )

        self.save_sessions()

        return session_store.get_session(session_id)

    def save_evidence(self, session_id: str, file) -> Optional[dict]:

        incident = session_store.get_session(session_id)

        if incident is None:
            return None

        original_name = file.filename or "uploaded_file"

        safe_name = f"{uuid.uuid4()}_{original_name}"

        save_path = os.path.join(self.upload_dir, safe_name)

        with open(save_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        evidence_item = {
            "file_name": original_name,
            "file_type": file.content_type or "application/octet-stream",
            "file_path": save_path,
        }

        updated = session_store.add_evidence(session_id, evidence_item)

        if updated is None:
            return None

        session_store.add_timeline_event(
            session_id,
            "Evidence uploaded",
            f"Uploaded file: {original_name} ({file.content_type or 'unknown type'})",
        )

        processed = orchestrator.process_incident(updated)

        session_store.update_session(session_id, processed)

        session_store.add_timeline_event(
            session_id,
            "Evidence processed",
            f"Incident re-evaluated after evidence upload. Current type: {processed.get('incident_type')}.",
        )

        self.save_sessions()

        return session_store.get_session(session_id)

    def update_dispatch(self, session_id: str, status: str, units: list, eta: int):

        incident = self.get_incident(session_id)

        if not incident:
            return None

        incident["dispatch_status"] = status
        incident["assigned_units"] = units
        incident["eta_seconds"] = eta

        session_store.update_session(session_id, incident)

        self.save_sessions()

        return incident


session_manager = SessionManager()