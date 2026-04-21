"""
Nova Sonic Service — Amazon Nova Sonic (amazon.nova-sonic-v1:0) integration
Uses InvokeModelWithBidirectionalStream via raw HTTP/2 + AWS SigV4 signing.

Nova Sonic is Amazon's real-time speech-to-speech model on Bedrock.

Wire format for each sent event (two nested EventStream frames):
  OUTER frame: headers=(:date type8, :chunk-signature type6), payload=INNER_FRAME
  INNER frame: headers=(:event-type "chunk", :content-type "application/octet-stream",
                        :message-type "event"), payload=Nova Sonic JSON bytes

Each OUTER frame is signed using the prior event's signature (chained from the
initial HTTP request signature), as required by STREAMING-AWS4-HMAC-SHA256-EVENTS.
"""

import base64
import binascii
import hashlib
import hmac
import json
import struct
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple

import boto3
import httpx

from app.config import settings


# ── AWS SigV4 helpers ─────────────────────────────────────────────────────────

def _sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _sign_bytes(key: bytes, msg: bytes) -> bytes:
    return hmac.new(key, msg, hashlib.sha256).digest()


def _get_signing_key(secret_key: str, date_str: str, region: str, service: str) -> bytes:
    k_date = _sign(("AWS4" + secret_key).encode("utf-8"), date_str)
    k_region = _sign(k_date, region)
    k_service = _sign(k_region, service)
    return _sign(k_service, "aws4_request")


def _build_sigv4_headers(
    method: str,
    url: str,
    region: str,
    service: str,
    access_key: str,
    secret_key: str,
    session_token: Optional[str] = None,
) -> Tuple[dict, str, str, str, bytes]:
    """
    Build SigV4-signed headers for InvokeModelWithBidirectionalStream.

    Returns:
        (headers, amz_date, credential_scope, initial_signature_hex, signing_key)
    """
    from urllib.parse import urlparse, quote
    now = datetime.now(timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_str = now.strftime("%Y%m%d")

    parsed = urlparse(url)
    host = parsed.netloc
    raw_path = parsed.path or "/"
    canon_uri = "/".join(quote(seg, safe="") for seg in raw_path.split("/"))

    # STREAMING-AWS4-HMAC-SHA256-EVENTS is required for bidirectional event streams
    STREAMING_SHA256 = "STREAMING-AWS4-HMAC-SHA256-EVENTS"

    headers = {
        "host": host,
        "x-amz-date": amz_date,
        "x-amz-content-sha256": STREAMING_SHA256,
        "content-type": "application/vnd.amazon.eventstream",
    }
    if session_token:
        headers["x-amz-security-token"] = session_token

    signed_headers = ";".join(sorted(headers.keys()))
    canon_headers = "".join(f"{k}:{headers[k]}\n" for k in sorted(headers.keys()))

    canonical_request = "\n".join([
        method.upper(),
        canon_uri,
        "",  # no query string
        canon_headers,
        signed_headers,
        STREAMING_SHA256,
    ])

    credential_scope = f"{date_str}/{region}/{service}/aws4_request"
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        credential_scope,
        hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
    ])

    signing_key = _get_signing_key(secret_key, date_str, region, service)
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    headers["authorization"] = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    return headers, amz_date, credential_scope, signature, signing_key


# ── AWS Event Stream encoding ─────────────────────────────────────────────────

def _crc32(data: bytes) -> int:
    return binascii.crc32(data) & 0xFFFFFFFF


def _encode_header_str(name: str, value: str) -> bytes:
    """Encode a string header (type 7)."""
    n = name.encode("utf-8")
    v = value.encode("utf-8")
    return struct.pack("B", len(n)) + n + struct.pack("B", 7) + struct.pack(">H", len(v)) + v


def _encode_header_bytes(name: str, value: bytes) -> bytes:
    """Encode a bytes/blob header (type 6)."""
    n = name.encode("utf-8")
    return struct.pack("B", len(n)) + n + struct.pack("B", 6) + struct.pack(">H", len(value)) + value


def _encode_header_timestamp(name: str, dt: datetime) -> bytes:
    """Encode a timestamp header (type 8) as int64 milliseconds since epoch."""
    n = name.encode("utf-8")
    millis = int(dt.timestamp() * 1000)
    return struct.pack("B", len(n)) + n + struct.pack("B", 8) + struct.pack(">q", millis)


