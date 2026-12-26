import time
from functools import wraps
from collections import defaultdict
from flask import request as flask_request

# Simple thread-safe-enough in-memory sliding window rate limiter per IP + endpoint
_requestLog = defaultdict(list)


def rateLimit(maxRequests: int = 30, windowSeconds: int = 60):
    """
    Decorator to rate limit API endpoints by client IP and route path.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            clientIp = flask_request.headers.get("X-Forwarded-For", flask_request.remote_addr or "unknown").split(",")[0].strip()
            key = f"{clientIp}:{flask_request.path}"
            now = time.time()
            cutoff = now - windowSeconds
            recent = [ts for ts in _requestLog[key] if ts > cutoff]
            if len(recent) >= maxRequests:
                return {
                    "status": 0,
                    "msg": f"Too many requests. Please wait {windowSeconds} seconds and try again.",
                    "error": "rate_limit_exceeded",
                }, 429
            recent.append(now)
            _requestLog[key] = recent
            return fn(*args, **kwargs)
        return wrapper
    return decorator
