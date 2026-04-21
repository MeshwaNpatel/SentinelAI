"""
Voice routes powered by Nova Sonic.

POST /voice/transcribe/{session_id}
  - Accepts raw audio (multipart file upload)
  - Runs Nova Sonic STT -> returns transcription text + optional AI audio

POST /voice/speak
  - Accepts text body
  - Runs Nova Sonic TTS -> returns audio/lpcm bytes

WebSocket /voice/ws/{session_id}
  - Real-time audio streaming for triage chat
  - Browser sends audio chunks, backend returns transcription + AI voice
"""

import asyncio
import base64
import io
import struct
import wave
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import Response

from app.services.nova.sonic_service import nova_sonic_service
from app.services.session.session_manager import session_manager

router = APIRouter(prefix="/voice", tags=["voice-sonic"])


# ── Helpers ────────────────────────────────────────────────────────────────────

def _to_pcm(audio_bytes: bytes, content_type: str) -> bytes:
    """
    Convert uploaded audio to raw PCM (16kHz, 16-bit, mono).
    Handles WAV with resampling via audioop (stdlib, no ffmpeg needed).
    """
    if content_type in ("audio/wav", "audio/wave", "audio/x-wav") or audio_bytes[:4] == b"RIFF":
        try:
            import audioop
            with wave.open(io.BytesIO(audio_bytes)) as wf:
                src_rate = wf.getframerate()
                n_channels = wf.getnchannels()
                sample_width = wf.getsampwidth()
                pcm = wf.readframes(wf.getnframes())

                # Stereo → mono
                if n_channels == 2:
                    pcm = audioop.tomono(pcm, sample_width, 0.5, 0.5)

                # Convert to 16-bit if needed
                if sample_width != 2:
                    pcm = audioop.lin2lin(pcm, sample_width, 2)

                # Resample to 16kHz if needed
                if src_rate != 16000:
                    pcm, _ = audioop.ratecv(pcm, 2, 1, src_rate, 16000, None)

                return pcm
        except Exception as e:
            print(f"[_to_pcm] WAV parse error: {e}")
    # Unknown format — pass through
    return audio_bytes


# ── REST: Nova Sonic status ────────────────────────────────────────────────────

@router.get("/status")
async def nova_sonic_status():
    """
    Returns Nova Sonic availability and RAG index status.
    Used by frontend to show accurate AI capability indicators.
    """
    from app.services.nova.embeddings_service import embeddings_service
    return {
        "nova_sonic_available": nova_sonic_service.is_available(),
        "nova_sonic_model": nova_sonic_service.MODEL_ID,
        "rag_available": embeddings_service.is_available(),
        "rag_model": embeddings_service.MODEL_ID,
        "rag_docs_indexed": len(embeddings_service._index),
    }


# ── REST: Transcribe audio ─────────────────────────────────────────────────────

@router.post("/transcribe/{session_id}")
async def transcribe_audio(
    session_id: str,
    file: UploadFile = File(...),
    use_case: str = Form(default="intake"),
):
    """
    Transcribe caller audio using Nova Sonic.

    - use_case: "intake" (initial emergency report) | "triage" (triage answer)
    - Returns: { transcription, ai_audio_b64, sonic_used }
    """
    incident = session_manager.get_incident(session_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident session not found")

    audio_bytes = await file.read()
    pcm_bytes = _to_pcm(audio_bytes, file.content_type or "")

    transcription = ""
    ai_audio_b64: Optional[str] = None
    sonic_used = nova_sonic_service.is_available()

    if sonic_used:
        transcription, ai_audio = await nova_sonic_service.transcribe(pcm_bytes, use_case=use_case)
        if ai_audio:
            ai_audio_b64 = base64.b64encode(ai_audio).decode("utf-8")
    else:
        # Nova Sonic unavailable — caller must provide text via fallback
        print("[voice_sonic] Nova Sonic not available — returning empty transcription for fallback.")

    return {
        "transcription": transcription,
        "ai_audio_b64": ai_audio_b64,
        "sonic_used": sonic_used,
        "session_id": session_id,
    }


# ── REST: Text-to-Speech (triage question → spoken audio) ─────────────────────

@router.post("/speak")
async def speak_text(text: str = Form(...)):
    """
    Convert a triage question to spoken audio using Nova Sonic TTS.
    Returns raw audio/lpcm (24kHz, 16-bit, mono) for browser playback.
    """
    if not nova_sonic_service.is_available():
        raise HTTPException(status_code=503, detail="Nova Sonic not available")

    audio_bytes = await nova_sonic_service.speak_question(text)
    if not audio_bytes:
        raise HTTPException(status_code=500, detail="TTS generation failed")

    return Response(content=audio_bytes, media_type="audio/lpcm")


# ── WebSocket: Real-time triage voice session ──────────────────────────────────

@router.websocket("/ws/{session_id}")
async def voice_websocket(websocket: WebSocket, session_id: str):
    """
    Real-time bidirectional voice channel for triage.

    Protocol (JSON messages over WebSocket):
      Client -> Server:
        { "type": "audio", "data": "<base64 audio>", "use_case": "triage" }
        { "type": "ping" }

      Server -> Client:
        { "type": "transcription", "text": "...", "ai_audio": "<b64 or null>" }
        { "type": "error", "message": "..." }
        { "type": "pong" }
        { "type": "sonic_status", "available": true/false }
    """
    await websocket.accept()

    incident = session_manager.get_incident(session_id)
    if not incident:
        await websocket.send_json({"type": "error", "message": "Session not found"})
        await websocket.close()
        return

    # Announce Nova Sonic availability immediately on connect
    await websocket.send_json({
        "type": "sonic_status",
        "available": nova_sonic_service.is_available(),
    })

    try:
        while True:
            msg = await websocket.receive_json()
            msg_type = msg.get("type", "")

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})

            elif msg_type == "audio":
                audio_b64 = msg.get("data", "")
                use_case = msg.get("use_case", "triage")

                if not audio_b64:
                    await websocket.send_json({"type": "error", "message": "No audio data"})
                    continue

                try:
                    audio_bytes = base64.b64decode(audio_b64)
                except Exception:
                    await websocket.send_json({"type": "error", "message": "Invalid base64 audio"})
                    continue

                if nova_sonic_service.is_available():
                    transcription, ai_audio = await nova_sonic_service.transcribe(
                        audio_bytes, use_case=use_case
                    )
                    ai_audio_b64 = base64.b64encode(ai_audio).decode("utf-8") if ai_audio else None
                    await websocket.send_json({
                        "type": "transcription",
                        "text": transcription,
                        "ai_audio": ai_audio_b64,
                        "sonic_used": True,
                    })
                else:
                    # Fallback — tell client to use browser STT
                    await websocket.send_json({
                        "type": "transcription",
                        "text": "",
                        "ai_audio": None,
                        "sonic_used": False,
                        "fallback": "Use browser speech recognition",
                    })

            else:
                await websocket.send_json({"type": "error", "message": f"Unknown type: {msg_type}"})

    except WebSocketDisconnect:
        print(f"[voice_sonic WS] Client disconnected: {session_id}")
    except Exception as exc:
        print(f"[voice_sonic WS] Error: {exc}")
        try:
            await websocket.send_json({"type": "error", "message": str(exc)})
        except Exception:
            pass
