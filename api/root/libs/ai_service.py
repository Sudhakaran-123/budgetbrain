"""
AI Service for BudgetBrain.
Generates deterministic financial calculations with Python,
and calls Google Gemini API (Free Tier, with user consent) or local Ollama LLM
for natural-language spending explanations and conversational Q&A.
"""

import json
import urllib.request
import urllib.error
from config import GEMINI_API_KEY, GEMINI_MODEL, OLLAMA_BASE_URL, OLLAMA_MODEL
from root.libs.server_logger import logServerError


class AISpendingService:
    @staticmethod
    def format_financial_summary_for_ai(stats):
        """
        Formats deterministic, anonymized financial numbers into a structured prompt.
        Never includes names, emails, user IDs, or personal identifiers.
        """
        lines = [
            f"Period: {stats.get('monthName', 'Current')} {stats.get('year', '')}",
            f"Income: ₹{stats.get('monthlyIncome', 0):,.2f}",
            f"Total Expenses: ₹{stats.get('monthlyExpenses', 0):,.2f}",
            f"Savings: ₹{stats.get('savings', 0):,.2f} ({stats.get('savingsRate', 0)}% of income)",
            f"Top Spending Category: {stats.get('topCategory', 'None')} (₹{stats.get('topCategoryAmount', 0):,.2f})",
            "",
            "Spending by Category:",
        ]
        for cat in stats.get("categoryBreakdown", []):
            mom = cat.get("momChangePct")
            momStr = f" [{mom:+.1f}% vs prev month]" if mom is not None else ""
            lines.append(f"- {cat['category']}: ₹{cat['amount']:,.2f} ({cat['percentage']}%){momStr}")

        if stats.get("prevMonthExpenses") is not None:
            lines.append("")
            momChange = stats.get("momExpenseChangePct")
            changeStr = f" (Change: {momChange:+.1f}%)" if momChange is not None else ""
            lines.append(
                f"Previous Month Total Expenses: ₹{stats.get('prevMonthExpenses', 0):,.2f}{changeStr}"
            )

        if stats.get("budgetAlerts"):
            lines.append("")
            lines.append("Budget Alerts:")
            for alert in stats.get("budgetAlerts"):
                lines.append(f"- {alert}")

        return "\n".join(lines)

    @staticmethod
    def _discover_flash_models() -> list:
        """
        Queries Gemini /v1beta/models to find active Flash & Gemma models supporting generateContent.
        Prioritizes stable flash-lite / flash models first, then preview, then gemma.
        """
        url = f"https://generativelanguage.googleapis.com/v1beta/models?key={GEMINI_API_KEY}"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidates = []
            for m in data.get("models", []):
                methods = m.get("supportedGenerationMethods", [])
                name = m.get("name", "").replace("models/", "")
                nl = name.lower()
                if "generateContent" in methods and ("flash" in nl or "gemma" in nl):
                    candidates.append(name)

            def _rank(name: str):
                n = name.lower()
                is_gemma = "gemma" in n
                is_preview = ("preview" in n) or ("exp" in n)
                is_lite = "lite" in n
                return (1 if is_gemma else 0, 1 if is_preview else 0, 0 if is_lite else 1, n)

            return sorted(candidates, key=_rank)

    @staticmethod
    def _call_gemini(system_prompt: str, user_prompt: str):
        """
        Calls Google Gemini REST API using server-side GEMINI_API_KEY.
        Auto-discovers and rotates through active Flash/Gemma models on 400, 404, 429, or 503.
        Returns (generated_text, model_used).
        """
        if not GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY is not configured")

        models_to_try = [GEMINI_MODEL or "gemini-2.5-flash"]
        if "gemini-flash-latest" not in models_to_try:
            models_to_try.append("gemini-flash-latest")

        last_err = None
        tried = set()
        idx = 0
        discovered = False

        while idx < len(models_to_try):
            model = models_to_try[idx]
            idx += 1
            if model in tried:
                continue
            tried.add(model)

            is_gemma = "gemma" in model.lower()
            if is_gemma:
                payload = {
                    "contents": [
                        {
                            "role": "user",
                            "parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}],
                        }
                    ],
                    "generationConfig": {"temperature": 0.4, "maxOutputTokens": 700},
                }
            else:
                payload = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.4, "maxOutputTokens": 700},
                }

            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    candidates = data.get("candidates", [])
                    if not candidates:
                        raise RuntimeError("Empty response from Gemini API")
                    parts = candidates[0].get("content", {}).get("parts", [])
                    text = "".join(p.get("text", "") for p in parts).strip()
                    if not text:
                        raise RuntimeError("No text generated by Gemini API")
                    return text, model
            except urllib.error.HTTPError as http_err:
                err_body = http_err.read().decode("utf-8", errors="ignore")
                last_err = RuntimeError(f"HTTP {http_err.code} on {model}: {err_body}")
                if http_err.code in (400, 404, 429, 503):
                    if not discovered:
                        discovered = True
                        try:
                            for auto_model in AISpendingService._discover_flash_models():
                                if auto_model not in tried:
                                    models_to_try.append(auto_model)
                        except Exception:
                            pass
                    continue
                raise last_err
        raise last_err

    @staticmethod
    def _call_ollama(system_prompt: str, user_prompt: str, max_tokens: int = 250) -> str:
        """
        Calls local Ollama instance with a strict 12s timeout and token cap
        so responses stay fast and never hang the UI.
        """
        from ollama import Client

        client = Client(host=OLLAMA_BASE_URL, timeout=12)
        response = client.chat(
            model=OLLAMA_MODEL or "llama3",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            options={
                "num_predict": max_tokens,
                "temperature": 0.3,
            },
        )
        return response["message"]["content"]

    @staticmethod
    def generate_spending_insights(stats, allow_gemini: bool = False):
        """
        Generate deterministic financial insights using Python
        and AI-powered spending analysis using Gemini API (with consent) or local Ollama.
        """
        income = stats.get("monthlyIncome", 0)
        expenses = stats.get("monthlyExpenses", 0)
        savings = stats.get("savings", 0)
        savings_rate = stats.get("savingsRate", 0)
        top_cat = stats.get("topCategory", "None")
        top_amount = stats.get("topCategoryAmount", 0)

        # 1. Deterministic insights using Python
        insights = []

        if income > 0 and expenses <= income:
            insights.append(
                f"Great job! You saved ₹{savings:,.2f} ({savings_rate}% of your monthly income)."
            )
        elif expenses > income:
            insights.append(
                f"Attention: Your expenses (₹{expenses:,.2f}) exceeded your monthly income (₹{income:,.2f}) by ₹{abs(savings):,.2f}."
            )

        if top_cat != "None" and top_amount > 0:
            top_pct = round(top_amount / expenses * 100, 1) if expenses > 0 else 0
            insights.append(
                f"Your largest spending category this month was {top_cat}, totaling ₹{top_amount:,.2f} ({top_pct}% of total spending)."
            )

        if stats.get("momExpenseChangePct") is not None and stats.get("prevMonthExpenses", 0) > 0:
            diff_pct = stats["momExpenseChangePct"]
            direction = "increased" if diff_pct > 0 else "decreased"
            insights.append(
                f"Your total spending {direction} by {abs(diff_pct):.1f}% compared with the previous month."
            )

        budget_alerts = stats.get("budgetAlerts", [])
        if budget_alerts:
            insights.extend(budget_alerts)

        # 2. Deterministic recommendations
        recommendations = []
        if savings_rate < 20 and income > 0:
            recommendations.append(
                f"Try the 50/30/20 rule: aim to allocate 50% for needs, 30% for wants, and 20% (₹{income * 0.2:,.2f}) into savings."
            )
        if top_cat != "None":
            recommendations.append(
                f"Consider establishing a strict monthly budget ceiling for {top_cat} to optimize your savings."
            )

        # 3. AI-powered analysis (Gemini with consent -> Ollama fallback -> Deterministic fallback)
        ai_insights = None
        ai_provider = "Deterministic Fallback"
        ollama_status = "Unavailable"
        ai_reason = ""
        financial_summary = AISpendingService.format_financial_summary_for_ai(stats)

        system_prompt = (
            "You are BudgetBrain AI, a friendly personal finance assistant. "
            "Analyze only the anonymized financial data provided. Never invent transactions or figures. "
            "Give exactly 3 key spending insights (using **Insights:**) and 2 practical budgeting tips (using **Practical Tips:**). "
            "Use simple English and Indian rupees (₹) where relevant. "
            "Do not provide investment or stock advice, and do not claim to be a professional financial advisor."
        )
        user_prompt = (
            f"Analyze my financial data:\n"
            f"{financial_summary}\n\n"
            "Explain my spending patterns, month-over-month changes, and provide 3 key insights and 2 practical tips."
        )

        if not allow_gemini:
            ai_reason = "Gemini consent checkbox is unchecked."
        elif not GEMINI_API_KEY:
            ai_reason = "GEMINI_API_KEY is missing on the backend server."
        else:
            try:
                ai_insights, used_model = AISpendingService._call_gemini(system_prompt, user_prompt)
                ai_provider = f"Google Gemini ({used_model})"
                ollama_status = "Connected (Gemini)"
            except Exception as err:
                ai_reason = f"Gemini request failed: {err}"
                logServerError(
                    source="gemini_ai",
                    message=ai_reason,
                    level="error",
                    endpoint="/server/api/ai/analyze",
                    statusCode=502,
                )
                print(f"Gemini API error (falling back to Ollama/Deterministic): {err}")

        if ai_insights is None:
            try:
                ai_insights = AISpendingService._call_ollama(system_prompt, user_prompt)
                ai_provider = f"Local Ollama ({OLLAMA_MODEL})"
                ollama_status = "Connected"
            except Exception as error:
                print(f"Ollama spending insights error: {error}")
                ollama_status = "Offline"
                ai_provider = "Deterministic Fallback"

        return {
            "summary": (
                f"In {stats.get('monthName', 'this month')}, "
                f"you earned ₹{income:,.2f} and spent ₹{expenses:,.2f}."
            ),
            "insights": insights,
            "recommendations": recommendations,
            "aiInsights": ai_insights,
            "aiProvider": ai_provider,
            "aiReason": ai_reason,
            "promptPreview": financial_summary,
            "ollamaStatus": ollama_status,
        }

    @staticmethod
    def answer_financial_question(stats, question: str, allow_gemini: bool = False):
        """
        Answers a user's question about their recorded financial statistics.
        """
        financial_summary = AISpendingService.format_financial_summary_for_ai(stats)
        system_prompt = (
            "You are BudgetBrain AI, a personal finance awareness assistant. "
            "Answer the user's question strictly using the provided aggregated financial summary. "
            "Never invent transactions or numbers. Never give investment or stock advice. "
            "Keep your answer concise, helpful, and under 150 words."
        )
        user_prompt = (
            f"Aggregated Financial Summary:\n{financial_summary}\n\n"
            f"User Question: {question}"
        )

        qa_reason = ""
        if not allow_gemini:
            qa_reason = "Gemini consent checkbox is unchecked."
        elif not GEMINI_API_KEY:
            qa_reason = "GEMINI_API_KEY is missing on the server."
        else:
            try:
                answer, used_model = AISpendingService._call_gemini(system_prompt, user_prompt)
                return {"answer": answer, "provider": f"Google Gemini ({used_model})"}
            except Exception as err:
                qa_reason = f"Gemini error: {err}"
                logServerError(
                    source="gemini_qa",
                    message=qa_reason,
                    level="error",
                    endpoint="/server/api/ai/ask",
                    statusCode=502,
                )
                print(f"Gemini Q&A error: {err}")

        try:
            answer = AISpendingService._call_ollama(system_prompt, user_prompt, max_tokens=160)
            return {"answer": answer, "provider": f"Local Ollama ({OLLAMA_MODEL})"}
        except Exception:
            # Deterministic fallback response
            income = stats.get("monthlyIncome", 0)
            expenses = stats.get("monthlyExpenses", 0)
            savings = stats.get("savings", 0)
            top_cat = stats.get("topCategory", "None")
            top_amt = stats.get("topCategoryAmount", 0)
            reason_note = f" Reason: {qa_reason}" if qa_reason else ""
            fallback = (
                f"Based on your recorded data for {stats.get('monthName', 'this month')}: "
                f"Your total income is ₹{income:,.2f}, total expenses are ₹{expenses:,.2f}, "
                f"and net savings are ₹{savings:,.2f}. "
                f"Your highest spending category is {top_cat} at ₹{top_amt:,.2f}. "
                f"(Note: External/local AI is currently unavailable.{reason_note})"
            )
            return {"answer": fallback, "provider": "Deterministic Fallback"}
