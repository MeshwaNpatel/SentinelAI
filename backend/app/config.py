import os
from pathlib import Path

from dotenv import load_dotenv


current_file = Path(__file__).resolve()
backend_root = current_file.parents[1]
env_path = backend_root / ".env"

load_dotenv(env_path)


class Settings:
    AWS_REGION = os.getenv("AWS_REGION", "us-east-1")
    NOVA_LITE_MODEL_ID = os.getenv("NOVA_LITE_MODEL_ID", "amazon.nova-2-lite-v1:0")
    NOVA_SONIC_MODEL_ID = os.getenv("NOVA_SONIC_MODEL_ID", "amazon.nova-sonic-v1:0")
    TITAN_EMBED_MODEL_ID = os.getenv("TITAN_EMBED_MODEL_ID", "amazon.titan-embed-text-v2:0")
    NOVA_ENABLED = os.getenv("NOVA_ENABLED", "false").lower() == "true"


settings = Settings()