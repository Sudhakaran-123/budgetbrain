"""
Bootstrap Administrator Script for BudgetBrain.
Usage:
    python scripts/bootstrap_admin.py promote <email>
    python scripts/bootstrap_admin.py create
"""

import sys
import os
import getpass
import datetime

# Add root directory to python path
currentDir = os.path.dirname(os.path.abspath(__file__))
parentDir = os.path.dirname(currentDir)
if parentDir not in sys.path:
    sys.path.insert(0, parentDir)

from root.db import mongo
from root.libs import bcryptPasswordHash, uniqueId

mdb = mongo.db


def promoteUserToAdmin(email: str):
    email = email.strip().lower()
    user = mdb.users.find_one({"email": email})
    if not user:
        print(f"Error: User with email '{email}' not found in database.")
        sys.exit(1)

    mdb.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"role": "admin", "isActive": True, "updatedAt": datetime.datetime.now()}}
    )
    print(f"Success: User '{email}' (ID: {user['_id']}) is now an Administrator.")


def createAdminUser():
    print("=== Create BudgetBrain Administrator ===")
    fullName = input("Enter Full Name: ").strip()
    if not fullName:
        print("Error: Full name is required.")
        sys.exit(1)

    email = input("Enter Email Address: ").strip().lower()
    if not email or "@" not in email:
        print("Error: Valid email address is required.")
        sys.exit(1)

    existing = mdb.users.find_one({"email": email})
    if existing:
        print(f"Account with email '{email}' already exists. Promoting to admin...")
        promoteUserToAdmin(email)
        return

    password = getpass.getpass("Enter Secure Password (min 6 chars): ")
    if len(password) < 6:
        print("Error: Password must be at least 6 characters.")
        sys.exit(1)

    confirmPassword = getpass.getpass("Confirm Password: ")
    if password != confirmPassword:
        print("Error: Passwords do not match.")
        sys.exit(1)

    now = datetime.datetime.now()
    uid = uniqueId(digit=6, isNum=False, ref={"userId": email, "type": "register", "role": "admin"})
    passwordHash = bcryptPasswordHash(password)

    userDoc = {
        "_id": uid,
        "userId": uid,
        "email": email,
        "fullName": fullName,
        "password": passwordHash,
        "currency": "INR",
        "role": "admin",
        "isActive": True,
        "createdAt": now,
        "updatedAt": now,
    }
    mdb.users.insert_one(userDoc)
    print(f"Success: Administrator '{fullName}' ({email}) created successfully with ID: {uid}.")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "promote":
        promoteUserToAdmin(sys.argv[2])
    elif len(sys.argv) > 1 and sys.argv[1] == "create":
        createAdminUser()
    elif len(sys.argv) > 1 and "@" in sys.argv[1]:
        promoteUserToAdmin(sys.argv[1])
    else:
        createAdminUser()
