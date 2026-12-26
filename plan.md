BudgetBrain Application Plan
1. Project Overview

BudgetBrain is a personal finance and budget management application.

The application helps users:

Manage income and expenses

Create and track budgets

Monitor spending

Analyze financial activity

Set financial goals

Track recurring payments

View financial reports

2. Application Pages
2.1 Authentication
Login

Route: /login

Features:

Email / username

Password

Login

Remember me

Forgot password

Link to registration

Register

Route: /register

Features:

Name

Email

Password

Confirm password

Create account

Forgot Password

Route: /forgot-password

Features:

Email input

Password reset request

Reset Password

Route: /reset-password

Features:

New password

Confirm password

3. Dashboard
Dashboard

Route: /dashboard

The dashboard is the main page after login.

Information to display

Current balance

Total income

Total expenses

Total savings

Current month budget

Remaining budget

Recent transactions

Spending by category

Income vs expense

Budget usage

Financial goals progress

Upcoming recurring payments

Dashboard Example
--------------------------------------------------
                    BudgetBrain
--------------------------------------------------

Balance             Income              Expenses
₹42,500             ₹60,000             ₹17,500

--------------------------------------------------

Monthly Budget
₹17,500 / ₹30,000

████████████░░░░░░░░ 58%

--------------------------------------------------

Recent Transactions

Food             - ₹500
Salary           + ₹50,000
Transport        - ₹300
Shopping         - ₹1,200

--------------------------------------------------

Spending by Category

Food             30%
Transport        15%
Shopping         25%
Bills            20%
Other            10%

--------------------------------------------------

4. Transactions
Transactions List

Route: /transactions

Features:

View all transactions

Search transactions

Filter by date

Filter by category

Filter by income / expense

Sort transactions

Pagination

Transaction fields
Transaction ID
Amount
Type
Category
Description
Date
Payment Method
Created At

Add Transaction

Route: /transactions/add

Features:

Amount

Income / Expense

Category

Description

Date

Payment method

Example:

Amount: ₹500
Type: Expense
Category: Food
Description: Lunch
Date: 30-09-2026
Payment Method: UPI

Edit Transaction

Route: /transactions/<transaction_id>/edit

Features:

Edit amount

Edit category

Edit description

Edit date

Edit payment method

Delete Transaction

Route:

DELETE /api/transactions/<transaction_id>

5. Budget
Budget Overview

Route: /budget

Features:

Current month's budget

Category budgets

Amount spent

Amount remaining

Budget percentage

Budget warnings

Example:

Monthly Budget: ₹30,000

Food
₹4,000 / ₹5,000
████████████████░░░░ 80%

Transport
₹1,500 / ₹3,000
██████████░░░░░░░░░░ 50%

Shopping
₹4,500 / ₹5,000
██████████████████░░ 90%

Create Budget

Route: /budget/create

Fields:

Budget Name
Budget Amount
Start Date
End Date
Category

Edit Budget

Route: /budget/<budget_id>/edit

Features:

Change budget amount

Change category

Change dates

6. Categories
Categories

Route: /categories

Default categories:

Food
Transport
Rent
Shopping
Entertainment
Healthcare
Education
Bills
Travel
Investment
Other


Features:

Create category

Edit category

Delete category

Set category icon

Set category color

7. Reports
Reports Dashboard

Route: /reports

Reports should help the user understand their financial behavior.

Reports to include
Income Report
Total Income
Monthly Income
Income by source

Expense Report
Total Expenses
Monthly Expenses
Expenses by category

Savings Report
Income
- Expenses
= Savings

Category Report
Food          ₹5,000
Rent          ₹15,000
Transport     ₹3,000
Shopping      ₹4,000
Other         ₹2,000

Monthly Report
January
February
March
April
May
June
July
August
September

Charts

Income vs expense chart

Monthly expense chart

Category spending pie chart

Budget vs actual chart

Savings trend

8. Financial Goals
Goals

Route: /goals

Features:

View goals

Goal progress

Target amount

Current amount

Target date

Example:

Emergency Fund

Target: ₹1,00,000
Saved: ₹65,000

█████████████░░░░░░░ 65%

Create Goal

Route: /goals/create

Fields:

Goal Name
Target Amount
Current Amount
Target Date
Description

Edit Goal

Route: /goals/<goal_id>/edit

Features:

Update target amount

Update current amount

Change target date

Update description

9. Recurring Payments
Recurring Payments

Route: /recurring

Examples:

Rent          ₹15,000 / month
Internet      ₹999 / month
Insurance     ₹2,500 / month
Subscription  ₹649 / month


Features:

Add recurring payment

Edit recurring payment

Delete recurring payment

Payment frequency

Next payment date

