import csv
import datetime
import hashlib
import io
import secrets
import smtplib
from email.message import EmailMessage
from flask_restful import Resource
from flask import request as flask_request, jsonify, make_response
from marshmallow import ValidationError
from root.libs import bcryptPasswordHash, uniqueId, verifyPassword
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification
from root.libs.rate_limiter import rateLimit
from root.libs.redis_session import createSession, destroySession, getSession
from root.users.__schema__ import (
    ForgotPasswordSchema,
    LoginSchema,
    RegisterSchema,
    ResetPasswordSchema,
    UpdateProfileSchema,
)
from root.db import mongo
from config import (
    APP_URL,
    COOKIE_SECURE,
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    SMTP_FROM,
    SMTP_HOST,
    SMTP_PASS,
    SMTP_PORT,
    SMTP_USE_TLS,
    SMTP_USER,
)
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    jwt_required,
    get_jwt_identity,
    get_jwt,
)

mdb = mongo.db


class RegisterByEmailForm(Resource):
    @rateLimit(maxRequests=15, windowSeconds=60)
    def post(self):
        inputData = flask_request.get_json(silent=True) or {}
        try:
            registerDetails = RegisterSchema().load(inputData)
        except ValidationError as err:
            firstError = next(iter(err.messages.values()))
            errMsg = firstError[0] if isinstance(firstError, list) else str(firstError)
            return {"status": 0, "msg": errMsg, "payload": {}}, 400

        email = registerDetails.get("email").strip().lower()
        password = registerDetails.get("password")
        fullName = registerDetails.get("fullName").strip()

        isAlreadyExists = mdb.users.find_one({"email": email})
        if isAlreadyExists:
            return {
                "status": 0,
                "msg": "An account with this email already exists!",
                "payload": {},
            }, 400

        passwordHash = bcryptPasswordHash(password)
        uid = uniqueId(digit=6, isNum=False, ref={"userId": email, "type": "register", "email": email})

        # Server-enforced role and status (cannot be overridden by request payload)
        now = datetime.datetime.now()
        userDoc = {
            "_id": uid,
            "userId": uid,
            "email": email,
            "fullName": fullName,
            "password": passwordHash,
            "currency": "INR",
            "role": "user",
            "isActive": True,
            "createdAt": now,
            "updatedAt": now,
        }
        mdb.users.insert_one(userDoc)

        # Record audit log & welcome notification
        logAuditActivity(
            userId=uid,
            actorRole="user",
            action="user_registered",
            entityType="user",
            entityId=uid,
            metadata={"email": email},
        )
        createNotification(
            userId=uid,
            title="Welcome to BudgetBrain!",
            messageText="Your account is active. Start by logging your income and setting your category budgets.",
            notificationType="success",
        )

        sessionId = createSession(uid, "user")
        accessToken = create_access_token(identity=uid, additional_claims={"sid": sessionId})
        refreshToken = create_refresh_token(identity=uid, additional_claims={"sid": sessionId})

        resp = make_response(jsonify({
            "status": 1,
            "class": "success",
            "msg": "Registration successful!",
            "payload": {
                "user": {
                    "role": "user",
                    "uid": uid,
                    "email": email,
                    "fullName": fullName,
                    "currency": "INR",
                    "isActive": True,
                    "accessToken": accessToken,
                    "refreshToken": refreshToken,
                }
            },
        }), 200)
        cookieSameSite = "None" if COOKIE_SECURE else "Lax"
        resp.set_cookie(
            SESSION_COOKIE_NAME,
            sessionId,
            max_age=SESSION_TTL_SECONDS,
            httponly=True,
            samesite=cookieSameSite,
            secure=COOKIE_SECURE,
        )
        return resp


