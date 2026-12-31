import datetime
import calendar
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs.server_logger import logServerError

mdb = mongo.db


class FinancialCalendar(Resource):
    @jwt_required()
    def get(self):
        """
        Aggregates transactions, bill_reminders, and recurringTransactions
        for a given date range [startDate, endDate] scoped to the authenticated user.
        """
        userId = get_jwt_identity()
        args = flask_request.args
        now = datetime.datetime.now()

        startParam = args.get("startDate", "").strip()
        endParam = args.get("endDate", "").strip()

        try:
            if startParam and endParam:
                startDate = datetime.datetime.strptime(startParam[:10], "%Y-%m-%d")
                endDate = datetime.datetime.strptime(endParam[:10], "%Y-%m-%d").replace(
                    hour=23, minute=59, second=59
                )
            else:
                year = int(args.get("year", now.year))
                month = int(args.get("month", now.month))
                lastDay = calendar.monthrange(year, month)[1]
                startDate = datetime.datetime(year, month, 1, 0, 0, 0)
                endDate = datetime.datetime(year, month, lastDay, 23, 59, 59)
        except ValueError:
            return {"status": 0, "msg": "Invalid date range format (expected YYYY-MM-DD)"}, 400

        if startDate > endDate:
            return {"status": 0, "msg": "startDate cannot be after endDate"}, 400

        try:
            events = []
            dailySummary = {}

            def ensureDay(dayStr: str):
                if dayStr not in dailySummary:
                    dailySummary[dayStr] = {
                        "date": dayStr,
                        "income": 0.0,
                        "expense": 0.0,
                        "billsDue": 0.0,
                        "recurringTotal": 0.0,
                        "net": 0.0,
                    }

            # 1. Transactions in range
            txFilter = {
                "$or": [{"userId": userId}, {"user_id": userId}],
                "status": {"$ne": "removed"},
                "date": {"$gte": startDate, "$lte": endDate},
            }
            for tx in mdb.transactions.find(txFilter).sort([("date", 1)]):
                dt = tx.get("date")
                if not isinstance(dt, datetime.datetime):
                    continue
                dayStr = dt.strftime("%Y-%m-%d")
                txType = tx.get("type", "expense")
                amount = float(tx.get("amount", 0))
                ensureDay(dayStr)
                if txType == "income":
                    dailySummary[dayStr]["income"] += amount
                else:
                    dailySummary[dayStr]["expense"] += amount
                dailySummary[dayStr]["net"] = dailySummary[dayStr]["income"] - dailySummary[dayStr]["expense"]

                events.append({
                    "_id": tx.get("_id"),
                    "eventType": txType,
                    "title": tx.get("description") or tx.get("category") or txType.capitalize(),
                    "category": tx.get("category", "Other"),
                    "amount": amount,
                    "date": dayStr,
                    "status": "completed",
                    "source": "transaction",
                })

            # 2. Bill reminders in range
            billFilter = {
                "userId": userId,
                "status": {"$ne": "removed"},
                "dueDate": {"$gte": startDate, "$lte": endDate},
            }
            for bill in mdb.bill_reminders.find(billFilter).sort([("dueDate", 1)]):
                dt = bill.get("dueDate")
                if not isinstance(dt, datetime.datetime):
                    continue
                dayStr = dt.strftime("%Y-%m-%d")
                amount = float(bill.get("amount", 0))
                ensureDay(dayStr)
                if bill.get("status") != "paid":
                    dailySummary[dayStr]["billsDue"] += amount

                events.append({
                    "_id": bill.get("_id"),
                    "eventType": "bill",
                    "title": bill.get("billName", "Bill Reminder"),
                    "category": bill.get("category", "Bills"),
                    "amount": amount,
                    "date": dayStr,
                    "status": bill.get("status", "upcoming"),
                    "source": "bill_reminder",
                })

            # 3. Active recurring schedules with next execution inside range
            recFilter = {
                "userId": userId,
                "status": "active",
                "$or": [
                    {"nextExecutionDate": {"$gte": startDate, "$lte": endDate}},
                    {"nextPaymentDate": {"$gte": startDate, "$lte": endDate}},
                ],
            }
            for rec in mdb.recurringTransactions.find(recFilter):
                dt = rec.get("nextExecutionDate") or rec.get("nextPaymentDate")
                if not isinstance(dt, datetime.datetime):
                    continue
                dayStr = dt.strftime("%Y-%m-%d")
                amount = float(rec.get("amount", 0))
                ensureDay(dayStr)
                dailySummary[dayStr]["recurringTotal"] += amount

                events.append({
                    "_id": rec.get("_id"),
                    "eventType": "recurring",
                    "title": rec.get("title") or rec.get("description") or rec.get("category", "Recurring"),
                    "category": rec.get("category", "Other"),
                    "amount": amount,
                    "date": dayStr,
                    "status": rec.get("status", "active"),
                    "frequency": rec.get("frequency", "monthly"),
                    "source": "recurring",
                })

            return {
                "status": 1,
                "msg": "Financial calendar data retrieved",
                "payload": {
                    "startDate": startDate.strftime("%Y-%m-%d"),
                    "endDate": endDate.strftime("%Y-%m-%d"),
                    "events": events,
                    "dailySummary": dailySummary,
                },
            }
        except Exception as err:
            logServerError("/server/api/calendar", "GET", err, userId=userId)
            return {"status": 0, "msg": "Failed to load calendar data"}, 500
