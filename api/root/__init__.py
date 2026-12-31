from config import Config, CORS_ORIGINS
from flask import Flask, jsonify, request as flask_request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from root.db import mongo
from root.libs.redis_session import getSession
from root.libs.server_logger import logServerError
from flask_jwt_extended import JWTManager


jwt = JWTManager()


def create_app(test_config=None):
    app = Flask(
        __name__,
        instance_relative_config=True
    )

    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    mongo.init_app(app)
    jwt.init_app(app)

    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({"status": 0, "msg": "Token has expired", "error": "token_expired"}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error_string):
        return jsonify({"status": 0, "msg": "Invalid token", "error": "invalid_token"}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(error_string):
        return jsonify({"status": 0, "msg": "Authorization token is missing", "error": "missing_token"}), 401

    @jwt.token_in_blocklist_loader
    def check_redis_session_revoked(jwt_header, jwt_payload):
        sid = jwt_payload.get("sid")
        if not sid:
            return False
        sessionData = getSession(sid)
        return sessionData is None

    @jwt.revoked_token_loader
    def revoked_token_callback(jwt_header, jwt_payload):
        return jsonify({
            "status": 0,
            "msg": "Your 24-hour session has expired. Please sign in again.",
            "error": "session_expired",
        }), 401

    allowedOrigins = (
        "*"
        if CORS_ORIGINS.strip() == "*"
        else [o.strip() for o in CORS_ORIGINS.split(",") if o.strip()]
    )
    CORS(app, resources={r"/*": {"origins": allowedOrigins}}, supports_credentials=True)

    @app.after_request
    def addSecurityHeaders(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        return response

    from root.users import users_bp

    app.register_blueprint(users_bp)

    @app.errorhandler(Exception)
    def handleUnexpectedError(err):
        if isinstance(err, HTTPException):
            return err
        logServerError(
            source="flask_server",
            message=str(err),
            level="error",
            endpoint=flask_request.path,
            statusCode=500,
        )
        return jsonify({"status": 0, "msg": "Internal server error"}), 500

    @app.route("/")
    @app.route("/health")
    def healthCheck():
        return jsonify({"status": 1, "service": "BudgetBrain API", "health": "ok"}), 200

    return app
