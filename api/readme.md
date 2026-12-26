# 💰 BudgetBrain — AI Personal Finance Tracker

**BudgetBrain** is an AI-powered personal finance tracker that helps users manage their income and expenses, understand their spending habits, set monthly budgets, and receive AI-generated spending insights.

> **Note:** BudgetBrain is a budgeting and financial-awareness application. It is **not an investment advisor** and does not provide investment recommendations.

---

## 🚀 What is BudgetBrain?

BudgetBrain helps users answer simple but important questions:

* How much money did I earn this month?
* How much did I spend?
* Where is my money going?
* Which category do I spend the most on?
* Am I staying within my budget?
* How does my spending compare with previous months?
* What spending patterns should I be aware of?

The application combines traditional financial calculations with a local AI model to provide understandable spending insights.

---

# ✨ Main Features

## 1. 🔐 Authentication

Users can:

* Register an account
* Login securely
* Logout
* Access their own financial data
* Refresh expired access tokens
* Access protected API endpoints

Authentication flow:

```text
Register
   ↓
MongoDB
   ↓
Login
   ↓
Access Token + Refresh Token
   ↓
Protected API
   ↓
get_current_user()
   ↓
current_user.id
```

The application uses JWT-based authentication with access and refresh tokens.

---

## 2. 💵 Income Tracking

Users can add income records.

Example:

```text
Amount: ₹40,000
Source: Salary
Date: 01/08/2026
```

Income information is stored in MongoDB and used for dashboard calculations and financial summaries.

---

## 3. 💳 Expense Tracking

Users can record their expenses.

Example:

```text
Amount: ₹500
Category: Food
Description: Lunch
Date: 25/08/2026
```

### Expense Categories

* 🍔 Food
* 🚌 Transport
* 🛍️ Shopping
* 💡 Bills
* 🎮 Entertainment
* 📚 Education
* 🏥 Health
* 📦 Other

---

# 📊 Dashboard

The dashboard provides a quick overview of the user's financial activity.

Example:

```text
┌─────────────────────────────────────────────────┐
│ BudgetBrain                              👤 User│
├─────────────────────────────────────────────────┤
│                                                 │
│ Monthly Income                                  │
│ ₹40,000                                         │
│                                                 │
│ Spent                  Remaining                │
│ ₹24,500                ₹15,500                  │
│                                                 │
├─────────────────────────────────────────────────┤
│ Spending by Category                            │
│                                                 │
│ 🍔 Food           ₹6,000                       │
│ 🚌 Transport      ₹3,000                       │
│ 🛍️ Shopping       ₹5,500                       │
│ 💡 Bills          ₹4,000                       │
│ 🎮 Entertainment  ₹2,000                       │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Dashboard includes

* Total income
* Total expenses
* Remaining balance
* Recent transactions
* Spending by category
* Monthly spending trends
* Budget usage
* AI-generated insights

---

# 📜 Transaction History

Users can view all their financial transactions.

Example:

| Date   | Type    | Category  |  Amount |
| ------ | ------- | --------- | ------: |
| 25 Aug | Expense | Food      |    ₹500 |
| 24 Aug | Expense | Transport |    ₹200 |
| 22 Aug | Income  | Salary    | ₹40,000 |
| 20 Aug | Expense | Shopping  |  ₹1,200 |

### Filters

```text
[ All ] [ Income ] [ Expense ]

Category:
[ All ▼ ]

Date:
[ This Month ▼ ]
```

This feature also demonstrates MongoDB filtering and querying.

---

# 🤖 AI Spending Insights

The main AI feature of BudgetBrain is **spending analysis**.

Users can select:

```text
Analyze My Spending
```

The backend collects the user's relevant financial data and calculates the required statistics before sending a summarized dataset to Ollama.

Example:

```text
Income: ₹40,000

Food: ₹6,500
Transport: ₹3,000
Shopping: ₹7,000
Bills: ₹5,000
Entertainment: ₹2,500
Education: ₹1,500
```

The AI can generate insights such as:

```text
Your monthly spending is ₹25,500.

Your largest spending category is Shopping at ₹7,000.

Food represents approximately 25% of your total expenses.

Compared with the previous month:
- Food increased
- Transport decreased
- Shopping increased

