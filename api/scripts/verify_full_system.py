import sys
import os
import json

# Add parent directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from root import create_app
from root.db import mongo

app = create_app()
client = app.test_client()

def run_tests():
    print("=" * 60)
    print("RUNNING BUDGETBRAIN FULL SYSTEM E2E VERIFICATION")
    print("=" * 60)

    # 1. Register a test user
    test_email = "e2e_tester@budgetbrain.local"
    test_pass = "TestPass123!"

    # Clean up any existing test user
    mongo.db.users.delete_many({"email": test_email})

    print("\n[1] Testing User Registration...")
    reg_res = client.post("/server/api/auth/register", json={
        "email": test_email,
        "password": test_pass,
        "fullName": "E2E Tester",
        "currency": "INR",
    })
    print(f"    Status: {reg_res.status_code}")
    reg_data = json.loads(reg_res.data)
    assert reg_res.status_code in [200, 201], f"Registration failed: {reg_data}"
    assert reg_data.get("status") == 1
    test_user_id = reg_data["payload"]["user"]["uid"]
    print(f"    User registered successfully. ID: {test_user_id}")

    # 2. Login as the newly registered user
    print("\n[2] Testing User Login...")
    login_res = client.post("/server/api/auth/login", json={
        "email": test_email,
        "password": test_pass,
    })
    print(f"    Status: {login_res.status_code}")
    login_data = json.loads(login_res.data)
    assert login_res.status_code == 200
    assert login_data.get("status") == 1
    access_token = login_data["payload"]["user"]["accessToken"]
    refresh_token = login_data["payload"]["user"]["refreshToken"]
    print("    Login successful. Access and Refresh JWT tokens acquired.")

    headers = {"Authorization": f"Bearer {access_token}"}

    # 3. Test Profile (/auth/me)
    print("\n[3] Testing Authenticated Profile (/auth/me)...")
    me_res = client.get("/server/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    me_data = json.loads(me_res.data)
    assert me_data["payload"]["user"]["email"] == test_email
    assert me_data["payload"]["user"]["role"] == "user"
    print("    Profile retrieved and role verified as 'user'.")

    # 4. Test Token Refresh
    print("\n[4] Testing Token Refresh...")
    refresh_res = client.post("/server/api/auth/refresh", headers={
        "Authorization": f"Bearer {refresh_token}"
    })
    assert refresh_res.status_code == 200
    refresh_data = json.loads(refresh_res.data)
    assert "accessToken" in refresh_data["payload"]
    new_access_token = refresh_data["payload"]["accessToken"]
    headers = {"Authorization": f"Bearer {new_access_token}"}
    print("    Access token successfully refreshed.")

    # 5. Create Monthly Budget (Rs 5000 for Food in month 10, year 2026)
    print("\n[5] Testing Category Budget Creation...")
    bgt_res = client.post("/server/api/save/budget", headers=headers, json={
        "category": "Food",
        "budgetAmount": 5000,
        "month": 10,
        "year": 2026,
    })
    assert bgt_res.status_code == 200
    bgt_data = json.loads(bgt_res.data)
    assert bgt_data.get("status") == 1
    print("    Budget created: Food -> 5000 for 10/2026.")

    # 6. Add Income Transaction
    print("\n[6] Testing Income Transaction Creation...")
    inc_res = client.post("/server/api/create/transaction", headers=headers, json={
        "type": "income",
        "amount": 50000,
        "category": "Salary",
        "paymentMethod": "Net Banking",
        "description": "Monthly October Salary",
        "date": "2026-10-01 10:00:00",
    })
    assert inc_res.status_code == 200
    inc_data = json.loads(inc_res.data)
    assert inc_data.get("status") == 1
    print("    Income transaction recorded: Salary -> 50000.")

    # 7. Add Expense Transaction triggering 80% budget threshold alert (Rs 4200 on Food)
    print("\n[7] Testing Expense Transaction & Budget Threshold Alert (4200 / 5000 = 84%)...")
    exp_res = client.post("/server/api/create/transaction", headers=headers, json={
        "type": "expense",
        "amount": 4200,
        "category": "Food",
        "paymentMethod": "UPI",
        "description": "Dinner at Restaurant",
        "date": "2026-10-15 20:30:00",
    })
    assert exp_res.status_code == 200
    exp_data = json.loads(exp_res.data)
    assert exp_data.get("status") == 1
    print("    Expense transaction recorded: Food -> 4200.")

    # 8. Verify In-App Notification was generated for budget warning
    print("\n[8] Testing In-App Notifications...")
    notif_res = client.get("/server/api/notifications", headers=headers)
    assert notif_res.status_code == 200
    notif_data = json.loads(notif_res.data)
    notifs = notif_data.get("payload", {}).get("list", [])
    print(f"    Notifications received: {len(notifs)}")
    assert len(notifs) >= 1, "Budget threshold notification should have been created!"
    first_notif = notifs[0]
    safe_title = first_notif.get('title', '').encode('ascii', 'ignore').decode()
    safe_msg = first_notif.get('message', '').encode('ascii', 'ignore').decode()
    print(f"    Notification Title: {safe_title}")
    print(f"    Notification Message: {safe_msg}")
    assert "Food" in first_notif.get("title", "") or "Food" in first_notif.get("message", "")

    # Mark notification as read
    mark_res = client.put("/server/api/notifications", headers=headers, json={
        "notificationId": first_notif["_id"]
    })
    assert mark_res.status_code == 200
    print("    Notification successfully marked as read.")

    # 9. Verify Dashboard Analytics
    print("\n[9] Testing Dashboard Analytics Calculation...")
    dash_res = client.get("/server/api/analytics/dashboard?month=10&year=2026", headers=headers)
    assert dash_res.status_code == 200
    dash_data = json.loads(dash_res.data)["payload"]
    assert dash_data["monthlyIncome"] == 50000
    assert dash_data["monthlyExpenses"] == 4200
    assert dash_data["savings"] == 45800
    print(f"    Deterministic Calculations Verified: Income=50000, Expense=4200, Savings=45800 (Savings Rate: {dash_data['savingsRate']}%)")

    # 10. Test AI Analysis POST endpoint
    print("\n[10] Testing AI Spending Insights Engine...")
    ai_res = client.post("/server/api/ai/analyze", headers=headers, json={
        "month": 10,
        "year": 2026,
    })
    assert ai_res.status_code == 200
    ai_data = json.loads(ai_res.data)
    assert ai_data.get("status") == 1
    payload = ai_data["payload"]
    assert "stats" in payload
    assert "insights" in payload
    assert "ollamaStatus" in payload
    print(f"    Ollama Service Status: {payload.get('ollamaStatus')}")
    safe_summary = str(payload.get('summary', '')).replace('\u20b9', 'Rs. ').encode('ascii', 'ignore').decode()
    print(f"    Deterministic Summary: {safe_summary}")
    print("    AI Insights retrieved successfully.")

    # 11. Test RBAC: Regular user attempts to call Admin endpoints
    print("\n[11] Testing Strict Role-Based Authorization (Regular user calling /admin/stats)...")
    forbidden_res = client.get("/server/api/admin/stats", headers=headers)
    print(f"    Status: {forbidden_res.status_code}")
    assert forbidden_res.status_code == 403, f"Expected 403 Forbidden, got {forbidden_res.status_code}"
    print("    Access strictly denied (403 Forbidden) as expected.")

    # 12. Login as Admin and test administrative endpoints
    print("\n[12] Testing Admin Access...")
    admin_user = mongo.db.users.find_one({"role": "admin", "status": {"$ne": "removed"}})
    assert admin_user is not None and admin_user.get("role") == "admin"

    # Generate admin token
    from flask_jwt_extended import create_access_token
    with app.app_context():
        admin_token = create_access_token(identity=admin_user["_id"])
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Admin Stats
    admin_stats_res = client.get("/server/api/admin/stats", headers=admin_headers)
    assert admin_stats_res.status_code == 200
    admin_stats = json.loads(admin_stats_res.data)["payload"]
    print(f"    Admin Stats: Total Users={admin_stats['users']['total']}, Active={admin_stats['users']['active']}, Admins={admin_stats['users']['admins']}")

    # Admin Users List
    admin_users_res = client.get("/server/api/admin/users?page=1&pageSize=10", headers=admin_headers)
    assert admin_users_res.status_code == 200
    users_payload = json.loads(admin_users_res.data)["payload"]
    print(f"    Admin Users List: Total Accounts={users_payload['total']}, PageSize={users_payload['pageSize']}")

    # Admin Audit Logs
    admin_logs_res = client.get("/server/api/admin/audit-logs?page=1&pageSize=10", headers=admin_headers)
    assert admin_logs_res.status_code == 200
    logs_payload = json.loads(admin_logs_res.data)["payload"]
    print(f"    Admin Audit Logs: Total Logged Events={logs_payload['total']}")

    # Admin System Health
    admin_health_res = client.get("/server/api/admin/system/health", headers=admin_headers)
    assert admin_health_res.status_code == 200
    health_payload = json.loads(admin_health_res.data)["payload"]
    print(f"    System Health: Database={health_payload['database']['status']}, AI Service={health_payload['aiService']['status']}")

    # Clean up test user
    mongo.db.users.delete_many({"_id": test_user_id})
    mongo.db.transactions.delete_many({"userId": test_user_id})
    mongo.db.budgets.delete_many({"userId": test_user_id})
    mongo.db.notifications.delete_many({"userId": test_user_id})
    mongo.db.auditLogs.delete_many({"userId": test_user_id})
    if "ai_insights" in mongo.db.list_collection_names():
        mongo.db.ai_insights.delete_many({"userId": test_user_id})
    print("\n    Test user and artifacts cleanly purged.")

    print("\n" + "=" * 60)
    print("ALL 12 END-TO-END VERIFICATION CHECKS PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