class LoginByEmailForm(Resource):
    @rateLimit(maxRequests=20, windowSeconds=60)
    def post(self):
        inputData = flask_request.get_json(silent=True) or {}
        try:
            loginDetails = LoginSchema().load(inputData)
        except ValidationError as err:
            return {"status": 0, "msg": "Email and password are required", "payload": {}}, 400

        email = loginDetails.get("email").strip().lower()
        password = loginDetails.get("password")

        userDetails = mdb.users.find_one({"email": email})
        if not userDetails:
            logAuditActivity(
                userId="",
                actorRole="guest",
                action="login_failed",
                entityType="auth",
                status="failed",
                metadata={"email": email, "reason": "user_not_found"},
            )
            return {
                "status": 0,
                "msg": "Invalid email or password",
                "payload": {},
            }, 401

        # Check account active & non-removed status
        if userDetails.get("status") == "removed" or userDetails.get("isActive") is False:
            logAuditActivity(
                userId=userDetails.get("_id"),
                actorRole=userDetails.get("role", "user"),
                action="login_blocked",
                entityType="auth",
                status="blocked",
                metadata={"email": email, "reason": "account_deactivated"},
            )
            return {
                "status": 0,
                "msg": "Your account has been deactivated by an administrator. Please contact support.",
                "payload": {},
            }, 403

        bcryptPassword = userDetails.get("password")
        if not bcryptPassword or not verifyPassword(bcryptPassword, password):
            logAuditActivity(
                userId=userDetails.get("_id"),
                actorRole="user",
                action="login_failed",
                entityType="auth",
                status="failed",
                metadata={"email": email, "reason": "invalid_password"},
            )
            return {
                "status": 0,
                "msg": "Invalid email or password",
                "payload": {},
            }, 401

        uid = userDetails.get("_id")
        fullName = userDetails.get("fullName") or email.split("@")[0].capitalize()
        currency = userDetails.get("currency", "INR")
        role = userDetails.get("role", "user")

        # Regenerate session ID on successful login (prevents session fixation)
        oldSid = flask_request.cookies.get(SESSION_COOKIE_NAME)
        if oldSid:
            destroySession(oldSid)

        sessionId = createSession(uid, role)
        accessToken = create_access_token(identity=uid, additional_claims={"sid": sessionId})
        refreshToken = create_refresh_token(identity=uid, additional_claims={"sid": sessionId})

        # Audit successful login
        logAuditActivity(
            userId=uid,
            actorRole=role,
            action="login_success",
            entityType="auth",
            entityId=uid,
        )

        resp = make_response(jsonify({
            "status": 1,
            "class": "success",
            "msg": "Login successful!",
            "payload": {
                "user": {
                    "role": role,
                    "uid": uid,
                    "email": email,
                    "fullName": fullName,
                    "currency": currency,
                    "isActive": True,
                    "accessToken": accessToken,
                    "refreshToken": refreshToken,
                }
            },
        }), 200)
        cookieSameSite = "None" if COOKIE_SECURE else "Lax"
        resp.set_cookie(
            SESSION_COOKIE_NAME,
            sessionId,
            max_age=SESSION_TTL_SECONDS,
            httponly=True,
            samesite=cookieSameSite,
            secure=COOKIE_SECURE,
        )
        return resp


class GenerateRefreshToken(Resource):
    @jwt_required(refresh=True)
    def post(self):
        uid = get_jwt_identity()
        claims = get_jwt()
        sid = claims.get("sid")
        if sid and getSession(sid) is None:
            return {"status": 0, "msg": "Your 24-hour session has expired. Please sign in again."}, 401

        userDoc = mdb.users.find_one({"_id": uid})
        if not userDoc or userDoc.get("status") == "removed" or userDoc.get("isActive") is False:
            return {"status": 0, "msg": "Session invalid or account deactivated"}, 401

        newAccessToken = create_access_token(identity=uid, additional_claims={"sid": sid} if sid else None)
        return {
            "status": 1,
            "accessToken": newAccessToken,
            "payload": {
                "accessToken": newAccessToken,
            },
        }


class CurrentUserProfile(Resource):
    @jwt_required()
    def get(self):
        uid = get_jwt_identity()
        user = mdb.users.find_one({"_id": uid}, {"password": 0})
        if not user:
            return {"status": 0, "msg": "User not found", "payload": {}}, 404

        fullName = user.get("fullName") or user.get("email", "").split("@")[0].capitalize()
        role = user.get("role", "user")
        isActive = user.get("isActive", True)

        return {
            "status": 1,
            "payload": {
                "user": {
                    "uid": user["_id"],
                    "email": user.get("email"),
                    "fullName": fullName,
                    "currency": user.get("currency", "INR"),
                    "dateFormat": user.get("dateFormat", "DD/MM/YYYY"),
                    "timezone": user.get("timezone", "Asia/Kolkata"),
                    "language": user.get("language", "en"),
                    "theme": user.get("theme", "light"),
                    "notificationsEnabled": user.get("notificationsEnabled", True),
                    "aiConsent": user.get("aiConsent", False),
                    "role": role,
                    "isActive": isActive,
                    "createdAt": user.get("createdAt") or user.get("created_at"),
                }
            },
        }


