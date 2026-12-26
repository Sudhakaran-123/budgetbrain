import datetime
import math
from flask_restful import Resource
from flask import request as flask_request
from marshmallow import ValidationError
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.users.__schema__ import CreateTransactionSchema
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification
from root.db import mongo

mdb = mongo.db


def checkBudgetThresholds(userId: str, category: str, transactionDate: datetime.datetime):
    """
    Checks if an expense pushes the category budget above 80% or 100%,
    and triggers a helpful in-app notification.
    """
    try:
        month = transactionDate.month
        year = transactionDate.year
        budgetDoc = mdb.budgets.find_one({
            "$or": [{"userId": userId}, {"user_id": userId}],
            "category": category,
            "month": month,
            "year": year,
        })
        if not budgetDoc:
            return

        budgetLimit = float(budgetDoc.get("budgetAmount", 0))
        if budgetLimit <= 0:
            return

        # Calculate total spending for this category in this month
        startMonth = datetime.datetime(year, month, 1, 0, 0, 0)
        endMonth = (
            datetime.datetime(year + 1, 1, 1, 0, 0, 0)
            if month == 12
            else datetime.datetime(year, month + 1, 1, 0, 0, 0)
        )

        pipeline = [
            {
                "$match": {
                    "$or": [{"userId": userId}, {"user_id": userId}],
                    "type": "expense",
                    "category": category,
                    "status": {"$ne": "removed"},
                    "date": {"$gte": startMonth, "$lt": endMonth},
                }
            },
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
        ]
        aggRes = list(mdb.transactions.aggregate(pipeline))
        totalSpent = float(aggRes[0]["total"]) if aggRes else 0.0

        pctUsed = (totalSpent / budgetLimit) * 100
        if totalSpent > budgetLimit:
            createNotification(
                userId=userId,
                title=f"🚨 {category} Budget Exceeded!",
                messageText=f"You have spent ₹{totalSpent:,.2f} on {category}, exceeding your monthly budget of ₹{budgetLimit:,.2f} ({round(pctUsed, 1)}%).",
                notificationType="error",
                metadata={"category": category, "spent": totalSpent, "budget": budgetLimit},
            )
        elif pctUsed >= 80:
            createNotification(
                userId=userId,
                title=f"⚠️ {category} Budget Alert (80%+)",
                messageText=f"You have used {round(pctUsed, 1)}% of your {category} budget (₹{totalSpent:,.2f} of ₹{budgetLimit:,.2f}).",
                notificationType="warning",
                metadata={"category": category, "spent": totalSpent, "budget": budgetLimit},
            )
    except Exception as err:
        print(f"Error checking budget threshold: {err}")


class CreateTransaction(Resource):
    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        inputData = flask_request.get_json(silent=True) or {}
        try:
            transactionSchema = CreateTransactionSchema().load(inputData)
        except ValidationError as err:
            firstError = next(iter(err.messages.values()))
            errMsg = firstError[0] if isinstance(firstError, list) else str(firstError)
            return {"status": 0, "msg": errMsg, "payload": {}}, 400

        recordId = transactionSchema.get("_id")
        now = datetime.datetime.now()

        # CamelCase fields + backwards compatible keys
        transactionSchema["userId"] = userId
        transactionSchema["user_id"] = userId
        transactionSchema["amount"] = float(transactionSchema["amount"])
        transactionSchema["updatedAt"] = now
        transactionSchema["updated_at"] = now
        transactionSchema["paymentMethod"] = transactionSchema.get("paymentMethod") or "UPI"

        if recordId == "new" or not recordId:
            newId = uniqueId(
                digit=8,
                isNum=True,
                ref={"userId": userId, "type": "transaction"},
                prefix="TRS",
            )
            transactionSchema["_id"] = newId
            transactionSchema["createdAt"] = now
            transactionSchema["created_at"] = now
            mdb.transactions.insert_one(transactionSchema)
            savedId = newId
            actionName = "transaction_created"
        else:
            existing = mdb.transactions.find_one({
                "_id": recordId,
                "$or": [{"userId": userId}, {"user_id": userId}],
            })
            if not existing:
                return {"status": 0, "msg": "Transaction not found or unauthorized"}, 404

            updateData = {k: v for k, v in transactionSchema.items() if k != "_id"}
            mdb.transactions.update_one(
                {"_id": recordId, "$or": [{"userId": userId}, {"user_id": userId}]},
                {"$set": updateData},
            )
            savedId = recordId
            actionName = "transaction_updated"

        # Check budget alert if this was an expense
        txDate = transactionSchema.get("date")
        if transactionSchema.get("type") == "expense" and isinstance(txDate, datetime.datetime):
            checkBudgetThresholds(userId, transactionSchema.get("category"), txDate)

        # Log audit activity
        logAuditActivity(
            userId=userId,
            actorRole="user",
            action=actionName,
            entityType="transaction",
            entityId=savedId,
            metadata={
                "type": transactionSchema.get("type"),
                "amount": transactionSchema.get("amount"),
                "category": transactionSchema.get("category"),
            },
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Transaction saved successfully",
            "payload": {"_id": savedId},
        }


