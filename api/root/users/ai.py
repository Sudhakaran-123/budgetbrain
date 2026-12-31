import datetime
import calendar
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.ai_service import AISpendingService
from root.libs.audit_logger import logAuditActivity
from root.libs.rate_limiter import rateLimit

mdb = mongo.db


def _compute_monthly_stats(user_id: str, month: int, year: int) -> dict:
    start_date = datetime.datetime(year, month, 1, 0, 0, 0)
    end_date = (
        datetime.datetime(year + 1, 1, 1, 0, 0, 0)
        if month == 12
        else datetime.datetime(year, month + 1, 1, 0, 0, 0)
    )

    prev_month = 12 if month == 1 else month - 1
    prev_year = year - 1 if month == 1 else year
    prev_start = datetime.datetime(prev_year, prev_month, 1, 0, 0, 0)
    prev_end = start_date

    user_filter = {"$or": [{"userId": user_id}, {"user_id": user_id}], "status": {"$ne": "removed"}}

    txs = list(
        mdb.transactions.find(
            {"$and": [user_filter, {"date": {"$gte": start_date, "$lt": end_date}}]}
        )
    )
    prev_txs = list(
        mdb.transactions.find(
            {"$and": [user_filter, {"date": {"$gte": prev_start, "$lt": prev_end}}]}
        )
    )

    monthly_income = 0.0
    monthly_expenses = 0.0
    cat_spending = {}

    for tx in txs:
        amt = float(tx.get("amount", 0))
        if tx.get("type") == "income":
            monthly_income += amt
        elif tx.get("type") == "expense":
            monthly_expenses += amt
            cat = tx.get("category", "Other")
            cat_spending[cat] = cat_spending.get(cat, 0.0) + amt

    prev_expenses = 0.0
    prev_cat_spending = {}
    for tx in prev_txs:
        if tx.get("type") == "expense":
            amt = float(tx.get("amount", 0))
            prev_expenses += amt
            cat = tx.get("category", "Other")
            prev_cat_spending[cat] = prev_cat_spending.get(cat, 0.0) + amt

    savings = monthly_income - monthly_expenses
    savings_rate = round((savings / monthly_income) * 100, 1) if monthly_income > 0 else 0.0
    mom_change_pct = (
        round(((monthly_expenses - prev_expenses) / prev_expenses) * 100, 1)
        if prev_expenses > 0
        else None
    )

    cat_breakdown = []
    for cat, amt in sorted(cat_spending.items(), key=lambda x: x[1], reverse=True):
        pct = round((amt / monthly_expenses) * 100, 1) if monthly_expenses > 0 else 0.0
        prev_amt = prev_cat_spending.get(cat, 0.0)
        cat_mom = (
            round(((amt - prev_amt) / prev_amt) * 100, 1)
            if prev_amt > 0
            else None
        )
        cat_breakdown.append({
            "category": cat,
            "amount": amt,
            "percentage": pct,
            "momChangePct": cat_mom,
        })

    top_cat = cat_breakdown[0]["category"] if cat_breakdown else "None"
    top_amt = cat_breakdown[0]["amount"] if cat_breakdown else 0.0

    budgets = list(
        mdb.budgets.find({
            "$and": [user_filter, {"month": month, "year": year}]
        })
    )
    budget_alerts = []
    for b in budgets:
        b_cat = b.get("category")
        b_amt = float(b.get("budgetAmount", 0))
        spent = cat_spending.get(b_cat, 0.0)
        if spent > b_amt and b_amt > 0:
            budget_alerts.append(
                f"⚠️ Budget exceeded for {b_cat}! Spent ₹{spent:,.2f} of ₹{b_amt:,.2f} limit ({round((spent/b_amt)*100, 1)}%)."
            )
        elif b_amt > 0 and (spent / b_amt) >= 0.8:
            budget_alerts.append(
                f"⚠️ Warning: Used {round((spent/b_amt)*100, 1)}% of your {b_cat} budget (₹{spent:,.2f} of ₹{b_amt:,.2f})."
            )

    return {
        "month": month,
        "year": year,
        "monthName": calendar.month_name[month],
        "monthlyIncome": monthly_income,
        "monthlyExpenses": monthly_expenses,
        "prevMonthExpenses": prev_expenses,
        "momExpenseChangePct": mom_change_pct,
        "savings": savings,
        "savingsRate": savings_rate,
        "topCategory": top_cat,
        "topCategoryAmount": top_amt,
        "categoryBreakdown": cat_breakdown,
        "budgetAlerts": budget_alerts,
    }


