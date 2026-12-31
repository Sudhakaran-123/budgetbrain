import datetime
import math
import urllib.request
import json
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import get_jwt_identity

from root.db import mongo
from root.libs.auth_helpers import adminRequired
from root.libs.audit_logger import logAuditActivity
from root.libs.redis_session import pingRedis
from config import MONGO_DB_NAME, OLLAMA_BASE_URL, OLLAMA_MODEL, SESSION_TTL_SECONDS

mdb = mongo.db


class AdminStats(Resource):
    @adminRequired
    def get(self):
        """
        System-level KPIs and activity aggregates for the Admin Dashboard.
        Excludes detailed personal financial records of users.
        """
        totalUsers = mdb.users.count_documents({})
        activeUsers = mdb.users.count_documents({"isActive": {"$ne": False}})
        inactiveUsers = totalUsers - activeUsers
        adminCount = mdb.users.count_documents({"role": "admin"})

        totalTransactions = mdb.transactions.count_documents({})
        totalBudgets = mdb.budgets.count_documents({})
        totalAuditLogs = mdb.auditLogs.count_documents({})

        # Check AI insights count
        totalAiInsights = (
            mdb.aiInsights.count_documents({})
            if "aiInsights" in mdb.list_collection_names()
            else mdb.ai_insights.count_documents({})
            if "ai_insights" in mdb.list_collection_names()
            else 0
        )

        # Recent 5 audit logs
        recentLogs = list(
            mdb.auditLogs.find({}, {"metadata": 0})
            .sort([("createdAt", -1)])
            .limit(6)
        )
        for log in recentLogs:
            log["createdAt"] = str(log.get("createdAt", ""))

        return {
            "status": 1,
            "class": "success",
            "msg": "Admin statistics retrieved successfully",
            "payload": {
                "users": {
                    "total": totalUsers,
                    "active": activeUsers,
                    "inactive": inactiveUsers,
                    "admins": adminCount,
                },
                "records": {
                    "totalTransactions": totalTransactions,
                    "totalBudgets": totalBudgets,
                    "totalAiInsights": totalAiInsights,
                    "totalAuditLogs": totalAuditLogs,
                },
                "recentLogs": recentLogs,
            },
        }


