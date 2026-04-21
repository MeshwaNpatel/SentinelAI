from pydantic import BaseModel


class VoiceInputRequest(BaseModel):
    session_id: str
    transcript: str