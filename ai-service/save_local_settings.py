"""Run from the PowerShell session holding your keys. Only named variables are copied."""
import os
import re
from pathlib import Path
import secrets

HERE = Path(__file__).resolve().parent
SPRING = HERE.parent / "config/application.properties"
PYTHON = HERE.parent / "config/.env"
KEYS = """DB_URL DB_USER DB_PASSWORD JWT_SECRET JWT_SECONDS ADMIN_EMAIL ADMIN_PASSWORD
DEMO_PASSWORD WEB_URL CLOUDINARY_URL PLANT_ID_API_KEY PLANT_ID_USER_LIMIT PLANT_ID_CREDIT_LIMIT
API_DOCS FARMER_ENABLED DELIVERY
LLM_API_KEY LLM_MODEL LLM_PROVIDER EMBEDDING_API_KEY QDRANT_HOST QDRANT_API_KEY SMTP_HOST SMTP_PORT SMTP_USER
SMTP_PASSWORD RAZORPAY_KEY_ID RAZORPAY_SECRET RAZORPAY_WEBHOOK_SECRET AI_URL AI_TOKEN""".split()


def save(path, keys, defaults):
    path.parent.mkdir(exist_ok=True)
    lines = path.read_text(encoding="utf-8-sig").splitlines() if path.exists() else []
    for key in keys:
        existing = next((i for i, line in enumerate(lines) if line.startswith(key + "=")), None)
        value = os.getenv(key)
        if not value and existing is not None:
            continue
        value = value or defaults.get(key)
        if not value:
            if "# " + key + "=" not in lines:
                lines.append("# " + key + "=")
            continue
        if "\n" in value or "\r" in value:
            raise ValueError("Expected one line for " + key)
        if path == SPRING:
            value = value.replace("\\", "\\\\")
            value = re.sub(r"[^\x00-\x7f]", lambda m: re.sub(
                r"....", lambda unit: "\\u" + unit.group(), m.group().encode("utf-16-be").hex()
            ), value)
        line = key + "=" + value
        if existing is None:
            if "# " + key + "=" in lines:
                lines.remove("# " + key + "=")
            lines.append(line)
        else:
            lines[existing] = line
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    token = None
    for path in (SPRING, PYTHON):
        if path.exists():
            token = next((line.partition("=")[2] for line in path.read_text().splitlines()
                          if line.startswith("AI_TOKEN=")), None)
            if token:
                break
    token = token or secrets.token_urlsafe(32)
    save(SPRING, KEYS, {"JWT_SECRET": secrets.token_urlsafe(48), "AI_TOKEN": token,
                       "PLANT_ID_USER_LIMIT": "20", "LLM_PROVIDER": "openrouter",
                       "LLM_MODEL": "openrouter/free"})
    save(PYTHON, ["LOCAL_MODEL_VERSION", "AI_TOKEN"],
         {"LOCAL_MODEL_VERSION": "experimental", "AI_TOKEN": token})
    print("Saved local settings. No values printed.")


if __name__ == "__main__":
    main()