class GetTranasactions(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        args = flask_request.args

        try:
            page = max(1, int(args.get("page", 1)))
            pageSize = max(1, min(100, int(args.get("pageSize", 10))))
        except ValueError:
            page = 1
            pageSize = 10

        filterQuery = {
            "$or": [{"userId": userId}, {"user_id": userId}],
            "status": {"$ne": "removed"},
        }

        # Filter by type (all, income, expense)
        transType = args.get("type", "").strip().lower()
        if transType and transType != "all":
            filterQuery["type"] = transType

        # Filter by category
        category = args.get("category", "").strip()
        if category and category != "all":
            filterQuery["category"] = category

        # Filter by payment method
        paymentMethod = args.get("paymentMethod", "").strip()
        if paymentMethod and paymentMethod != "all":
            filterQuery["paymentMethod"] = paymentMethod

        # Search in description or category
        search = args.get("search", "").strip()
        if search:
            filterQuery["$and"] = [
                {
                    "$or": [
                        {"description": {"$regex": search, "$options": "i"}},
                        {"category": {"$regex": search, "$options": "i"}},
                    ]
                }
            ]

        # Date range filtering
        startDate = args.get("startDate", "").strip()
        endDate = args.get("endDate", "").strip()
        if startDate or endDate:
            dateFilter = {}
            if startDate:
                try:
                    sDt = datetime.datetime.fromisoformat(startDate.replace("Z", "+00:00"))
                    dateFilter["$gte"] = sDt
                except Exception:
                    try:
                        dateFilter["$gte"] = datetime.datetime.strptime(startDate, "%Y-%m-%d")
                    except Exception:
                        pass
            if endDate:
                try:
                    eDt = datetime.datetime.fromisoformat(endDate.replace("Z", "+00:00"))
                    dateFilter["$lte"] = eDt
                except Exception:
                    try:
                        eDt = datetime.datetime.strptime(endDate, "%Y-%m-%d")
                        dateFilter["$lte"] = eDt.replace(hour=23, minute=59, second=59)
                    except Exception:
                        pass
            if dateFilter:
                filterQuery["date"] = dateFilter

        # Month and year quick filter if provided
        month = args.get("month")
        year = args.get("year")
        if month and year:
            try:
                m = int(month)
                y = int(year)
                startOfMonth = datetime.datetime(y, m, 1, 0, 0, 0)
                endOfMonth = (
                    datetime.datetime(y + 1, 1, 1, 0, 0, 0)
                    if m == 12
                    else datetime.datetime(y, m + 1, 1, 0, 0, 0)
                )
                filterQuery["date"] = {"$gte": startOfMonth, "$lt": endOfMonth}
            except Exception:
                pass

        total = mdb.transactions.count_documents(filterQuery)
        totalPages = math.ceil(total / pageSize) if total > 0 else 1

        sortField = args.get("sortBy", "date")
        sortOrderParam = args.get("sortOrder", "desc").lower()
        sortDir = -1 if sortOrderParam == "desc" else 1

        allowedSort = ["date", "amount", "createdAt", "category"]
        if sortField not in allowedSort:
            sortField = "date"

        cursor = (
            mdb.transactions.find(filterQuery)
            .sort([(sortField, sortDir), ("createdAt", -1), ("created_at", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )

        transactionsList = []
        for item in cursor:
            # Format datetime nicely
            if isinstance(item.get("date"), datetime.datetime):
                item["formattedDate"] = item["date"].strftime("%d %b %Y")
                item["formatted_date"] = item["date"].strftime("%d %b %Y")
                item["date"] = item["date"].strftime("%Y-%m-%d %H:%M:%S")
            transactionsList.append(item)

        # Calculate quick totals for user (active only)
        userAllTx = list(
            mdb.transactions.find(
                {
                    "$or": [{"userId": userId}, {"user_id": userId}],
                    "status": {"$ne": "removed"},
                },
                {"type": 1, "amount": 1},
            )
        )
        totalIncome = sum(t.get("amount", 0) for t in userAllTx if t.get("type") == "income")
        totalExpenses = sum(t.get("amount", 0) for t in userAllTx if t.get("type") == "expense")

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "list": transactionsList,
                "total": total,
                "page": page,
                "pageSize": pageSize,
                "totalPages": totalPages,
                "summary": {
                    "totalIncome": totalIncome,
                    "totalExpenses": totalExpenses,
                    "balance": totalIncome - totalExpenses,
                },
            },
        }


class DeleteTransaction(Resource):
    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        recordId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")

        if not recordId:
            return {"status": 0, "msg": "Transaction ID is required"}, 400

        now = datetime.datetime.now()
        result = mdb.transactions.update_one(
            {
                "_id": recordId,
                "$or": [{"userId": userId}, {"user_id": userId}],
                "status": {"$ne": "removed"},
            },
            {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
        )
        if result.matched_count == 0:
            return {"status": 0, "msg": "Transaction not found or unauthorized"}, 404

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="transaction_deleted",
            entityType="transaction",
            entityId=recordId,
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Transaction deleted successfully",
            "payload": {},
        }
