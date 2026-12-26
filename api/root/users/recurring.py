import datetime
import calendar
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification

mdb = mongo.db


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
        docs = list(
            mdb.recurringTransactions.find({"userId": userId, "status": {"$ne": "removed"}}).sort([("nextPaymentDate", 1)])
        )
        now = datetime.datetime.now()
        upcomingCutoff = now + datetime.timedelta(days=7)

        formatted = []
        upcomingCount = 0
        for r in docs:
            nextDt = r.get("nextPaymentDate")
            isDue = False
            isUpcoming = False
            if isinstance(nextDt, datetime.datetime):
                isDue = nextDt <= now and r.get("status", "active") == "active"
                isUpcoming = now < nextDt <= upcomingCutoff and r.get("status", "active") == "active"
                if isDue or isUpcoming:
                    upcomingCount += 1

            formatted.append({
                "_id": r.get("_id"),
                "type": r.get("type", "expense"),
                "amount": float(r.get("amount", 0)),
                "category": r.get("category", "Bills"),
                "paymentMethod": r.get("paymentMethod", "UPI"),
                "description": r.get("description", ""),
                "frequency": r.get("frequency", "monthly"),
                "nextPaymentDate": str(nextDt)[:10] if nextDt else "",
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
            now = datetime.datetime.now()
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
                freq = item.get("frequency", "monthly")
                # Idempotency guard: check if transaction already exists for this recurringId & scheduledDate
                scheduledKey = f"{item['_id']}_{nextDt.strftime('%Y-%m-%d')}"
                alreadyExists = mdb.transactions.find_one({
                    "userId": userId,
                    "recurringExecutionKey": scheduledKey,
                })
                if not alreadyExists:
                    txId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "recurring_tx"}, prefix="TRX")
                    mdb.transactions.insert_one({
                        "_id": txId,
                        "userId": userId,
                        "user_id": userId,
                        "type": item.get("type", "expense"),
                        "amount": float(item.get("amount", 0)),
                        "category": item.get("category", "Bills"),
                        "paymentMethod": item.get("paymentMethod", "UPI"),
                        "description": f"[Recurring] {item.get('description') or item.get('category')}",
                        "date": nextDt,
                        "recurringId": item["_id"],
                        "recurringExecutionKey": scheduledKey,
                        "createdAt": now,
                        "updatedAt": now,
                    })
                    processedCount += 1

                advancedNext = computeNextPaymentDate(nextDt, freq)
                mdb.recurringTransactions.update_one(
                    {"_id": item["_id"], "userId": userId},
                    {"$set": {"nextPaymentDate": advancedNext, "lastProcessedDate": nextDt, "updatedAt": now}},
                )

            if processedCount > 0:
                createNotification(
                    userId=userId,
                    title="🔄 Recurring Transactions Processed",
                    messageText=f"{processedCount} scheduled recurring transaction(s) have been recorded.",
                    notificationType="info",
                )

            return {
                "status": 1,
                "msg": f"Processed {processedCount} due recurring transaction(s).",
                "payload": {"processedCount": processedCount},
            }

        # Create or update recurring rule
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

        nextDateStr = str(data.get("nextPaymentDate", "")).strip()[:10]
        try:
            nextPaymentDate = datetime.datetime.strptime(nextDateStr, "%Y-%m-%d")
        except Exception:
            return {"status": 0, "msg": "Valid nextPaymentDate (YYYY-MM-DD) is required"}, 400

        now = datetime.datetime.now()
        recId = data.get("_id")

        if recId and recId != "new":
            res = mdb.recurringTransactions.update_one(
                {"_id": recId, "userId": userId},
                {
                    "$set": {
                        "type": txType,
                        "amount": amount,
                        "category": category,
                        "paymentMethod": paymentMethod,
                        "description": description,
                        "frequency": frequency,
                        "nextPaymentDate": nextPaymentDate,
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
                "type": txType,
                "amount": amount,
                "category": category,
                "paymentMethod": paymentMethod,
                "description": description,
                "frequency": frequency,
                "nextPaymentDate": nextPaymentDate,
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