def _build_frame(headers_raw: bytes, payload: bytes) -> bytes:
    """Build a complete EventStream frame."""
    total_length = 4 + 4 + 4 + len(headers_raw) + len(payload) + 4
    prelude = struct.pack(">I", total_length) + struct.pack(">I", len(headers_raw))
    prelude_crc = struct.pack(">I", _crc32(prelude))
    message_body = prelude + prelude_crc + headers_raw + payload
    message_crc = struct.pack(">I", _crc32(message_body))
    return message_body + message_crc


def _sign_event_payload(
    inner_frame: bytes,
    dt: datetime,
    amz_date: str,
    credential_scope: str,
    prior_signature_hex: str,
    signing_key: bytes,
) -> Tuple[bytes, str]:
    """
    Sign an event payload per STREAMING-AWS4-HMAC-SHA256-EVENTS.

    Returns (signature_bytes, signature_hex).
    """
    # Encode ONLY the :date header — this is what gets hashed for the signed string
    date_header_bytes = _encode_header_timestamp(":date", dt)

    string_to_sign = (
        "AWS4-HMAC-SHA256-PAYLOAD\n"
        f"{amz_date}\n"
        f"{credential_scope}\n"
        f"{prior_signature_hex}\n"
        f"{hashlib.sha256(date_header_bytes).hexdigest()}\n"
        f"{hashlib.sha256(inner_frame).hexdigest()}"
    )

    sig = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).digest()
    return sig, sig.hex()


def _encode_signed_event(
    event_dict: dict,
    dt: datetime,
    amz_date: str,
    credential_scope: str,
    prior_signature_hex: str,
    signing_key: bytes,
) -> Tuple[bytes, str]:
    """
    Encode and sign a Nova Sonic event into the nested EventStream wire format.

    Returns (frame_bytes, new_prior_signature_hex).
    """
    # Inner frame: event-type + content-type + message-type headers, Nova Sonic JSON payload
    inner_payload = json.dumps(event_dict).encode("utf-8")
    inner_headers = (
        _encode_header_str(":event-type", "chunk")
        + _encode_header_str(":content-type", "application/octet-stream")
        + _encode_header_str(":message-type", "event")
    )
    inner_frame = _build_frame(inner_headers, inner_payload)

    # Sign the inner frame
    sig_bytes, sig_hex = _sign_event_payload(
        inner_frame, dt, amz_date, credential_scope, prior_signature_hex, signing_key
    )

    # Outer frame: :date + :chunk-signature headers, inner frame as payload
    outer_headers = (
        _encode_header_timestamp(":date", dt)
        + _encode_header_bytes(":chunk-signature", sig_bytes)
    )
    outer_frame = _build_frame(outer_headers, inner_frame)

    return outer_frame, sig_hex


# ── Event builders ────────────────────────────────────────────────────────────

def _session_start() -> dict:
    return {"event": {"sessionStart": {"inferenceConfiguration": {
        "maxTokens": 1024, "topP": 0.95, "temperature": 0.7,
    }}}}


def _prompt_start(prompt_name: str) -> dict:
    return {"event": {"promptStart": {
        "promptName": prompt_name,
        "textOutputConfiguration": {"mediaType": "text/plain"},
        "audioOutputConfiguration": {
            "mediaType": "audio/lpcm",
            "sampleRateHertz": 24000,
            "sampleSizeBits": 16,
            "channelCount": 1,
            "voiceId": "tiffany",
            "encoding": "base64",
            "audioType": "SPEECH",
        },
    }}}


def _content_start_text(prompt_name: str, content_name: str, role: str) -> dict:
    return {"event": {"contentStart": {
        "promptName": prompt_name,
        "contentName": content_name,
        "type": "TEXT",
        "interactive": False,
        "role": role,
        "textInputConfiguration": {"mediaType": "text/plain"},
    }}}


def _content_start_audio(prompt_name: str, content_name: str) -> dict:
    return {"event": {"contentStart": {
        "promptName": prompt_name,
        "contentName": content_name,
        "type": "AUDIO",
        "interactive": True,
        "role": "USER",
        "audioInputConfiguration": {
            "mediaType": "audio/lpcm",
            "sampleRateHertz": 16000,
            "sampleSizeBits": 16,
            "channelCount": 1,
            "audioType": "SPEECH",
            "encoding": "base64",
        },
    }}}


def _audio_input(prompt_name: str, content_name: str, audio_b64: str) -> dict:
    return {"event": {"audioInput": {
        "promptName": prompt_name, "contentName": content_name, "content": audio_b64,
    }}}


def _text_input(prompt_name: str, content_name: str, text: str) -> dict:
    return {"event": {"textInput": {
        "promptName": prompt_name, "contentName": content_name, "content": text,
    }}}


