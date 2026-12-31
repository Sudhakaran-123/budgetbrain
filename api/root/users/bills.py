import datetime
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification
from root.libs.server_logger import logServerError

mdb = mongo.db


def _parseDate(val):
    if isinstance(val, datetime.datetime):
        return val
    s = str(val or "").strip()[:10]
    if not s:
        return None
    return datetime.datetime.strptime(s, "%Y-%m-%d")


def checkAndGenerateBillReminders(userId: str):
    """
    Free scheduling helper that evaluates active bills for a user:
    - Marks past-due unpaid bills as 'overdue'
    - Generates non-duplicate notifications for overdue bills and bills due within 3 days.
    """
    try:
        todayStart = datetime.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        upcomingCutoff = todayStart + datetime.timedelta(days=3)

        activeBills = list(
            mdb.bill_reminders.find({
                "userId": userId,
                "status": {"$in": ["upcoming", "overdue"]},
            })
        )

        for bill in activeBills:
            dueDt = bill.get("dueDate")
            if not isinstance(dueDt, datetime.datetime):
                continue

            dueDay = dueDt.replace(hour=0, minute=0, second=0, microsecond=0)
            billName = bill.get("billName", "Bill")
            amount = float(bill.get("amount", 0))
            billId = bill.get("_id")

            if dueDay < todayStart:
                if bill.get("status") != "overdue":
                    mdb.bill_reminders.update_one(
                        {"_id": billId, "userId": userId},
                        {"$set": {"status": "overdue", "updatedAt": datetime.datetime.now()}},
                    )
                daysOverdue = (todayStart - dueDay).days
                createNotification(
                    userId=userId,
                    title=f"Overdue Bill: {billName}",
                    messageText=f"Your ₹{amount:,.2f} bill for '{billName}' was due {daysOverdue} day(s) ago ({dueDay.strftime('%Y-%m-%d')}).",
                    notificationType="error",
                    metadata={"relatedId": billId, "module": "bill_reminders"},
                )
            elif dueDay <= upcomingCutoff:
                daysLeft = (dueDay - todayStart).days
                whenText = "today" if daysLeft == 0 else f"in {daysLeft} day(s)"
                createNotification(
                    userId=userId,
                    title=f"Upcoming Bill: {billName}",
                    messageText=f"Reminder: ₹{amount:,.2f} for '{billName}' is due {whenText} ({dueDay.strftime('%Y-%m-%d')}).",
                    notificationType="warning",
                    metadata={"relatedId": billId, "module": "bill_reminders"},
                )
    except Exception as err:
        logServerError("checkAndGenerateBillReminders", "INTERNAL", err, userId=userId, severity="warning")


