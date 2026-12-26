import os
from datetime import timedelta
import datetime
from json import JSONEncoder

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _parseEnvFile(filePath: str) -> dict:
    """
    Lightweight .env parser (zero external dependencies).
    Reads KEY=VALUE pairs while ignoring comments and blank lines.
    """
    values = {}
    if not os.path.isfile(filePath):
        return values
    with open(filePath, "r", encoding="utf-8") as f:
        for rawLine in f:
            line = rawLine.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key:
                values[key] = val
    return values


def _loadActiveEnvironment():
    """
    Loads environment variables based on APP_ENV ('local' or 'prod').
    1. Checks system os.environ['APP_ENV'] or APP_ENV inside api/.env (defaults to 'local').
    2. Loads api/.env.local (when APP_ENV=local) or api/.env.prod (when APP_ENV=prod).
    3. Does not overwrite variables already explicitly set in the OS environment (e.g. Render/Docker).
    """
    baseEnv = _parseEnvFile(os.path.join(_BASE_DIR, ".env"))
    activeEnv = (os.environ.get("APP_ENV") or baseEnv.get("APP_ENV") or "local").strip().lower()
    if activeEnv in ("production", "live"):
        activeEnv = "prod"

    targetEnvFile = os.path.join(_BASE_DIR, f".env.{activeEnv}")
    merged = {}
    merged.update(baseEnv)
    merged.update(_parseEnvFile(targetEnvFile))
    merged["APP_ENV"] = activeEnv

    for k, v in merged.items():
        if k not in os.environ and v != "":
            os.environ[k] = v

    return activeEnv


APP_ENV = _loadActiveEnvironment()

# Database Configuration (supports both MONGO_* and MONGODB_* env names)
MONGO_URI = os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI", "mongodb://localhost:27017/")
MONGO_DB_NAME = os.environ.get("MONGODB_DB_NAME") or os.environ.get("MONGO_DB_NAME", "bb")

# AI Configuration (Gemini Free Tier + Local Ollama fallback)
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3")

# Cloudinary Media Configuration (Optional receipt & avatar storage)
CLOUDINARY_CLOUD_NAME = os.environ.get("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_API_KEY = os.environ.get("CLOUDINARY_API_KEY", "")
CLOUDINARY_API_SECRET = os.environ.get("CLOUDINARY_API_SECRET", "")

# App & CORS Configuration
APP_URL = os.environ.get("APP_URL", "http://localhost:5173")
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*")

# Redis Session Configuration (24-hour = 86400 seconds TTL)
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
SESSION_TTL_SECONDS = int(os.environ.get("SESSION_TTL_SECONDS", 86400))
SESSION_COOKIE_NAME = os.environ.get("SESSION_COOKIE_NAME", "bb_session")
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "False").lower() == "true"

# Email / SMTP Configuration (supports both MAIL_* and SMTP_* env names)
SMTP_HOST = os.environ.get("MAIL_SERVER") or os.environ.get("SMTP_HOST", "")
SMTP_PORT = int(os.environ.get("MAIL_PORT") or os.environ.get("SMTP_PORT", 587))
SMTP_USE_TLS = (os.environ.get("MAIL_USE_TLS") or os.environ.get("SMTP_USE_TLS", "True")).lower() == "true"
SMTP_USER = os.environ.get("MAIL_USERNAME") or os.environ.get("SMTP_USER", "")
SMTP_PASS = os.environ.get("MAIL_PASSWORD") or os.environ.get("SMTP_PASS", "")
SMTP_FROM = os.environ.get("MAIL_FROM") or os.environ.get("SMTP_FROM") or SMTP_USER or "noreply@budgetbrain.app"


class CustomFlaskResponseEncoder(JSONEncoder):
    def default(self, obj):
        if isinstance(obj, (datetime.datetime, datetime.date)):
            return str(obj)
        return JSONEncoder.default(self, obj)


def customJsonEncoder(obj):
    if isinstance(obj, (datetime.datetime, datetime.date)):
        return str(obj)
    return str(obj)


class Config:
    SECRET_KEY = os.environ.get("AUTH_SECRET") or os.environ.get(
        "SECRET_KEY",
        "bb-dev-secret-key-change-in-production",
    )
    JWT_SECRET_KEY = (
        os.environ.get("JWT_SECRET_KEY")
        or os.environ.get("AUTH_SECRET")
        or "lLfWeSuwvafbrUvjm0e2Xn2JU0KdKYw73tYcDsDTPyihwxhgclQzSLVPfGyLHgWZ"
    )
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=1)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=30)
    JWT_TOKEN_LOCATION = ["headers"]
    PROPAGATE_EXCEPTIONS = True
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB max upload size
    RESTFUL_JSON = {"cls": CustomFlaskResponseEncoder}
