import sys
import os
import json

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from root import create_app
from root.db import mongo
from root.libs.redis_session import getRedisClient, getSessionTTL
from flask_jwt_extended import create_access_token, decode_token

app = create_app()
client = app.test_client()


def run_redis_rbac_tests():
    print("=" * 60)
    print("RUNNING REDIS 24H SESSION & ADMIN PRIVACY VERIFICATION")
    print("=" * 60)

    email1 = "redis_user1@budgetbrain.local"
    email2 = "redis_user2@budgetbrain.local"
    password = "SecurePassword123!"

    mongo.db.users.delete_many({"email": {"$in": [email1, email2]}})

    # 1. Register user 1 & verify HttpOnly cookie + Redis 86400s TTL
    print("\n[1] Registering User 1 & checking Redis 24h session + HttpOnly cookie...")
    r1 = client.post("/server/api/auth/register", json={
        "email": email1,
        "password": password,
        "fullName": "Redis User One",
    })
    assert r1.status_code == 200
    cookie_header = r1.headers.get("Set-Cookie", "")
    assert "bb_session=" in cookie_header, f"Missing bb_session cookie: {cookie_header}"
    assert "HttpOnly" in cookie_header, f"Cookie not HttpOnly: {cookie_header}"
    assert "SameSite=Lax" in cookie_header, f"Cookie missing SameSite=Lax: {cookie_header}"

    d1 = json.loads(r1.data)
    uid1 = d1["payload"]["user"]["uid"]
    tok1 = d1["payload"]["user"]["accessToken"]
    with app.app_context():
        sid1 = decode_token(tok1).get("sid")
    assert sid1 is not None
    ttl = getSessionTTL(sid1)
    assert 86300 <= ttl <= 86400, f"Expected ~86400s TTL, got {ttl}"
    print(f"    Redis session created with TTL={ttl}s (24h) and HttpOnly SameSite=Lax cookie.")

    # 2. Login again -> verifies session ID regeneration (old sid destroyed, new sid created)
    print("\n[2] Re-logging in & verifying session ID regeneration...")
    r_login = client.post("/server/api/auth/login", json={"email": email1, "password": password})
    assert r_login.status_code == 200
    tok1_new = json.loads(r_login.data)["payload"]["user"]["accessToken"]
    with app.app_context():
        sid1_new = decode_token(tok1_new).get("sid")
    assert sid1_new != sid1, "Session ID should regenerate on login"
    print("    Session ID regenerated on login.")

    # 3. User 1 adds Salary & Expense
    h1 = {"Authorization": f"Bearer {tok1_new}"}
    client.post("/server/api/create/transaction", headers=h1, json={
        "type": "income", "amount": 50000, "category": "Salary",
        "description": "Monthly Salary", "date": "2026-12-01 10:00:00",
    })
    client.post("/server/api/create/transaction", headers=h1, json={
        "type": "expense", "amount": 30000, "category": "Food",
        "description": "Groceries & Dining", "date": "2026-12-10 12:00:00",
    })

    # 4. Register User 2 -> verify IDOR protection & Admin access denial
    print("\n[3] Registering User 2 & testing IDOR + RBAC restrictions...")
    r2 = client.post("/server/api/auth/register", json={
        "email": email2, "password": password, "fullName": "Redis User Two",
    })
    d2 = json.loads(r2.data)
    uid2 = d2["payload"]["user"]["uid"]
    tok2 = d2["payload"]["user"]["accessToken"]
    h2 = {"Authorization": f"Bearer {tok2}"}

    # User 2 cannot call admin endpoint
    forb = client.get(f"/server/api/admin/user/details?userId={uid1}", headers=h2)
    assert forb.status_code == 403, f"Expected 403, got {forb.status_code}"

    # User 2's transaction list must NOT contain User 1's transactions
    u2_txs = json.loads(client.get("/server/api/get/transactions/list", headers=h2).data)["payload"]["list"]
    assert len(u2_txs) == 0, "User 2 should not see User 1's transactions!"
    print("    IDOR and Admin RBAC verified (403 Forbidden & strict user isolation).")

    # 5. Admin views User 1 details -> verify per-user financial isolation
    print("\n[4] Testing Admin User Details per-user financial isolation...")
    adm = mongo.db.users.find_one({"role": "admin"})
    assert adm is not None
    with app.app_context():
        adm_tok = create_access_token(identity=adm["_id"])
    h_adm = {"Authorization": f"Bearer {adm_tok}"}

    det_res = client.get(f"/server/api/admin/user/details?userId={uid1}&month=12&year=2026", headers=h_adm)
    assert det_res.status_code == 200
    det = json.loads(det_res.data)["payload"]
    assert det["financialSummary"]["monthlySalary"] == 50000.0
    assert det["financialSummary"]["totalExpenses"] == 30000.0
    assert det["financialSummary"]["remainingBalance"] == 20000.0
    assert det["financialSummary"]["expensePercentage"] == 60.0
    assert "password" not in det["user"]
    assert len(det["salaryRecords"]) == 1
    assert len(det["expenseHistory"]) == 1
    print("    Admin User Details verified: Salary=50000, Expenses=30000, Remaining=20000 (60%).")

    # 6. Logout destroys Redis session & subsequent API call returns 401
    print("\n[5] Testing Logout session destruction & 401 rejection...")
    out_res = client.post("/server/api/auth/logout", headers=h1)
    assert out_res.status_code == 200
    after_out = client.get("/server/api/auth/me", headers=h1)
    assert after_out.status_code == 401, f"Expected 401 after logout, got {after_out.status_code}"
    print("    Logged-out session rejected with 401.")

    # 7. Simulate 24-hour Redis TTL expiration -> token immediately rejected with 401
    print("\n[6] Testing simulated 24-hour Redis expiration...")
    with app.app_context():
        sid2 = decode_token(tok2).get("sid")
    getRedisClient().delete(f"bb:session:{sid2}")
    expired_res = client.get("/server/api/auth/me", headers=h2)
    assert expired_res.status_code == 401, f"Expected 401 on expired Redis session, got {expired_res.status_code}"
    print("    Expired Redis session rejected with 401 (forces login next day).")

    # Cleanup
    mongo.db.users.delete_many({"_id": {"$in": [uid1, uid2]}})
    mongo.db.transactions.delete_many({"userId": {"$in": [uid1, uid2]}})
    mongo.db.notifications.delete_many({"userId": {"$in": [uid1, uid2]}})
    mongo.db.auditLogs.delete_many({"userId": {"$in": [uid1, uid2]}})

    print("\n" + "=" * 60)
    print("ALL 6 REDIS 24H SESSION & ADMIN PRIVACY CHECKS PASSED!")
    print("=" * 60)


if __name__ == "__main__":
    run_redis_rbac_tests()