class BillReminders(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        try:
            checkAndGenerateBillReminders(userId)

            bills = list(
                mdb.bill_reminders.find({"userId": userId, "status": {"$ne": "removed"}}).sort([("dueDate", 1)])
            )
            todayStart = datetime.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)

            formatted = []
            upcomingCount = 0
            overdueCount = 0
            paidCount = 0
            totalUpcomingAmount = 0.0
            totalOverdueAmount = 0.0

            for b in bills:
                dueDt = b.get("dueDate")
                dueDay = dueDt.replace(hour=0, minute=0, second=0, microsecond=0) if isinstance(dueDt, datetime.datetime) else todayStart
                daysRemaining = (dueDay - todayStart).days
                status = b.get("status", "upcoming")
                if status != "paid" and daysRemaining < 0:
                    status = "overdue"
                elif status != "paid":
                    status = "upcoming"

                amount = float(b.get("amount", 0))
                if status == "paid":
                    paidCount += 1
                elif status == "overdue":
                    overdueCount += 1
                    totalOverdueAmount += amount
                else:
                    upcomingCount += 1
                    totalUpcomingAmount += amount

                formatted.append({
                    "_id": b.get("_id"),
                    "userId": b.get("userId"),
                    "billName": b.get("billName"),
                    "amount": amount,
                    "category": b.get("category", "Bills"),
                    "dueDate": dueDay.strftime("%Y-%m-%d"),
                    "reminderDate": str(b.get("reminderDate", ""))[:10] if b.get("reminderDate") else dueDay.strftime("%Y-%m-%d"),
                    "description": b.get("description", ""),
                    "status": status,
                    "daysRemaining": daysRemaining,
                    "paidAt": str(b.get("paidAt", ""))[:19] if b.get("paidAt") else None,
                    "createdAt": str(b.get("createdAt", "")),
                })

            return {
                "status": 1,
                "msg": "Bill reminders retrieved successfully",
                "payload": {
                    "list": formatted,
                    "summary": {
                        "upcomingCount": upcomingCount,
                        "overdueCount": overdueCount,
                        "paidCount": paidCount,
                        "totalUpcomingAmount": totalUpcomingAmount,
                        "totalOverdueAmount": totalOverdueAmount,
                    },
                },
            }
        except Exception as err:
            logServerError("/server/api/bills", "GET", err, userId=userId)
            return {"status": 0, "msg": "Failed to fetch bill reminders"}, 500

    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        actionType = data.get("actionType", "save")

        try:
            if actionType == "mark_paid":
                billId = data.get("_id")
                if not billId:
                    return {"status": 0, "msg": "Bill ID is required"}, 400

                bill = mdb.bill_reminders.find_one({"_id": billId, "userId": userId, "status": {"$ne": "removed"}})
                if not bill:
                    return {"status": 0, "msg": "Bill reminder not found"}, 404

                now = datetime.datetime.now()
                mdb.bill_reminders.update_one(
                    {"_id": billId, "userId": userId},
                    {"$set": {"status": "paid", "paidAt": now, "updatedAt": now}},
                )

                # Optionally record an expense transaction when marked paid
                if data.get("recordTransaction"):
                    txId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "bill_paid"}, prefix="TRX")
                    mdb.transactions.insert_one({
                        "_id": txId,
                        "userId": userId,
                        "user_id": userId,
                        "type": "expense",
                        "amount": float(bill.get("amount", 0)),
                        "category": bill.get("category", "Bills"),
                        "paymentMethod": "UPI",
                        "description": f"[Bill Paid] {bill.get('billName')}",
                        "date": now,
                        "billReminderId": billId,
                        "status": "active",
                        "createdAt": now,
                        "updatedAt": now,
                    })

                logAuditActivity(
                    userId=userId,
                    actorRole="user",
                    action="bill_paid",
                    entityType="bill_reminder",
                    entityId=billId,
                    metadata={"billName": bill.get("billName"), "amount": bill.get("amount")},
                )
                return {"status": 1, "msg": f"Bill '{bill.get('billName')}' marked as paid"}

            billName = str(data.get("billName", "")).strip()
            if not billName or len(billName) < 2:
                return {"status": 0, "msg": "Bill name must be at least 2 characters"}, 400

            try:
                amount = float(data.get("amount", 0))
            except (ValueError, TypeError):
                return {"status": 0, "msg": "Invalid bill amount"}, 400

            if amount <= 0:
                return {"status": 0, "msg": "Bill amount must be greater than 0"}, 400

            try:
                dueDate = _parseDate(data.get("dueDate"))
            except ValueError:
                return {"status": 0, "msg": "Invalid due date format (expected YYYY-MM-DD)"}, 400

            if not dueDate:
                return {"status": 0, "msg": "Due date is required"}, 400

            reminderDate = dueDate - datetime.timedelta(days=2)
            if data.get("reminderDate"):
                try:
                    reminderDate = _parseDate(data.get("reminderDate")) or reminderDate
                except ValueError:
                    pass

            todayStart = datetime.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
            computedStatus = "overdue" if dueDate < todayStart else "upcoming"
            category = str(data.get("category", "Bills")).strip() or "Bills"
            description = str(data.get("description", "")).strip()
            now = datetime.datetime.now()
            billId = data.get("_id")

            if billId and billId != "new":
                existing = mdb.bill_reminders.find_one({"_id": billId, "userId": userId, "status": {"$ne": "removed"}})
                if not existing:
                    return {"status": 0, "msg": "Bill reminder not found"}, 404
                finalStatus = "paid" if existing.get("status") == "paid" and data.get("status") == "paid" else computedStatus
                mdb.bill_reminders.update_one(
                    {"_id": billId, "userId": userId},
                    {
                        "$set": {
                            "billName": billName,
                            "amount": amount,
                            "category": category,
                            "dueDate": dueDate,
                            "reminderDate": reminderDate,
                            "description": description,
                            "status": finalStatus,
                            "updatedAt": now,
                        }
                    },
                )
                savedId = billId
                actionName = "bill_updated"
            else:
                savedId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "bill"}, prefix="BIL")
                mdb.bill_reminders.insert_one({
                    "_id": savedId,
                    "userId": userId,
                    "billName": billName,
                    "amount": amount,
                    "category": category,
                    "dueDate": dueDate,
                    "reminderDate": reminderDate,
                    "description": description,
                    "status": computedStatus,
                    "createdAt": now,
                    "updatedAt": now,
                })
                actionName = "bill_created"

            logAuditActivity(
                userId=userId,
                actorRole="user",
                action=actionName,
                entityType="bill_reminder",
                entityId=savedId,
                metadata={"billName": billName, "amount": amount},
            )
            return {"status": 1, "msg": "Bill reminder saved successfully", "payload": {"_id": savedId}}
        except Exception as err:
            logServerError("/server/api/bills", "POST", err, userId=userId)
            return {"status": 0, "msg": "Failed to save bill reminder"}, 500

    @jwt_required()
    def put(self):
        return self.post()

    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        billId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")
        if not billId:
            return {"status": 0, "msg": "Bill ID is required"}, 400

        try:
            now = datetime.datetime.now()
            res = mdb.bill_reminders.update_one(
                {"_id": billId, "userId": userId, "status": {"$ne": "removed"}},
                {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
            )
            if res.matched_count == 0:
                return {"status": 0, "msg": "Bill reminder not found or unauthorized"}, 404

            logAuditActivity(
                userId=userId,
                actorRole="user",
                action="bill_deleted",
                entityType="bill_reminder",
                entityId=billId,
            )
            return {"status": 1, "msg": "Bill reminder deleted successfully"}
        except Exception as err:
            logServerError("/server/api/bills", "DELETE", err, userId=userId)
            return {"status": 0, "msg": "Failed to delete bill reminder"}, 500
