import datetime
from flask_restful import Resource
from flask import request as flask_request
from marshmallow import ValidationError
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.users.__schema__ import CreateBudgetSchema
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification
from root.db import mongo

mdb = mongo.db


class SaveBudgets(Resource):
    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        inputData = flask_request.get_json(silent=True) or {}
        try:
            budgetSchema = CreateBudgetSchema().load(inputData)
        except ValidationError as err:
            firstError = next(iter(err.messages.values()))
            errMsg = firstError[0] if isinstance(firstError, list) else str(firstError)
            return {"status": 0, "msg": errMsg, "payload": {}}, 400

        recordId = budgetSchema.get("_id")
        category = budgetSchema.get("category").strip()
        month = int(budgetSchema.get("month"))
        year = int(budgetSchema.get("year"))
        budgetAmount = float(budgetSchema.get("budgetAmount"))
        now = datetime.datetime.now()

        budgetDoc = {
            "userId": userId,
            "user_id": userId,
            "category": category,
            "budgetAmount": budgetAmount,
            "month": month,
            "year": year,
            "updatedAt": now,
            "updated_at": now,
        }

        if recordId == "new" or not recordId:
            existing = mdb.budgets.find_one({
                "$or": [{"userId": userId}, {"user_id": userId}],
                "category": category,
                "month": month,
                "year": year,
                "status": {"$ne": "removed"},
            })
            if existing:
                mdb.budgets.update_one(
                    {"_id": existing["_id"]},
                    {"$set": {"budgetAmount": budgetAmount, "updatedAt": now, "updated_at": now}},
                )
                savedId = existing["_id"]
                actionName = "budget_updated"
            else:
                newId = uniqueId(
                    digit=8,
                    isNum=True,
                    ref={"userId": userId, "type": "budget"},
                    prefix="BGT",
                )
                budgetDoc["_id"] = newId
                budgetDoc["createdAt"] = now
                budgetDoc["created_at"] = now
                mdb.budgets.insert_one(budgetDoc)
                savedId = newId
                actionName = "budget_created"
        else:
            existing = mdb.budgets.find_one({
                "_id": recordId,
                "$or": [{"userId": userId}, {"user_id": userId}],
            })
            if not existing:
                return {"status": 0, "msg": "Budget not found or unauthorized"}, 404

            updateData = {k: v for k, v in budgetDoc.items() if k != "_id"}
            mdb.budgets.update_one(
                {"_id": recordId, "$or": [{"userId": userId}, {"user_id": userId}]},
                {"$set": updateData},
            )
            savedId = recordId
            actionName = "budget_updated"

        # Log audit activity
        logAuditActivity(
            userId=userId,
            actorRole="user",
            action=actionName,
            entityType="budget",
            entityId=savedId,
            metadata={"category": category, "budgetAmount": budgetAmount, "month": month, "year": year},
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Budget saved successfully",
            "payload": {"_id": savedId},
        }


class GetBudgetsList(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        args = flask_request.args

        filterQuery = {
            "$or": [{"userId": userId}, {"user_id": userId}],
            "status": {"$ne": "removed"},
        }

        if args.get("month"):
            try:
                filterQuery["month"] = int(args.get("month"))
            except ValueError:
                pass

        if args.get("year"):
            try:
                filterQuery["year"] = int(args.get("year"))
            except ValueError:
                pass

        if args.get("category") and args.get("category") != "all":
            filterQuery["category"] = args.get("category")

        cursor = mdb.budgets.find(filterQuery).sort([("year", -1), ("month", -1), ("category", 1)])
        budgetsRaw = list(cursor)

        budgetsList = []
        totalBudgetSum = 0.0
        totalSpentSum = 0.0

        for b in budgetsRaw:
            bId = b.get("_id")
            bCategory = b.get("category")
            bMonth = b.get("month", datetime.datetime.now().month)
            bYear = b.get("year", datetime.datetime.now().year)
            bAmount = float(b.get("budgetAmount", 0))

            try:
                startMonth = datetime.datetime(bYear, bMonth, 1, 0, 0, 0)
                endMonth = (
                    datetime.datetime(bYear + 1, 1, 1, 0, 0, 0)
                    if bMonth == 12
                    else datetime.datetime(bYear, bMonth + 1, 1, 0, 0, 0)
                )

                pipeline = [
                    {
                        "$match": {
                            "$or": [{"userId": userId}, {"user_id": userId}],
                            "type": "expense",
                            "category": bCategory,
                            "status": {"$ne": "removed"},
                            "date": {"$gte": startMonth, "$lt": endMonth},
                        }
                    },
                    {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
                ]
                aggRes = list(mdb.transactions.aggregate(pipeline))
                spent = float(aggRes[0]["total"]) if aggRes else 0.0
            except Exception:
                spent = 0.0

            remaining = max(0.0, bAmount - spent)
            pct = round((spent / bAmount) * 100, 1) if bAmount > 0 else 0.0

            totalBudgetSum += bAmount
            totalSpentSum += spent

            status = "normal"
            if spent > bAmount:
                status = "exceeded"
            elif pct >= 80:
                status = "warning"

            budgetsList.append({
                "_id": bId,
                "category": bCategory,
                "budgetAmount": bAmount,
                "spentAmount": spent,
                "remainingAmount": remaining,
                "percentageUsed": pct,
                "month": bMonth,
                "year": bYear,
                "status": status,
                "isExceeded": spent > bAmount,
                "isWarning": pct >= 80 and spent <= bAmount,
            })

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "list": budgetsList,
                "total": len(budgetsList),
                "summary": {
                    "totalBudget": totalBudgetSum,
                    "totalSpent": totalSpentSum,
                    "totalRemaining": max(0.0, totalBudgetSum - totalSpentSum),
                    "overallPercentage": round((totalSpentSum / totalBudgetSum) * 100, 1) if totalBudgetSum > 0 else 0.0,
                },
            },
        }


class DeleteBudget(Resource):
    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        recordId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")

        if not recordId:
            return {"status": 0, "msg": "Budget ID is required"}, 400

        now = datetime.datetime.now()
        result = mdb.budgets.update_one(
            {
                "_id": recordId,
                "$or": [{"userId": userId}, {"user_id": userId}],
                "status": {"$ne": "removed"},
            },
            {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
        )
        if result.matched_count == 0:
            return {"status": 0, "msg": "Budget not found or unauthorized"}, 404

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="budget_deleted",
            entityType="budget",
            entityId=recordId,
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "Budget deleted successfully",
            "payload": {},
        }
