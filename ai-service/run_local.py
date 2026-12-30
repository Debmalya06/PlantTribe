"""Start Plant Doctor and Spring Boot together for local development."""
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import time
from urllib.request import urlopen
from local_settings import load_settings


ROOT = Path(__file__).resolve().parent
URL = "http://127.0.0.1:8000"


def main():
    maven = shutil.which("mvn")
    if not maven:
        raise SystemExit("Maven is required. Add mvn to PATH.")
    for port in (8000, 8080):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Port {port} is in use. Stop the existing service first.")
    load_settings()
    env = dict(os.environ, AI_URL=URL, AI_TOKEN=os.getenv("AI_TOKEN") or secrets.token_urlsafe(32))
    backend_env = env.copy()
    settings = ROOT.parent / "config/application.properties"
    configured = set()
    if settings.exists():
        for line in settings.read_text(encoding="utf-8-sig").splitlines():
            name, sep, value = line.partition("=")
            if sep and value.strip() and not name.startswith("#"):
                configured.add(name.strip())
    if "PLANT_ID_USER_LIMIT" not in configured:
        backend_env.setdefault("PLANT_ID_USER_LIMIT", "20")
    env.setdefault("LOCAL_MODEL_VERSION", "experimental")
    for name in list(env):
        if name.startswith(("JWT_", "PLANT_ID_", "LLM_", "DB_", "CLOUDINARY_", "SMTP_", "ADMIN_", "RAZORPAY_", "QDRANT_", "EMBEDDING_", "OPENAI_")):
            env.pop(name)
    if not backend_env.get("JWT_SECRET", "").strip() and "JWT_SECRET" not in configured:
        backend_env["JWT_SECRET"] = secrets.token_urlsafe(32)
        print("Using a temporary local JWT_SECRET. Sign in again after restarting.", flush=True)
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=ROOT, env=env,
    )
    try:
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            if server.poll() is not None:
                raise SystemExit("Plant Doctor failed to start. Check the log above.")
            try:
                with urlopen(URL + "/health", timeout=2) as response:
                    health = json.load(response)
            except OSError:
                time.sleep(1)
                continue
            print("Plant Doctor readiness", health, flush=True)
            return subprocess.call([maven, "spring-boot:run"], cwd=ROOT.parent / "backend", env=backend_env)
        raise SystemExit("Timed out waiting for Plant Doctor.")
    finally:
        if server.poll() is None:
            server.terminate()
            server.wait()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
