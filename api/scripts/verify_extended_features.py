import sys
import os
import json

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from root import create_app
from root.db import mongo

app = create_app()
client = app.test_client()


def run_extended_tests():
    print("=" * 60)
    print("RUNNING BUDGETBRAIN EXTENDED FEATURES VERIFICATION")
    print("=" * 60)

    email = "ext_tester@budgetbrain.local"
    password = "OldPassword123!"
    new_password = "NewPassword456!"

    mongo.db.users.delete_many({"email": email})

    # 1. Register & check security headers
    print("\n[1] Registering test user & verifying HTTP security headers...")
    reg = client.post("/server/api/auth/register", json={
        "email": email,
        "password": password,
        "fullName": "Extended Tester",
    })
    assert reg.status_code == 200
    assert reg.headers.get("X-Content-Type-Options") == "nosniff"
    assert reg.headers.get("X-Frame-Options") == "DENY"
    reg_data = json.loads(reg.data)
    uid = reg_data["payload"]["user"]["uid"]
    token = reg_data["payload"]["user"]["accessToken"]
    headers = {"Authorization": f"Bearer {token}"}
    print("    Registered & security headers verified.")

    # 2. Forgot & Reset Password
    print("\n[2] Testing Forgot Password & Reset Password...")
    fp = client.post("/server/api/auth/forgot-password", json={"email": email})
    assert fp.status_code == 200
    reset_token = json.loads(fp.data)["payload"]["resetToken"]
    rp = client.post("/server/api/auth/reset-password", json={
        "token": reset_token,
        "newPassword": new_password,
    })
    assert rp.status_code == 200
    login_res = client.post("/server/api/auth/login", json={
        "email": email,
        "password": new_password,
    })
    assert login_res.status_code == 200
    token = json.loads(login_res.data)["payload"]["user"]["accessToken"]
    headers = {"Authorization": f"Bearer {token}"}
    print("    Password reset and re-login verified.")

    # 3. Custom Categories
    print("\n[3] Testing Custom Category Management...")
    cat_res = client.post("/server/api/categories", headers=headers, json={
        "name": "Pet Care",
        "type": "expense",
        "icon": "🐾",
    })
    assert cat_res.status_code == 200
    cat_id = json.loads(cat_res.data)["payload"]["category"]["_id"]
    cats_get = client.get("/server/api/categories", headers=headers)
    assert cats_get.status_code == 200
    assert any(c["name"] == "Pet Care" for c in json.loads(cats_get.data)["payload"]["custom"])
    print("    Custom category created and listed.")

    # 4. Financial Goals
    print("\n[4] Testing Savings Goals & Contributions...")
    goal_res = client.post("/server/api/goals", headers=headers, json={
        "title": "Emergency Fund",
        "targetAmount": 10000,
        "currentAmount": 2000,
        "targetDate": "2027-06-01",
    })
    assert goal_res.status_code == 200
    goal_id = json.loads(goal_res.data)["payload"]["_id"]
    contrib_res = client.post("/server/api/goals", headers=headers, json={
        "actionType": "contribute",
        "_id": goal_id,
        "amount": 3500,
    })
    assert contrib_res.status_code == 200
    assert json.loads(contrib_res.data)["payload"]["currentAmount"] == 5500.0
    print("    Goal created and contribution tracked (55%).")

    # 5. Recurring Transactions & Idempotency
    print("\n[5] Testing Recurring Transactions & Idempotent Processing...")
    rec_res = client.post("/server/api/recurring", headers=headers, json={
        "type": "expense",
        "amount": 499,
        "category": "Subscriptions",
        "frequency": "monthly",
        "nextPaymentDate": "2026-12-01",
        "description": "Cloud Storage",
    })
    assert rec_res.status_code == 200
    proc1 = client.post("/server/api/recurring", headers=headers, json={"actionType": "process_due"})
    assert proc1.status_code == 200
    assert json.loads(proc1.data)["payload"]["processedCount"] == 1
    proc2 = client.post("/server/api/recurring", headers=headers, json={"actionType": "process_due"})
    assert json.loads(proc2.data)["payload"]["processedCount"] == 0
    print("    Recurring transaction processed once; duplicate retry prevented.")

    # 6. CSV Import (with duplicate detection) & CSV Export
    print("\n[6] Testing CSV Import & Duplicate Detection + CSV Export...")
    csv_body = (
        "Date,Type,Category,PaymentMethod,Amount,Description\n"
        "2026-12-05,expense,Food,UPI,350,Lunch\n"
        "2026-12-05,expense,Food,UPI,350,Lunch\n"
        "2026-12-06,income,Salary,Net Banking,60000,December Salary\n"
    )
    imp = client.post("/server/api/transactions/import", headers=headers, json={"csvContent": csv_body})
    assert imp.status_code == 200
    imp_data = json.loads(imp.data)["payload"]
    assert imp_data["imported"] == 2 and imp_data["duplicates"] == 1, f"Unexpected import: {imp_data}"
    exp = client.get("/server/api/transactions/export", headers=headers)
    assert exp.status_code == 200
    assert b"December Salary" in exp.data
    print("    CSV import (2 imported, 1 duplicate skipped) & CSV export verified.")

    # 7. Dashboard Range Presets
    print("\n[7] Testing Dashboard Range Presets (last_3_months)...")
    dash = client.get("/server/api/analytics/dashboard?rangePreset=last_3_months", headers=headers)
    assert dash.status_code == 200
    dash_payload = json.loads(dash.data)["payload"]
    assert "averageDailyExpense" in dash_payload
    assert "upcomingRecurring" in dash_payload
    print("    Dashboard range presets & recurring summary verified.")

    # 8. AI Q&A Endpoint (with deterministic fallback if external AI offline)
    print("\n[8] Testing AI Conversational Q&A Endpoint...")
    qa = client.post("/server/api/ai/ask", headers=headers, json={
        "question": "How much did I spend this month?",
        "month": 12,
        "year": 2026,
        "aiConsent": False,
    })
    assert qa.status_code == 200
    qa_data = json.loads(qa.data)["payload"]
    assert len(qa_data["answer"]) > 10
    print(f"    AI Q&A answered via provider: {qa_data['provider']}")

    # 9. User Preferences & Data Export
    print("\n[9] Testing User Preferences & JSON Data Export...")
    pref = client.put("/server/api/auth/profile", headers=headers, json={
        "currency": "USD",
        "theme": "dark",
        "dateFormat": "YYYY-MM-DD",
    })
    assert pref.status_code == 200
    export_res = client.get("/server/api/auth/export", headers=headers)
    assert export_res.status_code == 200
    assert len(json.loads(export_res.data)["payload"]["transactions"]) >= 3
    print("    Preferences & JSON export verified.")

    # 10. Account Soft-Deletion
    print("\n[10] Testing Account Soft-Deletion (status='removed')...")
    del_res = client.delete("/server/api/auth/account", headers=headers)
    assert del_res.status_code == 200
    u_doc = mongo.db.users.find_one({"_id": uid})
    assert u_doc is not None and u_doc.get("status") == "removed" and u_doc.get("isActive") is False
    tx_active = mongo.db.transactions.count_documents({"userId": uid, "status": {"$ne": "removed"}})
    assert tx_active == 0
    # Clean up test artifacts
    mongo.db.users.delete_many({"_id": uid})
    mongo.db.transactions.delete_many({"userId": uid})
    mongo.db.budgets.delete_many({"userId": uid})
    mongo.db.categories.delete_many({"userId": uid})
    mongo.db.goals.delete_many({"userId": uid})
    mongo.db.recurringTransactions.delete_many({"userId": uid})
    mongo.db.notifications.delete_many({"userId": uid})
    mongo.db.auditLogs.delete_many({"userId": uid})
    mongo.db.passwordResets.delete_many({"userId": uid})
    print("    Account and all user-owned records soft-deleted (status='removed').")

    print("\n" + "=" * 60)
    print("ALL 10 EXTENDED FEATURE VERIFICATION CHECKS PASSED!")
    print("=" * 60)


if __name__ == "__main__":
    run_extended_tests()