Amount

Add Recurring Payment

Route: /recurring/create

Fields:

Name
Amount
Category
Frequency
Start Date
Next Payment Date


Frequency:

Daily
Weekly
Monthly
Yearly

10. Notifications
Notifications

Route: /notifications

Possible notifications:

Budget is 90% used

Food budget exceeded

Rent payment due tomorrow

Monthly report is ready

Financial goal reached 50%

11. Profile
Profile

Route: /profile

Features:

View profile

Edit name

Edit email

Profile picture

Currency

Monthly income

12. Settings
Settings

Route: /settings

Settings:

Account Settings
Password
Currency
Theme
Notifications
Privacy
Data Management

13. Backend API Structure

The Flask backend should use Blueprints.

root/
│
├── __init__.py
├── config.py
├── db.py
│
├── auth/
│   ├── __init__.py
│   └── routes.py
│
├── users/
│   ├── __init__.py
│   └── routes.py
│
├── transactions/
│   ├── __init__.py
│   └── routes.py
│
├── budgets/
│   ├── __init__.py
│   └── routes.py
│
├── categories/
│   ├── __init__.py
│   └── routes.py
│
├── reports/
│   ├── __init__.py
│   └── routes.py
│
├── goals/
│   ├── __init__.py
│   └── routes.py
│
├── recurring/
│   ├── __init__.py
│   └── routes.py
│
└── notifications/
    ├── __init__.py
    └── routes.py

14. API Routes
Authentication
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/forgot-password
POST   /api/auth/reset-password

Users
GET    /api/users/me
PUT    /api/users/me
DELETE /api/users/me

Transactions
GET    /api/transactions
POST   /api/transactions
GET    /api/transactions/<id>
PUT    /api/transactions/<id>
DELETE /api/transactions/<id>

Budgets
GET    /api/budgets
POST   /api/budgets
GET    /api/budgets/<id>
PUT    /api/budgets/<id>
DELETE /api/budgets/<id>

Categories
GET    /api/categories
POST   /api/categories
PUT    /api/categories/<id>
DELETE /api/categories/<id>

Goals
GET    /api/goals
POST   /api/goals
GET    /api/goals/<id>
PUT    /api/goals/<id>
DELETE /api/goals/<id>

Recurring Payments
GET    /api/recurring
POST   /api/recurring
PUT    /api/recurring/<id>
DELETE /api/recurring/<id>

Reports
GET /api/reports/monthly
GET /api/reports/category
GET /api/reports/income
GET /api/reports/expense
GET /api/reports/savings

15. MongoDB Collections

Database:

budgetbrain


Collections:

users
transactions
budgets
categories
goals
recurring_payments
notifications

Users
{
    "_id": "...",
    "name": "John",
    "email": "john@example.com",
    "password_hash": "...",
    "currency": "INR",
    "created_at": "..."
}

Transactions
{
    "_id": "...",
    "user_id": "...",
    "amount": 500,
    "type": "expense",
    "category": "food",
    "description": "Lunch",
    "payment_method": "UPI",
    "date": "2026-09-30"
}

Budgets
{
    "_id": "...",
    "user_id": "...",
    "category": "food",
    "amount": 5000,
    "spent": 3500,
    "month": "2026-09"
}

Goals
{
    "_id": "...",
    "user_id": "...",
    "name": "Emergency Fund",
    "target_amount": 100000,
    "current_amount": 65000,
    "target_date": "2027-06-30"
}

16. Development Order

Build the application in this order:

Phase 1 — Project Setup

Flask application factory

MongoDB connection

Configuration

CORS

Blueprint structure

Environment variables

Phase 2 — Authentication

Register

Login

Logout

Password hashing

JWT/session authentication

Phase 3 — Transactions

Add transaction

Get transactions

Update transaction

Delete transaction

Filtering

Phase 4 — Dashboard

Balance

Income

Expenses

Recent transactions

Category spending

Phase 5 — Budget

Create budget

Update budget

Budget tracking

Budget warnings

Phase 6 — Reports

Monthly reports

Category reports

Income reports

Expense reports

Savings reports

Charts

Phase 7 — Goals

Create goals

Track progress

Update progress

Phase 8 — Recurring Payments

Add recurring payment

Track next payment

Notifications

Phase 9 — Profile & Settings

Profile

Password

Currency

Preferences

17. MVP Version

For the first working version of BudgetBrain, implement only:

Authentication
      ↓
Dashboard
      ↓
Transactions
      ↓
Budget
      ↓
Categories
      ↓
Reports


After these are working correctly, add:

Goals
Recurring Payments
Notifications
Profile
Settings


This keeps the initial project manageable while establishing the core BudgetBrain functionality.