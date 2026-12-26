import json
import secrets
import datetime
import redis
from config import REDIS_URL, SESSION_TTL_SECONDS

_redisClient = None


def getRedisClient():
    global _redisClient
    if _redisClient is None:
        _redisClient = redis.from_url(REDIS_URL, decode_responses=True, socket_connect_timeout=3)
    return _redisClient


def pingRedis() -> bool:
    try:
        return bool(getRedisClient().ping())
    except Exception:
        return False


def createSession(userId: str, role: str, ttlSeconds: int = SESSION_TTL_SECONDS) -> str:
    """
    Create a new 24-hour (86400s) session in Redis.
    Always generates a fresh cryptographically random session ID (session fixation protection).
    Never stores passwords or sensitive credentials in Redis.
    """
    sessionId = secrets.token_urlsafe(32)
    payload = {
        "userId": userId,
        "role": role,
        "createdAt": datetime.datetime.utcnow().isoformat(),
    }
    client = getRedisClient()
    client.set(f"bb:session:{sessionId}", json.dumps(payload), ex=int(ttlSeconds))
    return sessionId


def getSession(sessionId: str):
    """
    Retrieve an active session from Redis. Returns None if expired or missing.
    """
    if not sessionId:
        return None
    try:
        raw = getRedisClient().get(f"bb:session:{sessionId}")
        return json.loads(raw) if raw else None
    except Exception:
        return None


def getSessionTTL(sessionId: str) -> int:
    if not sessionId:
        return -2
    try:
        return int(getRedisClient().ttl(f"bb:session:{sessionId}"))
    except Exception:
        return -2


def destroySession(sessionId: str):
    """
    Immediately destroy a session in Redis on logout or revocation.
    """
    if not sessionId:
        return
    try:
        getRedisClient().delete(f"bb:session:{sessionId}")
    except Exception:
        pass