class AdminUsers(Resource):
    @adminRequired
    def get(self):
        """
        List all registered users with administrative metadata, search, and pagination.
        """
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 10))))
        search = args.get("search", "").strip()
        roleFilter = args.get("role", "").strip()
        statusFilter = args.get("status", "").strip()

        filterQuery = {}
        if search:
            filterQuery["$or"] = [
                {"email": {"$regex": search, "$options": "i"}},
                {"fullName": {"$regex": search, "$options": "i"}},
                {"_id": {"$regex": search, "$options": "i"}},
            ]
        if roleFilter and roleFilter != "all":
            filterQuery["role"] = roleFilter
        if statusFilter and statusFilter != "all":
            filterQuery["isActive"] = statusFilter == "active"

        total = mdb.users.count_documents(filterQuery)
        totalPages = math.ceil(total / pageSize) if total > 0 else 1

        usersCursor = (
            mdb.users.find(filterQuery, {"password": 0})
            .sort([("createdAt", -1), ("created_at", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )

        userList = []
        for u in usersCursor:
            uId = u.get("_id")
            # Get transaction and budget count for metadata
            txCount = mdb.transactions.count_documents({
                "$or": [{"userId": uId}, {"user_id": uId}]
            })
            bgtCount = mdb.budgets.count_documents({
                "$or": [{"userId": uId}, {"user_id": uId}]
            })

            userList.append({
                "_id": uId,
                "email": u.get("email"),
                "fullName": u.get("fullName") or u.get("email", "").split("@")[0].capitalize(),
                "role": u.get("role", "user"),
                "isActive": u.get("isActive", True),
                "currency": u.get("currency", "INR"),
                "createdAt": str(u.get("createdAt") or u.get("created_at") or ""),
                "totalTransactions": txCount,
                "totalBudgets": bgtCount,
            })

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "list": userList,
                "total": total,
                "page": page,
                "pageSize": pageSize,
                "totalPages": totalPages,
            },
        }

    @adminRequired
    def put(self):
        """
        Update user account status (active/inactive) or user role (user/admin).
        """
        currentAdminId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        targetUserId = data.get("userId") or data.get("_id")

        if not targetUserId:
            return {"status": 0, "msg": "Target User ID is required"}, 400

        targetUser = mdb.users.find_one({"_id": targetUserId})
        if not targetUser:
            return {"status": 0, "msg": "User not found"}, 404

        updateData = {}
        now = datetime.datetime.now()

        # Update active status
        if "isActive" in data:
            newStatus = bool(data["isActive"])
            # Prevent admin from deactivating themselves
            if targetUserId == currentAdminId and not newStatus:
                return {
                    "status": 0,
                    "msg": "Security constraint: You cannot deactivate your own administrative account.",
                }, 400
            updateData["isActive"] = newStatus

        # Update role
        if "role" in data:
            newRole = str(data["role"]).strip().lower()
            if newRole not in ["user", "admin"]:
                return {"status": 0, "msg": "Invalid role specified"}, 400
            # Prevent admin from demoting themselves
            if targetUserId == currentAdminId and newRole != "admin":
                return {
                    "status": 0,
                    "msg": "Security constraint: You cannot revoke your own administrator role.",
                }, 400
            updateData["role"] = newRole

        if updateData:
            updateData["updatedAt"] = now
            mdb.users.update_one({"_id": targetUserId}, {"$set": updateData})
            logAuditActivity(
                userId=currentAdminId,
                actorRole="admin",
                action="admin_updated_user",
                entityType="user",
                entityId=targetUserId,
                metadata={"updatedFields": updateData, "targetUserEmail": targetUser.get("email")},
            )

        return {
            "status": 1,
            "class": "success",
            "msg": "User account updated successfully",
            "payload": {"userId": targetUserId, "updated": updateData},
        }


class AdminUserDetails(Resource):
    @adminRequired
    def get(self):
        """
        Retrieve selected user's account metadata, monthly salary records,
        total expenses, remaining balance, savings, expense history, and audit activity.
        Strictly scoped to targetUserId and audit-logged. Never exposes passwords or tokens.
        """
        currentAdminId = get_jwt_identity()
        targetUserId = flask_request.args.get("userId", "").strip()
        if not targetUserId:
            return {"status": 0, "msg": "userId query parameter is required"}, 400

        user = mdb.users.find_one({"_id": targetUserId}, {"password": 0})
        if not user:
            return {"status": 0, "msg": "User not found"}, 404

        now = datetime.datetime.now()
        try:
            month = int(flask_request.args.get("month", now.month))
            year = int(flask_request.args.get("year", now.year))
        except ValueError:
            month = now.month
            year = now.year

        startMonth = datetime.datetime(year, month, 1, 0, 0, 0)
        endMonth = (
            datetime.datetime(year + 1, 1, 1, 0, 0, 0)
            if month == 12
            else datetime.datetime(year, month + 1, 1, 0, 0, 0)
        )

        userFilter = {"$or": [{"userId": targetUserId}, {"user_id": targetUserId}]}

        incomeCount = mdb.transactions.count_documents({"$and": [userFilter, {"type": "income"}]})
        expenseCount = mdb.transactions.count_documents({"$and": [userFilter, {"type": "expense"}]})
        budgetCount = mdb.budgets.count_documents(userFilter)
        goalCount = mdb.goals.count_documents({"userId": targetUserId})
        recurringCount = mdb.recurringTransactions.count_documents({"userId": targetUserId})
        customCatCount = mdb.categories.count_documents({"userId": targetUserId})
        aiCount = mdb.ai_insights.count_documents(userFilter)

        # Selected month's financial summary strictly for this user (active records only)
        monthTxs = list(
            mdb.transactions.find({
                "$and": [
                    userFilter,
                    {"status": {"$ne": "removed"}},
                    {"date": {"$gte": startMonth, "$lt": endMonth}},
                ]
            })
        )
        monthlySalary = sum(float(t.get("amount", 0)) for t in monthTxs if t.get("type") == "income")
        totalExpenses = sum(float(t.get("amount", 0)) for t in monthTxs if t.get("type") == "expense")
        remainingBalance = monthlySalary - totalExpenses
        expensePercentage = round((totalExpenses / monthlySalary) * 100, 1) if monthlySalary > 0 else 0.0

        # Monthly salary records for this user (including status so admin sees active/removed)
        salaryCursor = (
            mdb.transactions.find({"$and": [userFilter, {"type": "income"}]})
            .sort([("date", -1)])
            .limit(25)
        )
        salaryRecords = []
        for s in salaryCursor:
            dt = s.get("date")
            salaryRecords.append({
                "_id": s.get("_id"),
                "amount": float(s.get("amount", 0)),
                "category": s.get("category", "Salary"),
                "description": s.get("description", ""),
                "status": s.get("status", "active"),
                "date": dt.strftime("%Y-%m-%d") if isinstance(dt, datetime.datetime) else str(dt)[:10],
            })

        # Expense history for this user (including status)
        expenseCursor = (
            mdb.transactions.find({"$and": [userFilter, {"type": "expense"}]})
            .sort([("date", -1)])
            .limit(50)
        )
        expenseHistory = []
        for e in expenseCursor:
            dt = e.get("date")
            expenseHistory.append({
                "_id": e.get("_id"),
                "amount": float(e.get("amount", 0)),
                "category": e.get("category", "Other"),
                "paymentMethod": e.get("paymentMethod", "UPI"),
                "description": e.get("description", ""),
                "status": e.get("status", "active"),
                "date": dt.strftime("%Y-%m-%d") if isinstance(dt, datetime.datetime) else str(dt)[:10],
            })

        # Budgets for this user
        budgetsList = []
        for b in mdb.budgets.find(userFilter).sort([("year", -1), ("month", -1)]).limit(30):
            budgetsList.append({
                "_id": b.get("_id"),
                "category": b.get("category"),
                "budgetAmount": float(b.get("budgetAmount", 0)),
                "month": b.get("month"),
                "year": b.get("year"),
                "status": b.get("status", "active"),
            })

        # Savings goals for this user
        goalsList = []
        for g in mdb.goals.find({"userId": targetUserId}).sort([("createdAt", -1)]).limit(30):
            goalsList.append({
                "_id": g.get("_id"),
                "title": g.get("title"),
                "targetAmount": float(g.get("targetAmount", 0)),
                "currentAmount": float(g.get("currentAmount", 0)),
                "targetDate": str(g.get("targetDate", ""))[:10],
                "status": g.get("status", "active"),
            })

        # AI Insights for this user
        aiInsightsList = []
        for aiDoc in mdb.ai_insights.find(userFilter).sort([("updatedAt", -1), ("createdAt", -1)]).limit(20):
            ins = aiDoc.get("insights", {})
            aiInsightsList.append({
                "_id": aiDoc.get("_id"),
                "month": aiDoc.get("month"),
                "year": aiDoc.get("year"),
                "aiProvider": ins.get("aiProvider", "Local AI") if isinstance(ins, dict) else "Local AI",
                "summary": ins.get("summary", "") if isinstance(ins, dict) else "",
                "status": aiDoc.get("status", "active"),
                "createdAt": str(aiDoc.get("createdAt") or aiDoc.get("created_at") or ""),
            })

        recentActivityCursor = (
            mdb.auditLogs.find({"userId": targetUserId})
            .sort([("createdAt", -1)])
            .limit(25)
        )
        recentActivity = []
        for log in recentActivityCursor:
            recentActivity.append({
                "_id": log.get("_id"),
                "action": log.get("action"),
                "entityType": log.get("entityType"),
                "entityId": log.get("entityId"),
                "status": log.get("status"),
                "createdAt": str(log.get("createdAt", "")),
                "metadata": log.get("metadata", {}),
            })

        logAuditActivity(
            userId=currentAdminId,
            actorRole="admin",
            action="admin_viewed_user_details",
            entityType="user",
            entityId=targetUserId,
            metadata={"month": month, "year": year},
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "User details retrieved successfully",
            "payload": {
                "user": {
                    "_id": user.get("_id"),
                    "email": user.get("email"),
                    "fullName": user.get("fullName") or user.get("email", "").split("@")[0].capitalize(),
                    "role": user.get("role", "user"),
                    "isActive": user.get("isActive", True),
                    "currency": user.get("currency", "INR"),
                    "theme": user.get("theme", "light"),
                    "aiConsent": bool(user.get("aiConsent", False)),
                    "createdAt": str(user.get("createdAt") or user.get("created_at") or ""),
                    "updatedAt": str(user.get("updatedAt") or user.get("updated_at") or ""),
                },
                "usage": {
                    "incomeCount": incomeCount,
                    "expenseCount": expenseCount,
                    "totalTransactions": incomeCount + expenseCount,
                    "budgetCount": budgetCount,
                    "goalCount": goalCount,
                    "recurringCount": recurringCount,
                    "customCategoryCount": customCatCount,
                    "aiAnalysisCount": aiCount,
                },
                "financialSummary": {
                    "month": month,
                    "year": year,
                    "monthlySalary": monthlySalary,
                    "totalExpenses": totalExpenses,
                    "remainingBalance": remainingBalance,
                    "savings": remainingBalance,
                    "expensePercentage": expensePercentage,
                },
                "salaryRecords": salaryRecords,
                "expenseHistory": expenseHistory,
                "budgets": budgetsList,
                "goals": goalsList,
                "aiInsights": aiInsightsList,
                "recentActivity": recentActivity,
            },
        }


class AdminAuditLogs(Resource):
    @adminRequired
    def get(self):
        """
        List audit activity logs with pagination and search.
        """
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))
        action = args.get("action", "").strip()
        actorRole = args.get("actorRole", "").strip()
        status = args.get("status", "").strip()

        filterQuery = {}
        if action and action != "all":
            filterQuery["action"] = action
        if actorRole and actorRole != "all":
            filterQuery["actorRole"] = actorRole
        if status and status != "all":
            filterQuery["status"] = status

        total = mdb.auditLogs.count_documents(filterQuery)
        totalPages = math.ceil(total / pageSize) if total > 0 else 1

        logsCursor = (
            mdb.auditLogs.find(filterQuery)
            .sort([("createdAt", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )

        logsList = []
        for l in logsCursor:
            logsList.append({
                "_id": l.get("_id"),
                "userId": l.get("userId"),
                "actorRole": l.get("actorRole"),
                "action": l.get("action"),
                "entityType": l.get("entityType"),
                "entityId": l.get("entityId"),
                "status": l.get("status"),
                "createdAt": str(l.get("createdAt")),
                "metadata": l.get("metadata", {}),
            })

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "list": logsList,
                "total": total,
                "page": page,
                "pageSize": pageSize,
                "totalPages": totalPages,
            },
        }


class AdminSystemHealth(Resource):
    @adminRequired
    def get(self):
        """
        Check database connectivity and Ollama local service status.
        """
        dbStatus = "Connected"
        try:
            mongo.client.server_info()
        except Exception as e:
            dbStatus = f"Error: {e}"

        # Ping Ollama service
        ollamaStatus = "Offline"
        ollamaModels = []
        try:
            req = urllib.request.Request(
                f"{OLLAMA_BASE_URL}/api/tags",
                headers={"User-Agent": "BudgetBrain-HealthCheck"},
            )
            with urllib.request.urlopen(req, timeout=2) as response:
                if response.status == 200:
                    ollamaStatus = "Online"
                    data = json.loads(response.read().decode("utf-8"))
                    ollamaModels = [m.get("name") for m in data.get("models", [])]
        except Exception:
            ollamaStatus = "Offline / Unreachable"

        return {
            "status": 1,
            "class": "success",
            "msg": "System health diagnostics completed",
            "payload": {
                "database": {
                    "name": MONGO_DB_NAME,
                    "status": dbStatus,
                    "collections": mongo.db.list_collection_names(),
                },
                "aiService": {
                    "baseUrl": OLLAMA_BASE_URL,
                    "configuredModel": OLLAMA_MODEL,
                    "status": ollamaStatus,
                    "installedModels": ollamaModels,
                },
                "redisSession": {
                    "status": "Connected" if pingRedis() else "Offline",
                    "ttlSeconds": SESSION_TTL_SECONDS,
                },
                "timestamp": str(datetime.datetime.now()),
            },
        }


def _getUserLookupMap():
    usersMap = {}
    for u in mdb.users.find({}, {"fullName": 1, "email": 1, "status": 1}):
        usersMap[u["_id"]] = {
            "fullName": u.get("fullName") or u.get("email", "").split("@")[0].capitalize(),
            "email": u.get("email", ""),
            "userStatus": u.get("status", "active"),
        }
    return usersMap


class AdminTransactions(Resource):
    @adminRequired
    def get(self):
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))
        statusFilter = args.get("status", "all").strip().lower()
        txType = args.get("type", "all").strip().lower()
        search = args.get("search", "").strip()

        query = {}
        if statusFilter == "removed":
            query["status"] = "removed"
        elif statusFilter == "active":
            query["status"] = {"$ne": "removed"}
        if txType in ["income", "expense"]:
            query["type"] = txType
        if search:
            query["$or"] = [
                {"category": {"$regex": search, "$options": "i"}},
                {"description": {"$regex": search, "$options": "i"}},
            ]

        total = mdb.transactions.count_documents(query)
        cursor = (
            mdb.transactions.find(query)
            .sort([("date", -1), ("createdAt", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )
        usersMap = _getUserLookupMap()
        items = []
        for t in cursor:
            uid = t.get("userId") or t.get("user_id") or ""
            uInfo = usersMap.get(uid, {})
            dt = t.get("date")
            items.append({
                "_id": t.get("_id"),
                "userId": uid,
                "userName": uInfo.get("fullName", "Unknown"),
                "userEmail": uInfo.get("email", ""),
                "type": t.get("type", "expense"),
                "category": t.get("category", "Other"),
                "amount": float(t.get("amount", 0)),
                "paymentMethod": t.get("paymentMethod", "UPI"),
                "description": t.get("description", ""),
                "date": dt.strftime("%Y-%m-%d") if isinstance(dt, datetime.datetime) else str(dt)[:10],
                "status": t.get("status", "active"),
            })

        return {
            "status": 1,
            "msg": "Platform transactions retrieved",
            "payload": {"list": items, "total": total, "page": page, "pageSize": pageSize},
        }


class AdminBudgets(Resource):
    @adminRequired
    def get(self):
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))
        statusFilter = args.get("status", "all").strip().lower()

        query = {}
        if statusFilter == "removed":
            query["status"] = "removed"
        elif statusFilter == "active":
            query["status"] = {"$ne": "removed"}

        total = mdb.budgets.count_documents(query)
        cursor = (
            mdb.budgets.find(query)
            .sort([("year", -1), ("month", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )
        usersMap = _getUserLookupMap()
        items = []
        for b in cursor:
            uid = b.get("userId") or b.get("user_id") or ""
            uInfo = usersMap.get(uid, {})
            items.append({
                "_id": b.get("_id"),
                "userId": uid,
                "userName": uInfo.get("fullName", "Unknown"),
                "userEmail": uInfo.get("email", ""),
                "category": b.get("category"),
                "budgetAmount": float(b.get("budgetAmount", 0)),
                "month": b.get("month"),
                "year": b.get("year"),
                "status": b.get("status", "active"),
            })

        return {
            "status": 1,
            "msg": "Platform budgets retrieved",
            "payload": {"list": items, "total": total, "page": page, "pageSize": pageSize},
        }


class AdminGoals(Resource):
    @adminRequired
    def get(self):
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))
        statusFilter = args.get("status", "all").strip().lower()

        query = {}
        if statusFilter in ["active", "completed", "removed"]:
            query["status"] = statusFilter

        total = mdb.goals.count_documents(query)
        cursor = (
            mdb.goals.find(query)
            .sort([("createdAt", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )
        usersMap = _getUserLookupMap()
        items = []
        for g in cursor:
            uid = g.get("userId") or ""
            uInfo = usersMap.get(uid, {})
            targetAmt = float(g.get("targetAmount", 0))
            currAmt = float(g.get("currentAmount", 0))
            items.append({
                "_id": g.get("_id"),
                "userId": uid,
                "userName": uInfo.get("fullName", "Unknown"),
                "userEmail": uInfo.get("email", ""),
                "title": g.get("title"),
                "targetAmount": targetAmt,
                "currentAmount": currAmt,
                "percentage": round((currAmt / targetAmt) * 100, 1) if targetAmt > 0 else 0.0,
                "targetDate": str(g.get("targetDate", ""))[:10],
                "status": g.get("status", "active"),
            })

        return {
            "status": 1,
            "msg": "Platform savings goals retrieved",
            "payload": {"list": items, "total": total, "page": page, "pageSize": pageSize},
        }


class AdminAIUsage(Resource):
    @adminRequired
    def get(self):
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))

        total = mdb.ai_insights.count_documents({})
        cursor = (
            mdb.ai_insights.find({})
            .sort([("updatedAt", -1), ("createdAt", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )
        usersMap = _getUserLookupMap()
        items = []
        for doc in cursor:
            uid = doc.get("userId") or doc.get("user_id") or ""
            uInfo = usersMap.get(uid, {})
            ins = doc.get("insights", {})
            items.append({
                "_id": doc.get("_id"),
                "userId": uid,
                "userName": uInfo.get("fullName", "Unknown"),
                "userEmail": uInfo.get("email", ""),
                "month": doc.get("month"),
                "year": doc.get("year"),
                "aiProvider": ins.get("aiProvider", "Local AI") if isinstance(ins, dict) else "Local AI",
                "ollamaStatus": ins.get("ollamaStatus", "Unknown") if isinstance(ins, dict) else "Unknown",
                "summary": ins.get("summary", "") if isinstance(ins, dict) else "",
                "status": doc.get("status", "active"),
                "createdAt": str(doc.get("updatedAt") or doc.get("createdAt") or doc.get("created_at") or ""),
            })

        # Top AI users summary (from ai_insights + auditLogs ai_analysis_generated)
        usageByUser = {}
        for doc in mdb.ai_insights.find({}, {"userId": 1, "user_id": 1, "updatedAt": 1, "createdAt": 1}):
            uid = doc.get("userId") or doc.get("user_id") or ""
            if not uid:
                continue
            entry = usageByUser.setdefault(uid, {
                "userId": uid,
                "userName": usersMap.get(uid, {}).get("fullName", "Unknown"),
                "userEmail": usersMap.get(uid, {}).get("email", ""),
                "analysisCount": 0,
                "lastUsedAt": "",
            })
            entry["analysisCount"] += 1
            dtStr = str(doc.get("updatedAt") or doc.get("createdAt") or "")
            if dtStr > entry["lastUsedAt"]:
                entry["lastUsedAt"] = dtStr

        topUsers = sorted(usageByUser.values(), key=lambda x: x["analysisCount"], reverse=True)

        return {
            "status": 1,
            "msg": "Platform AI usage retrieved",
            "payload": {
                "list": items,
                "topUsers": topUsers,
                "total": total,
                "page": page,
                "pageSize": pageSize,
            },
        }


class AdminServerLogs(Resource):
    @adminRequired
    def get(self):
        args = flask_request.args
        page = max(1, int(args.get("page", 1)))
        pageSize = max(1, min(100, int(args.get("pageSize", 15))))
        level = args.get("level", "all").strip().lower()
        search = args.get("search", "").strip()

        query = {"status": {"$ne": "removed"}}
        if level in ["error", "warning", "info"]:
            query["level"] = level
        if search:
            query["$or"] = [
                {"source": {"$regex": search, "$options": "i"}},
                {"message": {"$regex": search, "$options": "i"}},
                {"endpoint": {"$regex": search, "$options": "i"}},
            ]

        total = mdb.serverLogs.count_documents(query)
        cursor = (
            mdb.serverLogs.find(query)
            .sort([("createdAt", -1)])
            .skip((page - 1) * pageSize)
            .limit(pageSize)
        )
        items = []
        for doc in cursor:
            items.append({
                "_id": doc.get("_id"),
                "level": doc.get("level", "error"),
                "source": doc.get("source", "server"),
                "message": doc.get("message", ""),
                "endpoint": doc.get("endpoint", ""),
                "statusCode": doc.get("statusCode", 500),
                "details": doc.get("details", ""),
                "createdAt": str(doc.get("createdAt", "")),
            })

        return {
            "status": 1,
            "msg": "Server error logs retrieved",
            "payload": {"list": items, "total": total, "page": page, "pageSize": pageSize},
        }

    @adminRequired
    def delete(self):
        now = datetime.datetime.now()
        mdb.serverLogs.update_many(
            {"status": {"$ne": "removed"}},
            {"$set": {"status": "removed", "deletedAt": now}},
        )
        return {"status": 1, "msg": "Server logs cleared (soft-removed)"}