def _content_end(prompt_name: str, content_name: str) -> dict:
    return {"event": {"contentEnd": {
        "promptName": prompt_name, "contentName": content_name,
    }}}


def _prompt_end(prompt_name: str) -> dict:
    return {"event": {"promptEnd": {"promptName": prompt_name}}}


def _session_end() -> dict:
    return {"event": {"sessionEnd": {}}}


# ── Response event parser ─────────────────────────────────────────────────────

def _parse_response_stream(data: bytes) -> list:
    """Parse AWS Event Stream frames from raw bytes. Returns list of event dicts."""
    events = []
    offset = 0
    while offset + 12 <= len(data):
        try:
            total_length = struct.unpack(">I", data[offset:offset + 4])[0]
            headers_length = struct.unpack(">I", data[offset + 4:offset + 8])[0]
            if offset + total_length > len(data):
                break
            payload_start = offset + 12 + headers_length
            payload_end = offset + total_length - 4
            if payload_start < payload_end:
                try:
                    event = json.loads(data[payload_start:payload_end].decode("utf-8"))
                    events.append(event)
                except (json.JSONDecodeError, UnicodeDecodeError):
                    pass
            offset += total_length
        except struct.error:
            break
    return events


# ── Nova Sonic Service ────────────────────────────────────────────────────────

