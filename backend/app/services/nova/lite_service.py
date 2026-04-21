import json
import mimetypes
import re
from pathlib import Path
from typing import Any, Dict, Generator, Optional

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.config import settings


class NovaLiteService:
    def __init__(self) -> None:
        self.enabled = settings.NOVA_ENABLED
        self.model_id = settings.NOVA_LITE_MODEL_ID
        self.region = settings.AWS_REGION
        self.client = None

        print(f"[NovaLiteService] enabled={self.enabled}, region={self.region}, model_id={self.model_id}")

        if self.enabled:
            self.client = boto3.client(
                "bedrock-runtime",
                region_name=self.region,
                config=Config(
                    read_timeout=3600,
                    connect_timeout=30,
                    retries={"max_attempts": 1},
                ),
            )

    def _extract_text(self, response: Dict[str, Any]) -> str:
        output = response.get("output", {})
        message = output.get("message", {})
        content = message.get("content", [])

        text_parts = []
        for item in content:
            if "text" in item:
                text_parts.append(item["text"])

        return "\n".join(text_parts).strip()

    def _extract_json(self, raw_text: str) -> Optional[Dict[str, Any]]:
        if not raw_text:
            return None

        cleaned = raw_text.strip()

        # Remove fenced code block markers if present
        cleaned = re.sub(r"^```json\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^```\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

        # Try direct JSON parse first
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            pass

        # Try extracting the first JSON object from the text
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError:
                return None

        return None

    def converse_json(self, prompt: str) -> Optional[Dict[str, Any]]:
        if not self.enabled or self.client is None:
            print("[NovaLiteService] converse_json skipped because Nova is disabled.")
            return None

        try:
            print("[NovaLiteService] Sending text request to Nova...")
            response = self.client.converse(
                modelId=self.model_id,
                messages=[
                    {
                        "role": "user",
                        "content": [{"text": prompt}],
                    }
                ],
                inferenceConfig={
                    "maxTokens": 700,
                    "temperature": 0.2,
                    "topP": 0.9,
                },
            )

            raw_text = self._extract_text(response)
            print(f"[NovaLiteService] Text raw response: {raw_text}")

            parsed = self._extract_json(raw_text)
            if parsed is None:
                print("[NovaLiteService] Failed to parse Nova text JSON.")
                return None

            return parsed

        except (ClientError, BotoCoreError, KeyError, TypeError, ValueError) as exc:
            print(f"[NovaLiteService] Nova text call failed, falling back: {exc}")
            return None

    def analyze_image_json(self, image_path: str, prompt: str) -> Optional[Dict[str, Any]]:
        if not self.enabled or self.client is None:
            print("[NovaLiteService] analyze_image_json skipped because Nova is disabled.")
            return None

        try:
            path = Path(image_path)
            if not path.exists():
                print(f"[NovaLiteService] Image path does not exist: {image_path}")
                return None

            mime_type, _ = mimetypes.guess_type(str(path))
            if mime_type is None or not mime_type.startswith("image/"):
                print(f"[NovaLiteService] Unsupported image type for path: {image_path}")
                return None

            image_format = mime_type.split("/")[-1].lower()
            if image_format == "jpg":
                image_format = "jpeg"

            image_bytes = path.read_bytes()

            print(f"[NovaLiteService] Sending image request to Nova for {image_path}...")

            response = self.client.converse(
                modelId=self.model_id,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"text": prompt},
                            {
                                "image": {
                                    "format": image_format,
                                    "source": {"bytes": image_bytes},
                                }
                            },
                        ],
                    }
                ],
                inferenceConfig={
                    "maxTokens": 700,
                    "temperature": 0.2,
                    "topP": 0.9,
                },
            )

            raw_text = self._extract_text(response)
            print(f"[NovaLiteService] Image raw response: {raw_text}")

            parsed = self._extract_json(raw_text)
            if parsed is None:
                print("[NovaLiteService] Failed to parse Nova image JSON.")
                return None

            return parsed

        except (ClientError, BotoCoreError, KeyError, TypeError, ValueError) as exc:
            print(f"[NovaLiteService] Nova image call failed, falling back: {exc}")
            return None


    def converse_stream(self, prompt: str) -> Generator[str, None, None]:
        """Stream text chunks from Nova Lite using converse_stream API."""
        if not self.enabled or self.client is None:
            yield "[Nova Lite not available]"
            return
        try:
            response = self.client.converse_stream(
                modelId=self.model_id,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={"maxTokens": 1024, "temperature": 0.2, "topP": 0.9},
            )
            stream = response.get("stream")
            if not stream:
                return
            for event in stream:
                if "contentBlockDelta" in event:
                    delta = event["contentBlockDelta"].get("delta", {})
                    text = delta.get("text", "")
                    if text:
                        yield text
        except (ClientError, BotoCoreError, Exception) as exc:
            print(f"[NovaLiteService] converse_stream error: {exc}")
            return


nova_lite_service = NovaLiteService()