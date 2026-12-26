import datetime
import calendar
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo

mdb = mongo.db


def getMonthDateRange(year: int, month: int):
    startDate = datetime.datetime(year, month, 1, 0, 0, 0)
    if month == 12:
        endDate = datetime.datetime(year + 1, 1, 1, 0, 0, 0)
    else:
        endDate = datetime.datetime(year, month + 1, 1, 0, 0, 0)
    return startDate, endDate


class DashboardAnalytics(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        args = flask_request.args

        now = datetime.datetime.now()
        rangePreset = args.get("rangePreset", "").strip().lower()
        startParam = args.get("startDate", "").strip()
        endParam = args.get("endDate", "").strip()

        try:
            selectedMonth = int(args.get("month", now.month))
            selectedYear = int(args.get("year", now.year))
        except ValueError:
            selectedMonth = now.month
            selectedYear = now.year

        if rangePreset == "previous_month":
            if now.month == 1:
                selectedMonth, selectedYear = 12, now.year - 1
            else:
                selectedMonth, selectedYear = now.month - 1, now.year
            startDate, endDate = getMonthDateRange(selectedYear, selectedMonth)
            periodLabel = f"{calendar.month_name[selectedMonth]} {selectedYear}"
        elif rangePreset == "last_3_months":
            endDate = now.replace(hour=23, minute=59, second=59)
            startDate = (now - datetime.timedelta(days=90)).replace(hour=0, minute=0, second=0)
            periodLabel = "Last 3 Months"
        elif rangePreset == "last_6_months":
            endDate = now.replace(hour=23, minute=59, second=59)
            startDate = (now - datetime.timedelta(days=180)).replace(hour=0, minute=0, second=0)
            periodLabel = "Last 6 Months"
        elif rangePreset == "custom" and startParam and endParam:
            try:
                startDate = datetime.datetime.strptime(startParam[:10], "%Y-%m-%d")
                endDate = datetime.datetime.strptime(endParam[:10], "%Y-%m-%d").replace(hour=23, minute=59, second=59)
                periodLabel = f"{startParam[:10]} to {endParam[:10]}"
            except Exception:
                startDate, endDate = getMonthDateRange(selectedYear, selectedMonth)
                periodLabel = f"{calendar.month_name[selectedMonth]} {selectedYear}"
        else:
            startDate, endDate = getMonthDateRange(selectedYear, selectedMonth)
            periodLabel = f"{calendar.month_name[selectedMonth]} {selectedYear}"

        userFilter = {"$or": [{"userId": userId}, {"user_id": userId}], "status": {"$ne": "removed"}}

        # Period Transactions
        monthFilter = {
            "$and": [
                userFilter,
                {"date": {"$gte": startDate, "$lt": endDate}},
            ]
        }

        monthTransactions = list(mdb.transactions.find(monthFilter))

        monthlyIncome = 0.0
        monthlyExpenses = 0.0
        categorySpending = {}
        categoryCounts = {}
        dailySpendingMap = {}

        for tx in monthTransactions:
            amount = float(tx.get("amount", 0))
            txType = tx.get("type", "expense")
            category = tx.get("category", "Other")
            txDt = tx.get("date")

            if txType == "income":
                monthlyIncome += amount
            elif txType == "expense":
                monthlyExpenses += amount
                categorySpending[category] = categorySpending.get(category, 0.0) + amount
                categoryCounts[category] = categoryCounts.get(category, 0) + 1
                if isinstance(txDt, datetime.datetime):
                    dayKey = txDt.strftime("%Y-%m-%d")
                    dailySpendingMap[dayKey] = dailySpendingMap.get(dayKey, 0.0) + amount

        totalDays = max(1, (endDate - startDate).days)
        averageDailyExpense = round(monthlyExpenses / totalDays, 2)
        dailyTrends = [
            {"date": k, "amount": round(v, 2)}
            for k, v in sorted(dailySpendingMap.items())
        ]

        savings = monthlyIncome - monthlyExpenses
        savingsRate = round((savings / monthlyIncome) * 100, 1) if monthlyIncome > 0 else 0.0

        # Category Breakdown sorted descending
        categoryBreakdown = []
        for cat, spent in sorted(categorySpending.items(), key=lambda x: x[1], reverse=True):
            pct = round((spent / monthlyExpenses) * 100, 1) if monthlyExpenses > 0 else 0.0
            categoryBreakdown.append({
                "category": cat,
                "amount": spent,
                "percentage": pct,
                "transactionCount": categoryCounts.get(cat, 0),
            })

        topCategory = categoryBreakdown[0]["category"] if categoryBreakdown else "None"
        topCategoryAmount = categoryBreakdown[0]["amount"] if categoryBreakdown else 0.0

        # Monthly Trends for the past 6 months
        monthlyTrends = []
        for i in range(5, -1, -1):
            targetDate = now - datetime.timedelta(days=i * 30)
            m = targetDate.month
            y = targetDate.year
            sDt, eDt = getMonthDateRange(y, m)

            txs = list(
                mdb.transactions.find(
                    {
                        "$and": [
                            userFilter,
                            {"date": {"$gte": sDt, "$lt": eDt}},
                        ]
                    },
                    {"type": 1, "amount": 1},
                )
            )
            mInc = sum(float(t.get("amount", 0)) for t in txs if t.get("type") == "income")
            mExp = sum(float(t.get("amount", 0)) for t in txs if t.get("type") == "expense")
            monthLabel = f"{calendar.month_abbr[m]} {y}"

            monthlyTrends.append({
                "month": monthLabel,
                "year": y,
                "monthNum": m,
                "income": mInc,
                "expense": mExp,
                "savings": mInc - mExp,
            })

        # Budgets for selected month
        budgetsRaw = list(
            mdb.budgets.find({
                "$and": [
                    userFilter,
                    {"month": selectedMonth, "year": selectedYear},
                ]
            })
        )
        budgetSummaryList = []
        totalBudgetLimit = 0.0
        totalBudgetSpent = 0.0

        for b in budgetsRaw:
            bCat = b.get("category")
            bAmt = float(b.get("budgetAmount", 0))
            catSpent = categorySpending.get(bCat, 0.0)

            totalBudgetLimit += bAmt
            totalBudgetSpent += catSpent

            pctUsed = round((catSpent / bAmt) * 100, 1) if bAmt > 0 else 0.0
            budgetSummaryList.append({
                "category": bCat,
                "budgetAmount": bAmt,
                "spentAmount": catSpent,
                "percentageUsed": pctUsed,
                "isExceeded": catSpent > bAmt,
                "isWarning": pctUsed >= 80 and catSpent <= bAmt,
            })

        # Recent 5 transactions
        recentTxCursor = (
            mdb.transactions.find(userFilter)
            .sort([("date", -1), ("createdAt", -1), ("created_at", -1)])
            .limit(5)
        )
        recentTransactions = []
        for r in recentTxCursor:
            if isinstance(r.get("date"), datetime.datetime):
                r["formattedDate"] = r["date"].strftime("%d %b %Y")
                r["formatted_date"] = r["date"].strftime("%d %b %Y")
                r["date"] = r["date"].strftime("%Y-%m-%d %H:%M:%S")
            recentTransactions.append(r)

        # All-time summary
        allTx = list(mdb.transactions.find(userFilter, {"type": 1, "amount": 1}))
        allTimeIncome = sum(float(t.get("amount", 0)) for t in allTx if t.get("type") == "income")
        allTimeExpenses = sum(float(t.get("amount", 0)) for t in allTx if t.get("type") == "expense")

        # Upcoming recurring transactions (active, next 5)
        upcomingRecurringRaw = list(
            mdb.recurringTransactions.find({"userId": userId, "status": "active"})
            .sort([("nextPaymentDate", 1)])
            .limit(5)
        )
        upcomingRecurring = [
            {
                "_id": r.get("_id"),
                "type": r.get("type", "expense"),
                "amount": float(r.get("amount", 0)),
                "category": r.get("category", "Bills"),
                "frequency": r.get("frequency", "monthly"),
                "description": r.get("description", ""),
                "nextPaymentDate": str(r.get("nextPaymentDate", ""))[:10],
            }
            for r in upcomingRecurringRaw
        ]

        return {
            "status": 1,
            "class": "success",
            "msg": "success",
            "payload": {
                "month": selectedMonth,
                "year": selectedYear,
                "monthName": calendar.month_name[selectedMonth],
                "periodLabel": periodLabel,
                "monthlyIncome": monthlyIncome,
                "monthlyExpenses": monthlyExpenses,
                "savings": savings,
                "savingsRate": savingsRate,
                "averageDailyExpense": averageDailyExpense,
                "dailyTrends": dailyTrends,
                "topCategory": topCategory,
                "topCategoryAmount": topCategoryAmount,
                "categoryBreakdown": categoryBreakdown,
                "monthlyTrends": monthlyTrends,
                "budgets": {
                    "totalBudget": totalBudgetLimit,
                    "totalSpent": totalBudgetSpent,
                    "remaining": max(0.0, totalBudgetLimit - totalBudgetSpent),
                    "overallPercentage": round((totalBudgetSpent / totalBudgetLimit) * 100, 1) if totalBudgetLimit > 0 else 0.0,
                    "list": budgetSummaryList,
                },
                "recentTransactions": recentTransactions,
                "upcomingRecurring": upcomingRecurring,
                "allTime": {
                    "income": allTimeIncome,
                    "expenses": allTimeExpenses,
                    "balance": allTimeIncome - allTimeExpenses,
                },
            },
        }
