import datetime
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity
from root.db import mongo
from root.libs.audit_logger import logAuditActivity
from root.users.bills import checkAndGenerateBillReminders

mdb = mongo.db


class UserNotifications(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        checkAndGenerateBillReminders(userId)

        filterMode = (flask_request.args.get("filter") or "all").strip().lower()
        userFilter = {"$or": [{"userId": userId}, {"user_id": userId}], "status": {"$ne": "removed"}}
        if filterMode == "unread":
            userFilter["isRead"] = False
        elif filterMode == "read":
            userFilter["isRead"] = True

        notificationsCursor = (
            mdb.notifications.find(userFilter)
            .sort([("createdAt", -1), ("created_at", -1)])
            .limit(50)
        )
        notifList = []
        for n in notificationsCursor:
            isRead = n.get("isRead", False)
            notifList.append({
                "_id": n.get("_id"),
                "title": n.get("title"),
                "message": n.get("message"),
                "type": n.get("type", "info"),
                "relatedId": (n.get("metadata") or {}).get("relatedId"),
                "isRead": isRead,
                "createdAt": str(n.get("createdAt") or n.get("created_at") or ""),
            })

        unreadCount = mdb.notifications.count_documents({
            "$or": [{"userId": userId}, {"user_id": userId}],
            "status": {"$ne": "removed"},
            "isRead": False,
        })

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "list": notifList,
                "unreadCount": unreadCount,
                "total": len(notifList),
            },
        }

    @jwt_required()
    def put(self):
        userId = get_jwt_identity()
        inputData = flask_request.get_json(silent=True) or {}
        notifId = inputData.get("_id")

        userFilter = {"$or": [{"userId": userId}, {"user_id": userId}]}

        if notifId == "all" or not notifId:
            mdb.notifications.update_many(
                userFilter,
                {"$set": {"isRead": True}},
            )
        else:
            mdb.notifications.update_one(
                {"_id": notifId, "$or": [{"userId": userId}, {"user_id": userId}]},
                {"$set": {"isRead": True}},
            )

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="notification_read",
            entityType="notification",
            entityId=notifId or "all",
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Notification(s) marked as read",
            "payload": {},
        }

    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        notifId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")

        if not notifId:
            return {"status": 0, "msg": "Notification ID is required"}, 400

        now = datetime.datetime.now()
        userFilter = {"$or": [{"userId": userId}, {"user_id": userId}], "status": {"$ne": "removed"}}
        if notifId == "all":
            mdb.notifications.update_many(
                userFilter,
                {"$set": {"status": "removed", "deletedAt": now}},
            )
        else:
            mdb.notifications.update_one(
                {"_id": notifId, "$or": [{"userId": userId}, {"user_id": userId}]},
                {"$set": {"status": "removed", "deletedAt": now}},
            )

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="notification_deleted",
            entityType="notification",
            entityId=notifId,
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Notification deleted",
            "payload": {},
        }