class NovaSonicService:
    """
    Amazon Nova Sonic integration for SentinelAI.

    Capabilities:
    - transcribe(audio_bytes) → (text, ai_audio_bytes)
      Sends caller audio to Nova Sonic, returns transcription + optional AI voice
    - speak_question(text) → audio_bytes
      Converts a triage question to Nova Sonic spoken audio (TTS)

    Falls back gracefully (returns empty string / None) when:
    - NOVA_ENABLED=false in .env
    - AWS credentials not available
    - Network / API errors
    """

    MODEL_ID = settings.NOVA_SONIC_MODEL_ID

    SYSTEM_PROMPTS = {
        "intake": (
            "You are SentinelAI, an AI emergency dispatcher. "
            "The caller is reporting an emergency. "
            "Listen carefully and transcribe exactly what they say. "
            "Transcribe the caller's spoken words accurately. Do not add commentary."
        ),
        "triage": (
            "You are SentinelAI, an AI emergency dispatcher conducting a triage assessment. "
            "The caller is answering an emergency triage question. "
            "Transcribe their spoken answer accurately. Do not add or omit words."
        ),
    }

    def __init__(self):
        self.enabled = settings.NOVA_ENABLED
        self.region = settings.AWS_REGION
        self.endpoint = f"https://bedrock-runtime.{self.region}.amazonaws.com"
        self._access_key: Optional[str] = None
        self._secret_key: Optional[str] = None
        self._session_token: Optional[str] = None

        if self.enabled:
            try:
                session = boto3.Session()
                creds = session.get_credentials()
                if creds:
                    resolved = creds.get_frozen_credentials()
                    self._access_key = resolved.access_key
                    self._secret_key = resolved.secret_key
                    self._session_token = resolved.token
                    print(f"[NovaSonicService] Ready — model={self.MODEL_ID}, region={self.region}")
                else:
                    print("[NovaSonicService] No AWS credentials found.")
                    self.enabled = False
            except Exception as e:
                print(f"[NovaSonicService] Credential error: {e}")
                self.enabled = False

    def is_available(self) -> bool:
        return self.enabled and self._access_key is not None

    def _build_body(
        self,
        events: list,
        amz_date: str,
        credential_scope: str,
        initial_signature: str,
        signing_key: bytes,
    ) -> bytes:
        """Encode events into signed EventStream frames."""
        frames = []
        prior_sig = initial_signature
        dt = datetime.now(timezone.utc)
        for event in events:
            frame, prior_sig = _encode_signed_event(
                event, dt, amz_date, credential_scope, prior_sig, signing_key
            )
            frames.append(frame)
        return b"".join(frames)

    async def _call_sonic(self, events: list) -> Tuple[str, Optional[bytes]]:
        """Make the HTTP/2 call to InvokeModelWithBidirectionalStream."""
        url = f"{self.endpoint}/model/{self.MODEL_ID}/invoke-with-bidirectional-stream"

        headers, amz_date, credential_scope, initial_signature, signing_key = _build_sigv4_headers(
            method="POST",
            url=url,
            region=self.region,
            service="bedrock",
            access_key=self._access_key,
            secret_key=self._secret_key,
            session_token=self._session_token,
        )

        body = self._build_body(events, amz_date, credential_scope, initial_signature, signing_key)

        transcription = ""
        ai_audio_chunks = []

        async with httpx.AsyncClient(http2=True, timeout=30.0) as client:
            async with client.stream("POST", url, headers=headers, content=body) as response:
                if response.status_code != 200:
                    body_text = await response.aread()
                    print(f"[NovaSonicService] HTTP {response.status_code}: {body_text[:200]}")
                    return "", None

                buffer = await response.aread()

        parsed_events = _parse_response_stream(buffer)
        print(f"[NovaSonicService] Response: {len(buffer)} bytes, {len(parsed_events)} events")
        for event in parsed_events:
            ev = event.get("event") or event
            event_keys = list(ev.keys())
            if any(k in ev for k in ("internalServerException", "validationException", "modelStreamErrorException", "message")):
                print(f"[NovaSonicService] Error event: {ev}")
                continue
            print(f"[NovaSonicService] Event: {event_keys}")
            if "textOutput" in ev:
                transcription += ev["textOutput"].get("content", "")
            elif "audioOutput" in ev:
                audio_b64 = ev["audioOutput"].get("content", "")
                if audio_b64:
                    try:
                        ai_audio_chunks.append(base64.b64decode(audio_b64))
                    except Exception:
                        pass

        ai_audio = b"".join(ai_audio_chunks) if ai_audio_chunks else None
        return transcription.strip(), ai_audio

    async def transcribe(
        self,
        audio_bytes: bytes,
        use_case: str = "intake",
    ) -> Tuple[str, Optional[bytes]]:
        """
        Transcribe caller audio using Nova Sonic.

        Args:
            audio_bytes: Raw PCM audio (16kHz, 16-bit, mono) or WAV bytes
            use_case: "intake" (initial report) or "triage" (answer to AI question)

        Returns:
            (transcription_text, ai_audio_response_or_None)
        """
        if not self.is_available():
            print("[NovaSonicService] Not available — skipping transcription.")
            return "", None

        try:
            prompt_name = uuid.uuid4().hex[:12]
            system_content_name = uuid.uuid4().hex[:12]
            audio_content_name = uuid.uuid4().hex[:12]
            system_text = self.SYSTEM_PROMPTS.get(use_case, self.SYSTEM_PROMPTS["intake"])
            audio_b64 = base64.b64encode(audio_bytes).decode("utf-8")

            events = [
                _session_start(),
                _prompt_start(prompt_name),
                _content_start_text(prompt_name, system_content_name, "SYSTEM"),
                _text_input(prompt_name, system_content_name, system_text),
                _content_end(prompt_name, system_content_name),
                _content_start_audio(prompt_name, audio_content_name),
                _audio_input(prompt_name, audio_content_name, audio_b64),
                _content_end(prompt_name, audio_content_name),
                _prompt_end(prompt_name),
                _session_end(),
            ]

            transcription, ai_audio = await self._call_sonic(events)
            print(f"[NovaSonicService] Transcribed ({use_case}): {transcription[:80]}")
            return transcription, ai_audio

        except Exception as exc:
            print(f"[NovaSonicService] transcribe() error: {exc}")
            return "", None

    async def speak_question(self, question_text: str) -> Optional[bytes]:
        """
        Convert a triage question to spoken audio using Nova Sonic TTS.

        Returns raw PCM audio bytes (24kHz, 16-bit, mono) or None on failure.
        The frontend can play this directly via the Web Audio API.
        """
        if not self.is_available():
            return None

        try:
            prompt_name = uuid.uuid4().hex[:12]
            system_content_name = uuid.uuid4().hex[:12]
            user_content_name = uuid.uuid4().hex[:12]

            system_text = (
                "You are a calm, clear AI emergency dispatcher. "
                "Speak the following message clearly and calmly to the caller."
            )
            events = [
                _session_start(),
                _prompt_start(prompt_name),
                _content_start_text(prompt_name, system_content_name, "SYSTEM"),
                _text_input(prompt_name, system_content_name, system_text),
                _content_end(prompt_name, system_content_name),
                _content_start_text(prompt_name, user_content_name, "USER"),
                _text_input(prompt_name, user_content_name, question_text),
                _content_end(prompt_name, user_content_name),
                _prompt_end(prompt_name),
                _session_end(),
            ]

            _, ai_audio = await self._call_sonic(events)
            return ai_audio

        except Exception as exc:
            print(f"[NovaSonicService] speak_question() error: {exc}")
            return None


nova_sonic_service = NovaSonicService()