Budgeting focus:
Consider setting a monthly limit for Shopping.
```

---

# 🧠 AI Architecture

BudgetBrain does **not** send raw MongoDB data directly to the AI model.

Instead:

```text
MongoDB
   ↓
Flask Backend
   ↓
Analytics Service
   ↓
Calculate Financial Statistics
   ↓
Summarized Data
   ↓
Ollama
   ↓
AI-generated Insight
   ↓
React Frontend
```

This approach keeps calculations deterministic and allows the AI model to focus on explaining the financial information.

---

# 🧮 Python Handles Financial Calculations

Financial calculations are performed by the Flask backend rather than relying on the AI model.

For example:

```python
savings = total_income - total_expenses
```

And:

```python
food_percentage = (food_expense / total_expenses) * 100
```

The calculated values are then provided to Ollama.

### Responsibility separation

```text
Python / Flask
     ↓
Accurate calculations
     ↓
Financial statistics
     ↓
Ollama
     ↓
Natural-language explanation
```

This prevents the LLM from being responsible for basic financial arithmetic.

---

# 💰 Monthly Budgets

Users can create category-based monthly budgets.

Example:

```text
Food Budget

Limit: ₹6,000
Used:  ₹4,800

████████████████░░░░ 80%
```

If spending reaches a configured threshold:

```text
⚠️ You've used 90% of your Food budget.
```

Budget tracking helps users understand whether their spending is staying within their planned limits.

---

# 📅 Monthly Financial Summary

BudgetBrain can provide a monthly financial summary.

Example:

```text
🤖 Your August Financial Summary

Income
₹40,000

Expenses
₹25,500

Savings
₹14,500

Top Category
Shopping
```

The AI can then generate a natural-language summary based on the calculated statistics.

Example:

```text
Your overall spending remained within your income.

Shopping was your highest discretionary spending category.

For September, consider setting a specific shopping budget
while maintaining your current savings pattern.
```

---

# 🗄️ MongoDB Database

BudgetBrain uses **MongoDB** as its primary database.

The initial version can be built around the following collections.

## Users

```text
users
├── _id
├── name
├── email
├── password_hash
└── created_at
```

Example:

```json
{
  "name": "Sudha",
  "email": "user@example.com",
  "password_hash": "...",
  "created_at": "2026-08-01T10:00:00"
}
```

---

## Transactions

```text
transactions
├── _id
├── user_id
├── type
├── amount
├── category
├── description
├── date
└── created_at
```

Example:

```json
{
  "user_id": "abc123",
  "type": "expense",
  "amount": 500,
  "category": "Food",
  "description": "Lunch",
  "date": "2026-08-25",
  "created_at": "2026-08-25T13:00:00"
}
```

---

# 🔐 Data Isolation

Every transaction belongs to a specific user.

The backend obtains the authenticated user's ID from the JWT:

```text
Access Token
     ↓
get_current_user()
     ↓
current_user.id
     ↓
MongoDB query
     ↓
user_id = current_user.id
```

This ensures that users can access only their own financial records.

---

# 🐍 Flask Backend

BudgetBrain uses **Flask** as the backend framework.

The backend is responsible for:

* REST APIs
* Authentication
* JWT validation
* User management
* Transaction management
* MongoDB operations
* Financial calculations
* Budget calculations
* AI/Ollama integration
* Request validation
* Error handling

---

# 📁 Backend Architecture

A possible Flask backend structure:

```text
backend/
│
├── app.py
│
├── routes/
│   ├── auth.py
│   ├── transactions.py
│   ├── analytics.py
│   ├── budgets.py
│   └── ai.py
│
├── services/
│   ├── ollama_service.py
│   └── analytics_service.py
│
├── database/
│   └── mongodb.py
│
├── models/
│   ├── user.py
│   └── transaction.py
│
├── utils/
│   └── auth.py
│
└── .env
```

> The exact structure can be adjusted as the project grows.

---

# 🌐 API Endpoints

## Authentication

```http
POST /auth/register
POST /auth/login
POST /auth/refresh
GET  /auth/me
POST /auth/logout
```

---

## Transactions

```http
POST   /transactions
GET    /transactions
GET    /transactions/{id}
PUT    /transactions/{id}
DELETE /transactions/{id}
```

---

## Analytics

```http
GET /analytics/monthly
GET /analytics/categories
GET /analytics/summary
```

---

## Budgets

```http
POST   /budgets
GET    /budgets
PUT    /budgets/{id}
DELETE /budgets/{id}
```

---

## AI

```http
POST /ai/analyze
```

The AI endpoint collects calculated financial statistics and sends the relevant summarized information to Ollama.

---

# 🔑 Authentication Flow

BudgetBrain uses access and refresh tokens.

### Step 1 — Register

```text
POST /auth/register
        ↓