class UpdateUserProfile(Resource):
    @jwt_required()
    def put(self):
        uid = get_jwt_identity()
        inputData = flask_request.get_json(silent=True) or {}

        if inputData.get("actionType") == "clear_ai_history":
            now = datetime.datetime.now()
            mdb.ai_insights.update_many(
                {"$or": [{"userId": uid}, {"user_id": uid}], "status": {"$ne": "removed"}},
                {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
            )
            logAuditActivity(
                userId=uid,
                actorRole="user",
                action="clear_ai_history",
                entityType="ai_insights",
                entityId=uid,
            )
            return {"status": 1, "msg": "AI conversation and insights history cleared"}

        try:
            profileData = UpdateProfileSchema().load(inputData)
        except ValidationError as err:
            return {"status": 0, "msg": str(err.messages)}, 400

        user = mdb.users.find_one({"_id": uid})
        if not user:
            return {"status": 0, "msg": "User not found"}, 404

        updateFields = {}
        now = datetime.datetime.now()
        updateFields["updatedAt"] = now

        if profileData.get("fullName"):
            updateFields["fullName"] = profileData["fullName"].strip()

        for prefKey in ["currency", "dateFormat", "timezone", "language", "theme", "notificationsEnabled", "aiConsent"]:
            if prefKey in profileData:
                updateFields[prefKey] = profileData[prefKey]

        if profileData.get("newPassword"):
            currentPw = profileData.get("currentPassword")
            if not currentPw or not verifyPassword(user.get("password"), currentPw):
                return {"status": 0, "msg": "Current password is incorrect"}, 400
            updateFields["password"] = bcryptPasswordHash(profileData["newPassword"])

        if updateFields:
            mdb.users.update_one({"_id": uid}, {"$set": updateFields})
            logAuditActivity(
                userId=uid,
                actorRole=user.get("role", "user"),
                action="profile_updated",
                entityType="user",
                entityId=uid,
                metadata={"updatedFields": [k for k in updateFields.keys() if k != "password"]},
            )

        return {
            "status": 1,
            "msg": "Profile updated successfully!",
            "payload": {
                "fullName": updateFields.get("fullName", user.get("fullName")),
                "currency": updateFields.get("currency", user.get("currency", "INR")),
                "dateFormat": updateFields.get("dateFormat", user.get("dateFormat", "DD/MM/YYYY")),
                "timezone": updateFields.get("timezone", user.get("timezone", "Asia/Kolkata")),
                "language": updateFields.get("language", user.get("language", "en")),
                "theme": updateFields.get("theme", user.get("theme", "light")),
                "notificationsEnabled": updateFields.get("notificationsEnabled", user.get("notificationsEnabled", True)),
                "aiConsent": updateFields.get("aiConsent", user.get("aiConsent", False)),
            },
        }


class LogoutUser(Resource):
    @jwt_required(optional=True)
    def post(self):
        uid = get_jwt_identity()
        claims = get_jwt() if uid else {}
        sid = claims.get("sid") or flask_request.cookies.get(SESSION_COOKIE_NAME)
        if sid:
            destroySession(sid)

        if uid:
            logAuditActivity(
                userId=uid,
                actorRole="user",
                action="logout",
                entityType="auth",
                entityId=uid,
            )

        resp = make_response(jsonify({
            "status": 1,
            "msg": "Logged out successfully",
            "payload": {},
        }), 200)
        cookieSameSite = "None" if COOKIE_SECURE else "Lax"
        resp.delete_cookie(SESSION_COOKIE_NAME, samesite=cookieSameSite, secure=COOKIE_SECURE)
        return resp


class ForgotPassword(Resource):
    @rateLimit(maxRequests=10, windowSeconds=60)
    def post(self):
        inputData = flask_request.get_json(silent=True) or {}
        try:
            data = ForgotPasswordSchema().load(inputData)
        except ValidationError as err:
            firstError = next(iter(err.messages.values()))
            errMsg = firstError[0] if isinstance(firstError, list) else str(firstError)
            return {"status": 0, "msg": errMsg}, 400

        email = data["email"].strip().lower()
        user = mdb.users.find_one({"email": email})
        if not user:
            # Always return generic message to avoid user enumeration
            return {
                "status": 1,
                "msg": "If an account exists with this email, a password reset link has been generated.",
                "payload": {},
            }

        rawToken = secrets.token_urlsafe(32)
        tokenHash = hashlib.sha256(rawToken.encode("utf-8")).hexdigest()
        now = datetime.datetime.utcnow()
        expiresAt = now + datetime.timedelta(minutes=15)

        mdb.passwordResets.update_many(
            {"userId": user["_id"], "status": {"$ne": "removed"}},
            {"$set": {"status": "removed", "updatedAt": now}},
        )
        mdb.passwordResets.insert_one({
            "userId": user["_id"],
            "tokenHash": tokenHash,
            "status": "active",
            "createdAt": now,
            "expiresAt": expiresAt,
        })

        logAuditActivity(
            userId=user["_id"],
            actorRole=user.get("role", "user"),
            action="password_reset_requested",
            entityType="auth",
            entityId=user["_id"],
        )

        resetUrl = f"{APP_URL.rstrip('/')}/reset-password?token={rawToken}"
        emailSent = False
        if SMTP_HOST and SMTP_USER and SMTP_PASS:
            try:
                msg = EmailMessage()
                msg["Subject"] = "Budget Brain — Password Reset Instructions"
                msg["From"] = SMTP_FROM
                msg["To"] = email
                msg.set_content(
                    f"Hello,\n\nWe received a request to reset your Budget Brain password.\n"
                    f"Click the link below within 15 minutes to set a new password:\n\n"
                    f"{resetUrl}\n\nIf you did not request this, you can safely ignore this email."
                )
                with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
                    if SMTP_USE_TLS:
                        server.starttls()
                    server.login(SMTP_USER, SMTP_PASS)
                    server.send_message(msg)
                emailSent = True
            except Exception as smtpErr:
                print(f"SMTP error sending password reset email: {smtpErr}")

        payloadData = {
            "emailSent": emailSent,
            "expiresInMinutes": 15,
        }
        # Only expose reset token in local dev when SMTP is not configured
        if not COOKIE_SECURE and not emailSent:
            payloadData["resetUrl"] = resetUrl
            payloadData["resetToken"] = rawToken

        return {
            "status": 1,
            "msg": (
                "Password reset link has been sent to your registered email address."
                if emailSent
                else "Password reset instructions generated. Use the reset token within 15 minutes."
            ),
            "payload": payloadData,
        }


class ResetPassword(Resource):
    @rateLimit(maxRequests=10, windowSeconds=60)
    def post(self):
        inputData = flask_request.get_json(silent=True) or {}
        try:
            data = ResetPasswordSchema().load(inputData)
        except ValidationError as err:
            firstError = next(iter(err.messages.values()))
            errMsg = firstError[0] if isinstance(firstError, list) else str(firstError)
            return {"status": 0, "msg": errMsg}, 400

        tokenHash = hashlib.sha256(data["token"].strip().encode("utf-8")).hexdigest()
        resetDoc = mdb.passwordResets.find_one({"tokenHash": tokenHash, "status": {"$ne": "removed"}})

        if not resetDoc or resetDoc.get("expiresAt") < datetime.datetime.utcnow():
            return {"status": 0, "msg": "Reset token is invalid or has expired."}, 400

        newPasswordHash = bcryptPasswordHash(data["newPassword"])
        mdb.users.update_one(
            {"_id": resetDoc["userId"]},
            {"$set": {"password": newPasswordHash, "updatedAt": datetime.datetime.now()}},
        )
        mdb.passwordResets.update_many(
            {"userId": resetDoc["userId"]},
            {"$set": {"status": "removed", "usedAt": datetime.datetime.utcnow()}},
        )

        logAuditActivity(
            userId=resetDoc["userId"],
            actorRole="user",
            action="password_reset_completed",
            entityType="auth",
            entityId=resetDoc["userId"],
        )

        return {"status": 1, "msg": "Your password has been reset successfully. Please sign in."}


class ExportUserData(Resource):
    @jwt_required()
    def get(self):
        uid = get_jwt_identity()
        args = flask_request.args
        module = (args.get("module") or "all").strip().lower()
        exportFormat = (args.get("format") or "json").strip().lower()
        startStr = (args.get("startDate") or "").strip()[:10]
        endStr = (args.get("endDate") or "").strip()[:10]

        user = mdb.users.find_one({"_id": uid}, {"password": 0})
        if not user:
            return {"status": 0, "msg": "User not found"}, 404

        dateFilter = {}
        try:
            if startStr:
                dateFilter["$gte"] = datetime.datetime.strptime(startStr, "%Y-%m-%d")
            if endStr:
                dateFilter["$lte"] = datetime.datetime.strptime(endStr, "%Y-%m-%d").replace(hour=23, minute=59, second=59)
        except ValueError:
            return {"status": 0, "msg": "Invalid date range format (expected YYYY-MM-DD)"}, 400

        if dateFilter.get("$gte") and dateFilter.get("$lte") and dateFilter["$gte"] > dateFilter["$lte"]:
            return {"status": 0, "msg": "startDate cannot be after endDate"}, 400

        userFilter = {"$or": [{"userId": uid}, {"user_id": uid}], "status": {"$ne": "removed"}}
        txQuery = dict(userFilter)
        if dateFilter:
            txQuery["date"] = dateFilter

        def _clean(docs):
            cleaned = []
            for d in docs:
                item = {}
                for k, v in d.items():
                    if k in ["password", "tokenHash", "user_id"]:
                        continue
                    item[k] = str(v) if isinstance(v, datetime.datetime) else v
                cleaned.append(item)
            return cleaned

        moduleMap = {
            "transactions": _clean(mdb.transactions.find(txQuery)),
            "budgets": _clean(mdb.budgets.find(userFilter)),
            "goals": _clean(mdb.goals.find({"userId": uid, "status": {"$ne": "removed"}})),
            "bills": _clean(mdb.bill_reminders.find({"userId": uid, "status": {"$ne": "removed"}})),
            "recurring": _clean(mdb.recurringTransactions.find({"userId": uid, "status": {"$ne": "removed"}})),
            "categories": _clean(mdb.categories.find({"userId": uid, "status": {"$ne": "removed"}})),
        }

        logAuditActivity(
            userId=uid,
            actorRole=user.get("role", "user"),
            action="data_exported",
            entityType="export",
            entityId=module,
            metadata={"format": exportFormat, "module": module},
        )

        if exportFormat == "csv":
            output = io.StringIO()
            writer = csv.writer(output)
            if module != "all" and module in moduleMap:
                rows = moduleMap[module]
                if rows:
                    headers = list(rows[0].keys())
                    writer.writerow(headers)
                    for r in rows:
                        writer.writerow([r.get(h, "") for h in headers])
                else:
                    writer.writerow(["message"])
                    writer.writerow(["No records found"])
            else:
                writer.writerow(["module", "id", "title_or_category", "amount", "date", "status"])
                for modName, rows in moduleMap.items():
                    for r in rows:
                        writer.writerow([
                            modName,
                            r.get("_id", ""),
                            r.get("billName") or r.get("title") or r.get("name") or r.get("category") or "",
                            r.get("amount") or r.get("budgetAmount") or r.get("targetAmount") or "",
                            r.get("date") or r.get("dueDate") or r.get("targetDate") or r.get("createdAt") or "",
                            r.get("status", ""),
                        ])
            resp = make_response(output.getvalue(), 200)
            resp.headers["Content-Type"] = "text/csv; charset=utf-8"
            resp.headers["Content-Disposition"] = f"attachment; filename=budgetbrain_{module}_{datetime.date.today()}.csv"
            return resp

        if module != "all" and module in moduleMap:
            return {"status": 1, "msg": "Data exported successfully", "payload": {module: moduleMap[module]}}

        exportPayload = {
            "exportedAt": str(datetime.datetime.now()),
            "profile": {
                "uid": user.get("_id"),
                "email": user.get("email"),
                "fullName": user.get("fullName"),
                "currency": user.get("currency", "INR"),
                "timezone": user.get("timezone", "Asia/Kolkata"),
            },
            **moduleMap,
        }
        return {"status": 1, "msg": "Data exported successfully", "payload": exportPayload}


class DeleteAccount(Resource):
    @jwt_required()
    def delete(self):
        uid = get_jwt_identity()
        user = mdb.users.find_one({"_id": uid})
        if not user:
            return {"status": 0, "msg": "User not found"}, 404

        now = datetime.datetime.now()
        userFilter = {"$or": [{"userId": uid}, {"user_id": uid}]}
        softDeleteSet = {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}}
        mdb.transactions.update_many(userFilter, softDeleteSet)
        mdb.budgets.update_many(userFilter, softDeleteSet)
        mdb.categories.update_many({"userId": uid}, softDeleteSet)
        mdb.goals.update_many({"userId": uid}, softDeleteSet)
        mdb.bill_reminders.update_many({"userId": uid}, softDeleteSet)
        mdb.recurringTransactions.update_many({"userId": uid}, softDeleteSet)
        mdb.notifications.update_many(userFilter, softDeleteSet)
        mdb.ai_insights.update_many(userFilter, softDeleteSet)
        mdb.passwordResets.update_many({"userId": uid}, softDeleteSet)
        mdb.users.update_one(
            {"_id": uid},
            {"$set": {"status": "removed", "isActive": False, "deletedAt": now, "updatedAt": now}},
        )

        logAuditActivity(
            userId=uid,
            actorRole=user.get("role", "user"),
            action="account_deleted",
            entityType="user",
            entityId=uid,
        )
        return {"status": 1, "msg": "Your account and all associated data have been permanently deleted."}
