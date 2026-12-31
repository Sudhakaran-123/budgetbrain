import datetime
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity

mdb = mongo.db

DEFAULT_INCOME_CATEGORIES = [
    {"name": "Salary", "icon": "💼", "type": "income", "isDefault": True},
    {"name": "Freelance", "icon": "💻", "type": "income", "isDefault": True},
    {"name": "Business", "icon": "🏢", "type": "income", "isDefault": True},
    {"name": "Rental Income", "icon": "🏠", "type": "income", "isDefault": True},
    {"name": "Other Income", "icon": "💰", "type": "income", "isDefault": True},
]

DEFAULT_EXPENSE_CATEGORIES = [
    {"name": "Food", "icon": "🍔", "type": "expense", "isDefault": True},
    {"name": "Groceries", "icon": "🛒", "type": "expense", "isDefault": True},
    {"name": "Transport", "icon": "🚌", "type": "expense", "isDefault": True},
    {"name": "Shopping", "icon": "🛍️", "type": "expense", "isDefault": True},
    {"name": "Bills", "icon": "💡", "type": "expense", "isDefault": True},
    {"name": "Rent", "icon": "🏡", "type": "expense", "isDefault": True},
    {"name": "Healthcare", "icon": "🏥", "type": "expense", "isDefault": True},
    {"name": "Education", "icon": "📚", "type": "expense", "isDefault": True},
    {"name": "Entertainment", "icon": "🎮", "type": "expense", "isDefault": True},
    {"name": "Travel", "icon": "✈️", "type": "expense", "isDefault": True},
    {"name": "Subscriptions", "icon": "🔄", "type": "expense", "isDefault": True},
    {"name": "Other", "icon": "📦", "type": "expense", "isDefault": True},
]


