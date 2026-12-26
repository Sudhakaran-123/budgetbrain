from functools import wraps
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from root.db import mongo

mdb = mongo.db


def getUserRecord(userId: str):
    """
    Look up user by ID with support for active status and role.
    """
    return mdb.users.find_one({"_id": userId})


def adminRequired(fn):
    """
    Decorator to enforce admin privileges on sensitive administrative endpoints.
    Verifies JWT token, then queries trusted server-side user record for role == 'admin'.
    Returns plain dict + status code for Flask-RESTful compatibility.
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        userId = get_jwt_identity()
        userDoc = getUserRecord(userId)

        if not userDoc:
            return {
                "status": 0,
                "msg": "User account not found",
                "error": "unauthorized",
            }, 401

        if userDoc.get("status") == "removed" or not userDoc.get("isActive", True):
            return {
                "status": 0,
                "msg": "Account has been deactivated or removed. Please contact an administrator.",
                "error": "account_deactivated",
            }, 403

        userRole = userDoc.get("role", "user")
        if userRole != "admin":
            return {
                "status": 0,
                "msg": "Administrator privileges required to perform this action.",
                "error": "forbidden",
            }, 403

        return fn(*args, **kwargs)

    return wrapper