Validate user
        ↓
Hash password
        ↓
Store user in MongoDB
```

### Step 2 — Login

```text
POST /auth/login
        ↓
Validate credentials
        ↓
Generate Access Token
        +
Generate Refresh Token
```

### Step 3 — Access Protected API

```text
GET /transactions
        ↓
Authorization: Bearer <access_token>
        ↓
JWT validation
        ↓
get_current_user()
        ↓
current_user.id
        ↓
MongoDB query
```

### Step 4 — Access Token Expires

```text
API Request
    ↓
401 Unauthorized
```

### Step 5 — Refresh

```text
POST /auth/refresh
        ↓
Validate Refresh Token
        ↓
Generate New Access Token
```

### Step 6 — Retry

```text
New Access Token
        ↓
Retry Original Request
```

### Step 7 — Refresh Token Expires

```text
Refresh Token Expired
        ↓
Login Again
```

---

# ⚛️ React Frontend

The frontend is built using React.

Suggested structure:

```text
frontend/
│
├── src/
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Transactions.jsx
│   │   └── AddTransaction.jsx
│   │
│   ├── components/
│   │   ├── Navbar.jsx
│   │   ├── SummaryCard.jsx
│   │   ├── TransactionTable.jsx
│   │   ├── ExpenseChart.jsx
│   │   └── AIInsight.jsx
│   │
│   ├── services/
│   │   └── api.js
│   │
│   └── App.jsx
```

---

# 📈 Charts & Analytics

The dashboard can visualize:

### Expense by Category

```text
Food           ███████████
Shopping       █████████████
Transport      █████
Bills          ███████
Entertainment  ████
```

### Monthly Spending

```text
₹
│             █
│       █     █
│   █   █     █
│   █   █  █  █
└────────────────
   Jan Feb Mar Apr
```

### Income vs Expense

Charts help users understand their financial trends without manually analyzing transaction records.

---

# 🏗️ Overall Architecture

```text
                         USER
                           │
                           ▼
                  ┌────────────────┐
                  │    React JS    │
                  │   Frontend     │
                  └───────┬────────┘
                          │
                       REST API
                          │
                          ▼
                  ┌────────────────┐
                  │     Flask      │
                  │    Backend     │
                  └───────┬────────┘
                          │
              ┌───────────┼───────────┐
              │           │           │
              ▼           ▼           ▼
       ┌────────────┐ ┌─────────┐ ┌──────────┐
       │  MongoDB   │ │Analytics│ │  Ollama  │
       │   Atlas    │ │ Service │ │ AI Model │
       └────────────┘ └─────────┘ └──────────┘
```

---

# 🛠️ Technology Stack

## Frontend

* React
* JavaScript
* React Router
* Axios
* Chart library
* Ant Design / UI component library

## Backend

* Python
* Flask
* Flask REST API
* JWT Authentication
* Pydantic / request validation where applicable

## Database

* MongoDB
* MongoDB Atlas
* PyMongo

## AI

* Ollama
* Local LLM
* Prompt Engineering
* Structured AI Responses

## Development

* Git
* GitHub
* VS Code
* `.env` environment configuration

---

# 🔒 Security

Security is an important part of BudgetBrain.

The application should include:

* Password hashing
* JWT authentication
* Access token expiration
* Refresh token handling
* Protected API routes
* User-level data isolation
* Input validation
* MongoDB query validation
* Environment variables for secrets
* CORS configuration
* Proper error handling
* No sensitive information in API responses

### Example

The backend should never trust a `user_id` supplied by the frontend for authorization.

Instead:

```text
JWT
 ↓
Authenticated User
 ↓
current_user.id
 ↓
