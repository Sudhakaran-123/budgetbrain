import datetime
import calendar
from zoneinfo import ZoneInfo
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification

mdb = mongo.db


def _userNow(userId: str) -> datetime.datetime:
    try:
        user = mdb.users.find_one({"_id": userId}, {"timezone": 1})
        tzName = (user or {}).get("timezone") or "Asia/Kolkata"
        return datetime.datetime.now(ZoneInfo(tzName)).replace(tzinfo=None)
    except Exception:
        return datetime.datetime.now()


def processDueRecurringForUser(userId: str) -> int:
    """
    Idempotently processes due active recurring schedules for the user,
    respecting user timezone, endDate, and duplicate-prevention keys.
    """
    now = _userNow(userId)
    dueItems = list(
        mdb.recurringTransactions.find({
            "userId": userId,
            "status": "active",
            "nextPaymentDate": {"$lte": now},
        })
    )
    processedCount = 0
    for item in dueItems:
        nextDt = item.get("nextPaymentDate")
        if not isinstance(nextDt, datetime.datetime):
            continue
        endDt = item.get("endDate")
        if isinstance(endDt, datetime.datetime) and nextDt > endDt:
            mdb.recurringTransactions.update_one(
                {"_id": item["_id"], "userId": userId},
                {"$set": {"status": "completed", "updatedAt": now}},
            )
            continue

        freq = item.get("frequency", "monthly")
        scheduledKey = f"{item['_id']}_{nextDt.strftime('%Y-%m-%d')}"
        alreadyExists = mdb.transactions.find_one({
            "userId": userId,
            "recurringExecutionKey": scheduledKey,
        })
        if not alreadyExists:
            txId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "recurring_tx"}, prefix="TRX")
            label = item.get("title") or item.get("description") or item.get("category")
            mdb.transactions.insert_one({
                "_id": txId,
                "userId": userId,
                "user_id": userId,
                "type": item.get("type", "expense"),
                "amount": float(item.get("amount", 0)),
                "category": item.get("category", "Bills"),
                "paymentMethod": item.get("paymentMethod", "UPI"),
                "description": f"[Recurring] {label}",
                "date": nextDt,
                "recurringId": item["_id"],
                "recurringExecutionKey": scheduledKey,
                "status": "active",
                "createdAt": now,
                "updatedAt": now,
            })
            processedCount += 1

        advancedNext = computeNextPaymentDate(nextDt, freq)
        newStatus = "completed" if (isinstance(endDt, datetime.datetime) and advancedNext > endDt) else "active"
        mdb.recurringTransactions.update_one(
            {"_id": item["_id"], "userId": userId},
            {
                "$set": {
                    "nextPaymentDate": advancedNext,
                    "nextExecutionDate": advancedNext,
                    "lastProcessedDate": nextDt,
                    "status": newStatus,
                    "updatedAt": now,
                }
            },
        )

    if processedCount > 0:
        createNotification(
            userId=userId,
            title="🔄 Recurring Transactions Processed",
            messageText=f"{processedCount} scheduled recurring transaction(s) have been recorded automatically.",
            notificationType="info",
        )
    return processedCount


def computeNextPaymentDate(currentDate: datetime.datetime, frequency: str) -> datetime.datetime:
    freq = frequency.lower()
    if freq == "daily":
        return currentDate + datetime.timedelta(days=1)
    if freq == "weekly":
        return currentDate + datetime.timedelta(weeks=1)
    if freq == "monthly":
        month = currentDate.month + 1
        year = currentDate.year
        if month > 12:
            month = 1
            year += 1
        day = min(currentDate.day, calendar.monthrange(year, month)[1])
        return currentDate.replace(year=year, month=month, day=day)
    if freq == "yearly":
        year = currentDate.year + 1
        day = min(currentDate.day, calendar.monthrange(year, currentDate.month)[1])
        return currentDate.replace(year=year, day=day)
    return currentDate + datetime.timedelta(days=30)


