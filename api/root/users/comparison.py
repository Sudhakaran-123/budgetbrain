import datetime
import calendar
from flask_restful import Resource
from flask import request as flask_request
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs.audit_logger import logAuditActivity
from root.libs.server_logger import logServerError

mdb = mongo.db


def _aggregatePeriod(userId: str, startDate: datetime.datetime, endDate: datetime.datetime):
    txFilter = {
        "$or": [{"userId": userId}, {"user_id": userId}],
        "status": {"$ne": "removed"},
        "date": {"$gte": startDate, "$lte": endDate},
    }
    docs = list(mdb.transactions.find(txFilter))
    income = 0.0
    expenses = 0.0
    categories = {}
    for tx in docs:
        amt = float(tx.get("amount", 0))
        cat = tx.get("category", "Other")
        if tx.get("type") == "income":
            income += amt
        else:
            expenses += amt
            categories[cat] = categories.get(cat, 0.0) + amt
    return income, expenses, categories


def _pctDiff(currentVal: float, prevVal: float):
    if prevVal == 0:
        return None
    return round(((currentVal - prevVal) / prevVal) * 100.0, 2)


class SpendingComparison(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        args = flask_request.args
        mode = args.get("mode", "month_vs_month").strip().lower()
        now = datetime.datetime.now()

        try:
            if mode == "year_vs_year":
                curYear = int(args.get("year", now.year))
                prevYear = curYear - 1
                curStart = datetime.datetime(curYear, 1, 1, 0, 0, 0)
                curEnd = datetime.datetime(curYear, 12, 31, 23, 59, 59)
                prevStart = datetime.datetime(prevYear, 1, 1, 0, 0, 0)
                prevEnd = datetime.datetime(prevYear, 12, 31, 23, 59, 59)
                curLabel = str(curYear)
                prevLabel = str(prevYear)
            elif mode == "custom":
                startA = args.get("startA", "").strip()
                endA = args.get("endA", "").strip()
                startB = args.get("startB", "").strip()
                endB = args.get("endB", "").strip()
                if not (startA and endA and startB and endB):
                    return {"status": 0, "msg": "Custom comparison requires startA, endA, startB, and endB"}, 400
                curStart = datetime.datetime.strptime(startA[:10], "%Y-%m-%d")
                curEnd = datetime.datetime.strptime(endA[:10], "%Y-%m-%d").replace(hour=23, minute=59, second=59)
                prevStart = datetime.datetime.strptime(startB[:10], "%Y-%m-%d")
                prevEnd = datetime.datetime.strptime(endB[:10], "%Y-%m-%d").replace(hour=23, minute=59, second=59)
                curLabel = f"{startA[:10]} to {endA[:10]}"
                prevLabel = f"{startB[:10]} to {endB[:10]}"
            else:
                # Default: month_vs_month
                curYear = int(args.get("year", now.year))
                curMonth = int(args.get("month", now.month))
                curLast = calendar.monthrange(curYear, curMonth)[1]
                curStart = datetime.datetime(curYear, curMonth, 1, 0, 0, 0)
                curEnd = datetime.datetime(curYear, curMonth, curLast, 23, 59, 59)

                prevMonth = 12 if curMonth == 1 else curMonth - 1
                prevYear = curYear - 1 if curMonth == 1 else curYear
                prevLast = calendar.monthrange(prevYear, prevMonth)[1]
                prevStart = datetime.datetime(prevYear, prevMonth, 1, 0, 0, 0)
                prevEnd = datetime.datetime(prevYear, prevMonth, prevLast, 23, 59, 59)
                curLabel = f"{calendar.month_name[curMonth]} {curYear}"
                prevLabel = f"{calendar.month_name[prevMonth]} {prevYear}"

            curInc, curExp, curCats = _aggregatePeriod(userId, curStart, curEnd)
            prevInc, prevExp, prevCats = _aggregatePeriod(userId, prevStart, prevEnd)

            allCats = sorted(set(list(curCats.keys()) + list(prevCats.keys())))
            categoryComparison = []
            for cat in allCats:
                cAmt = round(curCats.get(cat, 0.0), 2)
                pAmt = round(prevCats.get(cat, 0.0), 2)
                categoryComparison.append({
                    "category": cat,
                    "currentAmount": cAmt,
                    "previousAmount": pAmt,
                    "difference": round(cAmt - pAmt, 2),
                    "percentChange": _pctDiff(cAmt, pAmt),
                })
            categoryComparison.sort(key=lambda x: x["currentAmount"], reverse=True)

            # 6-month trend
            monthlyTrends = []
            for offset in range(5, -1, -1):
                m = now.month - offset
                y = now.year
                while m <= 0:
                    m += 12
                    y -= 1
                lastD = calendar.monthrange(y, m)[1]
                mStart = datetime.datetime(y, m, 1, 0, 0, 0)
                mEnd = datetime.datetime(y, m, lastD, 23, 59, 59)
                mInc, mExp, _ = _aggregatePeriod(userId, mStart, mEnd)
                monthlyTrends.append({
                    "label": f"{calendar.month_abbr[m]} {y}",
                    "income": round(mInc, 2),
                    "expenses": round(mExp, 2),
                })

            logAuditActivity(
                userId=userId,
                actorRole="user",
                action="spending_comparison",
                entityType="analytics",
                entityId=mode,
                metadata={"currentPeriod": curLabel, "previousPeriod": prevLabel},
            )

            return {
                "status": 1,
                "msg": "Spending comparison calculated",
                "payload": {
                    "mode": mode,
                    "currentPeriod": {
                        "label": curLabel,
                        "income": round(curInc, 2),
                        "expenses": round(curExp, 2),
                    },
                    "previousPeriod": {
                        "label": prevLabel,
                        "income": round(prevInc, 2),
                        "expenses": round(prevExp, 2),
                    },
                    "comparison": {
                        "incomeDifference": round(curInc - prevInc, 2),
                        "incomePercentChange": _pctDiff(curInc, prevInc),
                        "expenseDifference": round(curExp - prevExp, 2),
                        "expensePercentChange": _pctDiff(curExp, prevExp),
                    },
                    "categoryComparison": categoryComparison,
                    "monthlyTrends": monthlyTrends,
                },
            }
        except ValueError:
            return {"status": 0, "msg": "Invalid date or numeric parameter"}, 400
        except Exception as err:
            logServerError("/server/api/comparison", "GET", err, userId=userId)
            return {"status": 0, "msg": "Failed to calculate spending comparison"}, 500