MongoDB filter
```

This helps prevent unauthorized access to another user's transactions.

---

# 📅 10-Day Development Plan

## Day 1 — Project Setup

Learn and configure:

* React
* Flask
* MongoDB Atlas
* Git/GitHub
* Environment variables

Build:

```text
React
  ↓
Flask
  ↓
MongoDB
```

---

## Day 2 — Authentication

Build:

* Registration
* Login
* Logout
* JWT authentication
* Access token
* Refresh token
* Protected routes
* `/auth/me`

---

## Day 3 — Transactions

Build:

* Add income
* Add expense
* List transactions
* Edit transaction
* Delete transaction

---

## Day 4 — Dashboard

Build:

* Total income
* Total expenses
* Balance
* Recent transactions
* Current month summary

---

## Day 5 — Charts & Analytics

Build:

* Category spending
* Monthly spending
* Income vs expense
* MongoDB aggregation

Learn:

* MongoDB aggregation pipelines
* Grouping
* Sorting
* Filtering
* Date-based queries

---

## Day 6 — Budget System

Build:

* Create category budget
* Set spending limit
* Track budget usage
* Calculate percentage used
* Budget warnings

---

## Day 7 — Ollama Integration

Connect:

```text
Flask
   ↓
Ollama
   ↓
Local LLM
```

Learn:

* Prompt engineering
* System prompts
* User prompts
* Structured output
* Error handling
* AI response validation

---

## Day 8 — AI Financial Insights

Build:

```text
Analyze My Spending
        ↓
Flask
        ↓
Calculate Statistics
        ↓
Create AI Input
        ↓
Ollama
        ↓
Generate Insight
        ↓
React
```

---

## Day 9 — UI & Security

Improve:

* Responsive UI
* Loading states
* Error handling
* Form validation
* Authentication
* API security
* Empty states
* Better dashboard design

---

## Day 10 — Deployment & Documentation

Prepare:

* Production frontend
* Production Flask backend
* MongoDB Atlas
* GitHub repository
* README
* Screenshots
* Architecture diagram
* Demo video

---

# 📚 What You Will Learn

## Frontend

* React
* Components
* Props
* Hooks
* Forms
* React Router
* API calls
* Charts
* Authentication UI
* State management

## Backend

* Python
* Flask
* REST APIs
* JWT
* Password hashing
* Request validation
* Error handling
* Service architecture

## Database

* MongoDB
* CRUD
* MongoDB queries
* Aggregation
* Indexes
* Data modeling
* Date-based filtering

## AI

* Ollama
* LLMs
* Prompt engineering
* Structured output
* AI + traditional programming
* AI response validation
* Local AI integration

## Deployment

* Git/GitHub
* Environment variables
* Frontend deployment
* Flask deployment
* MongoDB Atlas
* Production configuration

---

# 🔮 Future Improvements

After completing the MVP, possible future features include:

* Recurring transactions
* Multiple financial accounts
* Export transactions to CSV/PDF
* Advanced spending reports
* Custom categories
* Savings goals
* Notification system
* Improved AI reports
* Monthly automated reports
* Financial trend detection
* AI-powered budget suggestions

### Future AI / ML Learning Path

```text
Budget Examples
       ↓
Structured JSONL Dataset
       ↓
LoRA / QLoRA
       ↓
Fine-tuned Model
       ↓
Ollama
       ↓
BudgetBrain
```

---

# ⚠️ Product Scope

BudgetBrain focuses on:

* Expense tracking
* Income tracking
* Budgeting
* Spending analysis
* Financial awareness

It does **not** provide:

* Investment advice
* Stock recommendations
* Cryptocurrency recommendations
* Personalized investment strategies
* Financial product recommendations

The AI is used to explain spending patterns and budgeting information rather than make investment decisions.

---

# 🎯 MVP Goal

The first version intentionally focuses on a small set of useful features:

```text
Authentication
      ↓
Transactions
      ↓
Dashboard
      ↓
Charts
      ↓
Budgets
      ↓
Ollama Insights
      ↓
Deployment
```

The goal is to build a complete, production-style application rather than a large application with many unfinished features.

---

# 👨‍💻 Project

**BudgetBrain — AI Personal Finance Tracker**

Built with:

```text
React
   +
Flask
   +
MongoDB
   +
Ollama
```

A project focused on learning **full-stack development, REST APIs, MongoDB, authentication, analytics, and practical AI integration**.
