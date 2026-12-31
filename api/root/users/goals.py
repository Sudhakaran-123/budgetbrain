import datetime
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from root.libs.notification_service import createNotification

mdb = mongo.db


class FinancialGoals(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        goalId = flask_request.args.get("_id")
        if goalId:
            g = mdb.goals.find_one({"_id": goalId, "userId": userId, "status": {"$ne": "removed"}})
            if not g:
                return {"status": 0, "msg": "Savings goal not found"}, 404
            targetAmount = float(g.get("targetAmount", 0))
            currentAmount = float(g.get("currentAmount", 0))
            remainingAmount = max(0.0, targetAmount - currentAmount)
            percentage = round((currentAmount / targetAmount) * 100, 1) if targetAmount > 0 else 0.0
            return {
                "status": 1,
                "msg": "Savings goal retrieved",
                "payload": {
                    "goal": {
                        "_id": g.get("_id"),
                        "title": g.get("title"),
                        "goalName": g.get("goalName") or g.get("title"),
                        "category": g.get("category", "Savings"),
                        "targetAmount": targetAmount,
                        "currentAmount": currentAmount,
                        "remainingAmount": remainingAmount,
                        "percentage": min(100.0, percentage),
                        "targetDate": str(g.get("targetDate", ""))[:10],
                        "status": "completed" if currentAmount >= targetAmount and targetAmount > 0 else g.get("status", "active"),
                        "notes": g.get("notes", ""),
                        "description": g.get("description") or g.get("notes", ""),
                        "createdAt": str(g.get("createdAt", "")),
                    }
                },
            }

        goals = list(
            mdb.goals.find({"userId": userId, "status": {"$ne": "removed"}}).sort([("createdAt", -1)])
        )
        formatted = []
        totalTarget = 0.0
        totalSaved = 0.0

        for g in goals:
            targetAmount = float(g.get("targetAmount", 0))
            currentAmount = float(g.get("currentAmount", 0))
            remainingAmount = max(0.0, targetAmount - currentAmount)
            percentage = round((currentAmount / targetAmount) * 100, 1) if targetAmount > 0 else 0.0

            totalTarget += targetAmount
            totalSaved += currentAmount

            formatted.append({
                "_id": g.get("_id"),
                "title": g.get("title"),
                "goalName": g.get("goalName") or g.get("title"),
                "category": g.get("category", "Savings"),
                "targetAmount": targetAmount,
                "currentAmount": currentAmount,
                "remainingAmount": remainingAmount,
                "percentage": min(100.0, percentage),
                "targetDate": str(g.get("targetDate", ""))[:10],
                "status": "completed" if currentAmount >= targetAmount and targetAmount > 0 else g.get("status", "active"),
                "notes": g.get("notes", ""),
                "description": g.get("description") or g.get("notes", ""),
                "createdAt": str(g.get("createdAt", "")),
            })

        return {
            "status": 1,
            "msg": "Savings goals retrieved successfully",
            "payload": {
                "list": formatted,
                "summary": {
                    "totalGoals": len(formatted),
                    "totalTarget": totalTarget,
                    "totalSaved": totalSaved,
                    "overallPercentage": round((totalSaved / totalTarget) * 100, 1) if totalTarget > 0 else 0.0,
                },
            },
        }

    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        actionType = data.get("actionType", "save")

        # Handle contribution to existing goal
        if actionType == "contribute":
            goalId = data.get("_id")
            try:
                amount = float(data.get("amount", 0))
            except (ValueError, TypeError):
                amount = 0.0

            if not goalId or amount <= 0:
                return {"status": 0, "msg": "Goal ID and positive contribution amount are required"}, 400

            goal = mdb.goals.find_one({"_id": goalId, "userId": userId, "status": {"$ne": "removed"}})
            if not goal:
                return {"status": 0, "msg": "Savings goal not found"}, 404

            newCurrent = float(goal.get("currentAmount", 0)) + amount
            target = float(goal.get("targetAmount", 0))
            newStatus = "completed" if newCurrent >= target and target > 0 else "active"
            now = datetime.datetime.now()

            mdb.goals.update_one(
                {"_id": goalId, "userId": userId},
                {"$set": {"currentAmount": newCurrent, "status": newStatus, "updatedAt": now}},
            )

            pct = round((newCurrent / target) * 100, 1) if target > 0 else 0
            if newStatus == "completed":
                createNotification(
                    userId=userId,
                    title=f"🎉 Goal Reached: {goal.get('title')}!",
                    messageText=f"Congratulations! You reached your ₹{target:,.2f} target for '{goal.get('title')}'.",
                    notificationType="success",
                )
            elif pct >= 50:
                createNotification(
                    userId=userId,
                    title=f"🎯 Goal Progress: {goal.get('title')}",
                    messageText=f"You have saved {pct}% (₹{newCurrent:,.2f} of ₹{target:,.2f}) toward '{goal.get('title')}'.",
                    notificationType="info",
                )

            logAuditActivity(
                userId=userId,
                actorRole="user",
                action="goal_contribution",
                entityType="goal",
                entityId=goalId,
                metadata={"amount": amount, "newCurrent": newCurrent},
            )
            return {"status": 1, "msg": "Contribution added to savings goal", "payload": {"currentAmount": newCurrent}}

        # Handle withdrawal from existing goal
        if actionType == "withdraw":
            goalId = data.get("_id")
            try:
                amount = float(data.get("amount", 0))
            except (ValueError, TypeError):
                amount = 0.0

            if not goalId or amount <= 0:
                return {"status": 0, "msg": "Goal ID and positive withdrawal amount are required"}, 400

            goal = mdb.goals.find_one({"_id": goalId, "userId": userId, "status": {"$ne": "removed"}})
            if not goal:
                return {"status": 0, "msg": "Savings goal not found"}, 404

            currentAmt = float(goal.get("currentAmount", 0))
            if amount > currentAmt:
                return {"status": 0, "msg": f"Cannot withdraw ₹{amount:,.2f} (available: ₹{currentAmt:,.2f})"}, 400

            newCurrent = round(currentAmt - amount, 2)
            target = float(goal.get("targetAmount", 0))
            newStatus = "completed" if newCurrent >= target and target > 0 else "active"
            now = datetime.datetime.now()

            mdb.goals.update_one(
                {"_id": goalId, "userId": userId},
                {"$set": {"currentAmount": newCurrent, "status": newStatus, "updatedAt": now}},
            )

            logAuditActivity(
                userId=userId,
                actorRole="user",
                action="goal_withdrawal",
                entityType="goal",
                entityId=goalId,
                metadata={"amount": amount, "newCurrent": newCurrent},
            )
            return {"status": 1, "msg": "Withdrawal completed successfully", "payload": {"currentAmount": newCurrent}}

        # Create or update savings goal
        title = str(data.get("title") or data.get("goalName") or "").strip()
        if not title or len(title) < 2:
            return {"status": 0, "msg": "Goal title must be at least 2 characters"}, 400

        try:
            targetAmount = float(data.get("targetAmount", 0))
            currentAmount = float(data.get("currentAmount", 0))
        except (ValueError, TypeError):
            return {"status": 0, "msg": "Invalid monetary amount"}, 400

        if targetAmount <= 0:
            return {"status": 0, "msg": "Target amount must be greater than 0"}, 400
        if currentAmount < 0:
            return {"status": 0, "msg": "Current saved amount cannot be negative"}, 400

        targetDate = str(data.get("targetDate", "")).strip()[:10]
        if not targetDate:
            return {"status": 0, "msg": "Target date is required"}, 400

        now = datetime.datetime.now()
        goalId = data.get("_id")
        category = str(data.get("category", "Savings")).strip() or "Savings"
        notes = str(data.get("notes") if data.get("notes") is not None else data.get("description", "")).strip()

        if goalId and goalId != "new":
            res = mdb.goals.update_one(
                {"_id": goalId, "userId": userId},
                {
                    "$set": {
                        "title": title,
                        "goalName": title,
                        "category": category,
                        "targetAmount": targetAmount,
                        "currentAmount": currentAmount,
                        "targetDate": targetDate,
                        "notes": notes,
                        "description": notes,
                        "status": "completed" if currentAmount >= targetAmount else "active",
                        "updatedAt": now,
                    }
                },
            )
            if res.matched_count == 0:
                return {"status": 0, "msg": "Goal not found"}, 404
            savedId = goalId
        else:
            savedId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "goal"}, prefix="GOL")
            mdb.goals.insert_one({
                "_id": savedId,
                "userId": userId,
                "title": title,
                "goalName": title,
                "category": category,
                "targetAmount": targetAmount,
                "currentAmount": currentAmount,
                "targetDate": targetDate,
                "notes": notes,
                "description": notes,
                "status": "completed" if currentAmount >= targetAmount else "active",
                "createdAt": now,
                "updatedAt": now,
            })

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="save_goal",
            entityType="goal",
            entityId=savedId,
            metadata={"title": title, "targetAmount": targetAmount},
        )
        return {"status": 1, "msg": "Savings goal saved successfully", "payload": {"_id": savedId}}

    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        goalId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")
        if not goalId:
            return {"status": 0, "msg": "Goal ID is required"}, 400

        now = datetime.datetime.now()
        res = mdb.goals.update_one(
            {"_id": goalId, "userId": userId, "status": {"$ne": "removed"}},
            {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
        )
        if res.matched_count == 0:
            return {"status": 0, "msg": "Goal not found or unauthorized"}, 404

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="delete_goal",
            entityType="goal",
            entityId=goalId,
        )
        return {"status": 1, "msg": "Savings goal deleted successfully"}