class RecurringTransactions(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        processDueRecurringForUser(userId)

        docs = list(
            mdb.recurringTransactions.find({"userId": userId, "status": {"$ne": "removed"}}).sort([("nextPaymentDate", 1)])
        )
        now = _userNow(userId)
        upcomingCutoff = now + datetime.timedelta(days=7)

        formatted = []
        upcomingCount = 0
        for r in docs:
            nextDt = r.get("nextExecutionDate") or r.get("nextPaymentDate")
            startDt = r.get("startDate")
            endDt = r.get("endDate")
            isDue = False
            isUpcoming = False
            if isinstance(nextDt, datetime.datetime):
                isDue = nextDt <= now and r.get("status", "active") == "active"
                isUpcoming = now < nextDt <= upcomingCutoff and r.get("status", "active") == "active"
                if isDue or isUpcoming:
                    upcomingCount += 1

            formatted.append({
                "_id": r.get("_id"),
                "title": r.get("title") or r.get("description") or r.get("category", "Recurring"),
                "type": r.get("type", "expense"),
                "amount": float(r.get("amount", 0)),
                "category": r.get("category", "Bills"),
                "paymentMethod": r.get("paymentMethod", "UPI"),
                "description": r.get("description", ""),
                "frequency": r.get("frequency", "monthly"),
                "startDate": str(startDt)[:10] if startDt else (str(nextDt)[:10] if nextDt else ""),
                "endDate": str(endDt)[:10] if endDt else None,
                "nextPaymentDate": str(nextDt)[:10] if nextDt else "",
                "nextExecutionDate": str(nextDt)[:10] if nextDt else "",
                "lastProcessedDate": str(r.get("lastProcessedDate", ""))[:10] if r.get("lastProcessedDate") else None,
                "status": r.get("status", "active"),
                "isDue": isDue,
                "isUpcoming": isUpcoming,
            })

        return {
            "status": 1,
            "msg": "Recurring transactions retrieved",
            "payload": {
                "list": formatted,
                "upcomingCount": upcomingCount,
            },
        }

    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        actionType = data.get("actionType", "save")

        # Process due recurring transactions idempotently
        if actionType == "process_due":
            processedCount = processDueRecurringForUser(userId)
            return {
                "status": 1,
                "msg": f"Processed {processedCount} due recurring transaction(s).",
                "payload": {"processedCount": processedCount},
            }

        # Toggle pause/resume
        if actionType == "toggle_status":
            recId = data.get("_id")
            newStatus = str(data.get("status", "")).strip().lower()
            if not recId or newStatus not in ["active", "paused"]:
                return {"status": 0, "msg": "Valid recurring ID and status (active/paused) required"}, 400
            now = datetime.datetime.now()
            res = mdb.recurringTransactions.update_one(
                {"_id": recId, "userId": userId, "status": {"$ne": "removed"}},
                {"$set": {"status": newStatus, "updatedAt": now}},
            )
            if res.matched_count == 0:
                return {"status": 0, "msg": "Recurring schedule not found"}, 404
            logAuditActivity(
                userId=userId,
                actorRole="user",
                action="pause_recurring" if newStatus == "paused" else "resume_recurring",
                entityType="recurring",
                entityId=recId,
            )
            return {"status": 1, "msg": f"Recurring schedule {newStatus}"}

        # Create or update recurring rule
        title = str(data.get("title") or data.get("description") or "").strip()
        txType = str(data.get("type", "expense")).strip().lower()
        category = str(data.get("category", "")).strip()
        frequency = str(data.get("frequency", "monthly")).strip().lower()
        paymentMethod = str(data.get("paymentMethod", "UPI")).strip()
        description = str(data.get("description", "")).strip()
        status = str(data.get("status", "active")).strip().lower()

        if txType not in ["income", "expense"]:
            return {"status": 0, "msg": "Type must be income or expense"}, 400
        if frequency not in ["daily", "weekly", "monthly", "yearly"]:
            return {"status": 0, "msg": "Frequency must be daily, weekly, monthly, or yearly"}, 400
        if not category:
            return {"status": 0, "msg": "Category is required"}, 400

        try:
            amount = float(data.get("amount", 0))
        except (ValueError, TypeError):
            return {"status": 0, "msg": "Invalid amount"}, 400
        if amount <= 0:
            return {"status": 0, "msg": "Amount must be greater than 0"}, 400

        nextDateStr = str(data.get("nextExecutionDate") or data.get("nextPaymentDate") or "").strip()[:10]
        startDateStr = str(data.get("startDate") or nextDateStr).strip()[:10]
        endDateStr = str(data.get("endDate") or "").strip()[:10]
        try:
            nextPaymentDate = datetime.datetime.strptime(nextDateStr, "%Y-%m-%d")
            startDate = datetime.datetime.strptime(startDateStr, "%Y-%m-%d")
            endDate = datetime.datetime.strptime(endDateStr, "%Y-%m-%d") if endDateStr else None
        except Exception:
            return {"status": 0, "msg": "Valid date (YYYY-MM-DD) is required"}, 400

        if endDate and endDate < startDate:
            return {"status": 0, "msg": "End date cannot be before start date"}, 400

        now = datetime.datetime.now()
        recId = data.get("_id")

        if recId and recId != "new":
            res = mdb.recurringTransactions.update_one(
                {"_id": recId, "userId": userId},
                {
                    "$set": {
                        "title": title or category,
                        "type": txType,
                        "amount": amount,
                        "category": category,
                        "paymentMethod": paymentMethod,
                        "description": description,
                        "frequency": frequency,
                        "startDate": startDate,
                        "endDate": endDate,
                        "nextPaymentDate": nextPaymentDate,
                        "nextExecutionDate": nextPaymentDate,
                        "status": status if status in ["active", "paused"] else "active",
                        "updatedAt": now,
                    }
                },
            )
            if res.matched_count == 0:
                return {"status": 0, "msg": "Recurring rule not found"}, 404
            savedId = recId
        else:
            savedId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "recurring"}, prefix="REC")
            mdb.recurringTransactions.insert_one({
                "_id": savedId,
                "userId": userId,
                "title": title or category,
                "type": txType,
                "amount": amount,
                "category": category,
                "paymentMethod": paymentMethod,
                "description": description,
                "frequency": frequency,
                "startDate": startDate,
                "endDate": endDate,
                "nextPaymentDate": nextPaymentDate,
                "nextExecutionDate": nextPaymentDate,
                "status": status if status in ["active", "paused"] else "active",
                "createdAt": now,
                "updatedAt": now,
            })

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="save_recurring",
            entityType="recurring",
            entityId=savedId,
            metadata={"category": category, "frequency": frequency, "amount": amount},
        )
        return {"status": 1, "msg": "Recurring transaction saved successfully", "payload": {"_id": savedId}}

    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        recId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")
        if not recId:
            return {"status": 0, "msg": "Recurring ID is required"}, 400

        now = datetime.datetime.now()
        res = mdb.recurringTransactions.update_one(
            {"_id": recId, "userId": userId, "status": {"$ne": "removed"}},
            {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
        )
        if res.matched_count == 0:
            return {"status": 0, "msg": "Recurring transaction not found or unauthorized"}, 404

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="delete_recurring",
            entityType="recurring",
            entityId=recId,
        )
        return {"status": 1, "msg": "Recurring transaction deleted successfully"}