class UserCategories(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        customDocs = list(
            mdb.categories.find({"userId": userId, "status": {"$ne": "removed"}}).sort([("createdAt", -1)])
        )
        customList = [
            {
                "_id": c.get("_id"),
                "name": c.get("name"),
                "icon": c.get("icon", "🏷️"),
                "color": c.get("color", "#2563EB"),
                "type": c.get("type", "expense"),
                "isDefault": False,
            }
            for c in customDocs
        ]

        allCategories = DEFAULT_EXPENSE_CATEGORIES + DEFAULT_INCOME_CATEGORIES + customList
        return {
            "status": 1,
            "msg": "Categories retrieved successfully",
            "payload": {
                "list": allCategories,
                "custom": customList,
                "defaults": {
                    "income": DEFAULT_INCOME_CATEGORIES,
                    "expense": DEFAULT_EXPENSE_CATEGORIES,
                },
            },
        }

    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        catType = str(data.get("type", "expense")).strip().lower()
        icon = str(data.get("icon", "🏷️")).strip() or "🏷️"
        color = str(data.get("color", "#2563EB")).strip() or "#2563EB"

        if not name or len(name) < 2:
            return {"status": 0, "msg": "Category name must be at least 2 characters"}, 400
        if catType not in ["income", "expense"]:
            return {"status": 0, "msg": "Category type must be income or expense"}, 400

        # Check duplicates against defaults or user's custom categories
        defaultNames = {
            c["name"].lower()
            for c in (DEFAULT_INCOME_CATEGORIES + DEFAULT_EXPENSE_CATEGORIES)
        }
        if name.lower() in defaultNames:
            return {"status": 0, "msg": f"'{name}' is already a default category"}, 400

        existing = mdb.categories.find_one({
            "userId": userId,
            "name": {"$regex": f"^{name}$", "$options": "i"},
            "type": catType,
            "status": {"$ne": "removed"},
        })
        if existing:
            return {"status": 0, "msg": f"Custom category '{name}' already exists"}, 400

        catId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "category"}, prefix="CAT")
        now = datetime.datetime.now()
        doc = {
            "_id": catId,
            "userId": userId,
            "name": name,
            "icon": icon,
            "color": color,
            "type": catType,
            "isDefault": False,
            "status": "active",
            "createdAt": now,
            "updatedAt": now,
        }
        mdb.categories.insert_one(doc)

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="create_category",
            entityType="category",
            entityId=catId,
            metadata={"name": name, "type": catType},
        )

        return {
            "status": 1,
            "msg": "Custom category created successfully",
            "payload": {"category": doc},
        }

    @jwt_required()
    def put(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        catId = data.get("_id")
        if not catId:
            return {"status": 0, "msg": "Category ID is required"}, 400

        existing = mdb.categories.find_one({"_id": catId, "userId": userId, "status": {"$ne": "removed"}})
        if not existing:
            return {"status": 0, "msg": "Custom category not found"}, 404

        name = str(data.get("name", existing.get("name", ""))).strip()
        catType = str(data.get("type", existing.get("type", "expense"))).strip().lower()
        icon = str(data.get("icon", existing.get("icon", "🏷️"))).strip() or "🏷️"
        color = str(data.get("color", existing.get("color", "#2563EB"))).strip() or "#2563EB"

        if not name or len(name) < 2:
            return {"status": 0, "msg": "Category name must be at least 2 characters"}, 400
        if catType not in ["income", "expense"]:
            return {"status": 0, "msg": "Category type must be income or expense"}, 400

        dup = mdb.categories.find_one({
            "_id": {"$ne": catId},
            "userId": userId,
            "name": {"$regex": f"^{name}$", "$options": "i"},
            "type": catType,
            "status": {"$ne": "removed"},
        })
        if dup:
            return {"status": 0, "msg": f"Category '{name}' already exists"}, 400

        oldName = existing.get("name")
        now = datetime.datetime.now()
        mdb.categories.update_one(
            {"_id": catId, "userId": userId},
            {"$set": {"name": name, "type": catType, "icon": icon, "color": color, "updatedAt": now}},
        )

        # Cascade rename in user's transactions, budgets, and bills if name changed
        if oldName and oldName != name:
            mdb.transactions.update_many(
                {"$or": [{"userId": userId}, {"user_id": userId}], "category": oldName, "status": {"$ne": "removed"}},
                {"$set": {"category": name, "updatedAt": now}},
            )
            mdb.budgets.update_many(
                {"$or": [{"userId": userId}, {"user_id": userId}], "category": oldName, "status": {"$ne": "removed"}},
                {"$set": {"category": name, "updatedAt": now}},
            )
            mdb.bill_reminders.update_many(
                {"userId": userId, "category": oldName, "status": {"$ne": "removed"}},
                {"$set": {"category": name, "updatedAt": now}},
            )

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="update_category",
            entityType="category",
            entityId=catId,
            metadata={"oldName": oldName, "name": name, "type": catType},
        )
        return {"status": 1, "msg": "Custom category updated successfully"}

    @jwt_required()
    def delete(self):
        userId = get_jwt_identity()
        catId = flask_request.args.get("_id") or (flask_request.get_json(silent=True) or {}).get("_id")
        reassignTo = (flask_request.args.get("reassignTo") or (flask_request.get_json(silent=True) or {}).get("reassignTo") or "").strip()
        if not catId:
            return {"status": 0, "msg": "Category ID is required"}, 400

        existing = mdb.categories.find_one({"_id": catId, "userId": userId, "status": {"$ne": "removed"}})
        if not existing:
            return {"status": 0, "msg": "Custom category not found or unauthorized"}, 404

        catName = existing.get("name")
        txCount = mdb.transactions.count_documents({"$or": [{"userId": userId}, {"user_id": userId}], "category": catName, "status": {"$ne": "removed"}})
        budgetCount = mdb.budgets.count_documents({"$or": [{"userId": userId}, {"user_id": userId}], "category": catName, "status": {"$ne": "removed"}})
        inUseCount = txCount + budgetCount

        if inUseCount > 0 and not reassignTo:
            return {
                "status": 0,
                "msg": f"Category '{catName}' is used in {inUseCount} record(s). Provide a replacement category to migrate existing records.",
                "payload": {"inUseCount": inUseCount, "requiresReassign": True},
            }, 409

        now = datetime.datetime.now()
        if inUseCount > 0 and reassignTo:
            mdb.transactions.update_many(
                {"$or": [{"userId": userId}, {"user_id": userId}], "category": catName, "status": {"$ne": "removed"}},
                {"$set": {"category": reassignTo, "updatedAt": now}},
            )
            mdb.budgets.update_many(
                {"$or": [{"userId": userId}, {"user_id": userId}], "category": catName, "status": {"$ne": "removed"}},
                {"$set": {"category": reassignTo, "updatedAt": now}},
            )

        mdb.categories.update_one(
            {"_id": catId, "userId": userId, "status": {"$ne": "removed"}},
            {"$set": {"status": "removed", "deletedAt": now, "updatedAt": now}},
        )

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="delete_category",
            entityType="category",
            entityId=catId,
            metadata={"name": catName, "reassignedTo": reassignTo or None},
        )
        return {"status": 1, "msg": "Custom category deleted successfully"}
