"""Only read the two inference settings, never backend credentials."""
import os
from pathlib import Path


def load_settings():
    path = Path(__file__).resolve().parent.parent / "config/.env"
    if path.exists():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if sep and key.strip() in {"AI_TOKEN", "LOCAL_MODEL_VERSION"} and value.strip():
                os.environ.setdefault(key.strip(), value.strip().strip("'\""))