class AnalyzeSpending(Resource):
    @jwt_required()
    def get(self):
        user_id = get_jwt_identity()
        args = flask_request.args

        now = datetime.datetime.now()
        try:
            month = int(args.get("month", now.month))
            year = int(args.get("year", now.year))
        except ValueError:
            month = now.month
            year = now.year

        saved_doc = mdb.ai_insights.find_one(
            {"$or": [{"userId": user_id}, {"user_id": user_id}], "month": month, "year": year},
            {"_id": 0},
        )

        if saved_doc:
            ins = saved_doc.get("insights", {})
            return {
                "status": 1,
                "class": "success",
                "msg": "Saved AI insight retrieved",
                "payload": {
                    "hasSaved": True,
                    "stats": saved_doc.get("stats"),
                    "insights": ins.get("insights", []) if isinstance(ins, dict) else ins,
                    "summary": ins.get("summary", "") if isinstance(ins, dict) else "",
                    "aiInsights": ins.get("aiInsights", "") if isinstance(ins, dict) else "",
                    "aiProvider": ins.get("aiProvider", "Local AI") if isinstance(ins, dict) else "Local AI",
                    "aiReason": ins.get("aiReason", "") if isinstance(ins, dict) else "",
                    "ollamaStatus": ins.get("ollamaStatus", "Offline") if isinstance(ins, dict) else "Offline",
                    "promptPreview": ins.get("promptPreview", "") if isinstance(ins, dict) else "",
                    "recommendations": ins.get("recommendations", []) if isinstance(ins, dict) else [],
                    "createdAt": str(saved_doc.get("created_at") or saved_doc.get("createdAt")),
                },
            }

        return {
            "status": 1,
            "class": "info",
            "msg": "No previous analysis for this period",
            "payload": {"hasSaved": False},
        }

    @jwt_required()
    @rateLimit(maxRequests=15, windowSeconds=60)
    def post(self):
        user_id = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}

        now = datetime.datetime.now()
        try:
            month = int(data.get("month", now.month))
            year = int(data.get("year", now.year))
        except ValueError:
            month = now.month
            year = now.year

        user_doc = mdb.users.find_one({"_id": user_id}, {"aiConsent": 1})
        allow_gemini = bool(data.get("aiConsent")) or bool(user_doc and user_doc.get("aiConsent"))

        # Persist user consent if explicitly granted
        if data.get("aiConsent") is True:
            mdb.users.update_one({"_id": user_id}, {"$set": {"aiConsent": True, "updatedAt": now}})

        stats = _compute_monthly_stats(user_id, month, year)
        insights = AISpendingService.generate_spending_insights(stats, allow_gemini=allow_gemini)

        insight_id = uniqueId(digit=8, isNum=True, ref={"user_id": user_id, "type": "ai_insight"}, prefix="AIS")
        existing_ai = mdb.ai_insights.find_one({
            "$or": [{"userId": user_id}, {"user_id": user_id}],
            "month": month,
            "year": year,
        })

        if existing_ai:
            mdb.ai_insights.update_one(
                {"_id": existing_ai["_id"]},
                {
                    "$set": {
                        "stats": stats,
                        "insights": insights,
                        "updated_at": now,
                        "updatedAt": now,
                    }
                },
            )
        else:
            mdb.ai_insights.insert_one({
                "_id": insight_id,
                "userId": user_id,
                "user_id": user_id,
                "month": month,
                "year": year,
                "stats": stats,
                "insights": insights,
                "created_at": now,
                "createdAt": now,
                "updated_at": now,
                "updatedAt": now,
            })

        logAuditActivity(
            userId=user_id,
            actorRole="user",
            action="ai_analysis_generated",
            entityType="ai_insight",
            entityId=existing_ai["_id"] if existing_ai else insight_id,
            metadata={
                "month": month,
                "year": year,
                "aiProvider": insights.get("aiProvider"),
                "ollamaStatus": insights.get("ollamaStatus"),
            },
        )

        return {
            "status": 1,
            "class": "success",
            "msg": "AI spending analysis completed",
            "payload": {
                "hasSaved": True,
                "stats": stats,
                "insights": insights.get("insights", []),
                "summary": insights.get("summary", ""),
                "aiInsights": insights.get("aiInsights", ""),
                "aiProvider": insights.get("aiProvider", "Deterministic Fallback"),
                "aiReason": insights.get("aiReason", ""),
                "ollamaStatus": insights.get("ollamaStatus", "Offline"),
                "promptPreview": insights.get("promptPreview", ""),
                "recommendations": insights.get("recommendations", []),
                "createdAt": str(now),
            },
        }


class AskAIFinancialQuestion(Resource):
    @jwt_required()
    @rateLimit(maxRequests=15, windowSeconds=60)
    def post(self):
        user_id = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        question = str(data.get("question", "")).strip()

        if not question or len(question) < 3:
            return {"status": 0, "msg": "Please enter a valid question (at least 3 characters)."}, 400
        if len(question) > 500:
            return {"status": 0, "msg": "Question must be 500 characters or fewer."}, 400

        now = datetime.datetime.now()
        try:
            month = int(data.get("month", now.month))
            year = int(data.get("year", now.year))
        except ValueError:
            month = now.month
            year = now.year

        user_doc = mdb.users.find_one({"_id": user_id}, {"aiConsent": 1})
        allow_gemini = bool(data.get("aiConsent")) or bool(user_doc and user_doc.get("aiConsent"))

        stats = _compute_monthly_stats(user_id, month, year)
        result = AISpendingService.answer_financial_question(stats, question, allow_gemini=allow_gemini)

        return {
            "status": 1,
            "msg": "Answer generated",
            "payload": {
                "question": question,
                "answer": result["answer"],
                "provider": result["provider"],
                "disclaimer": "Advisory financial awareness only. Not professional financial or investment advice.",
            },
        }
