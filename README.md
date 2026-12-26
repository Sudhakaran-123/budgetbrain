# 💰 BudgetBrain — AI Personal Finance Tracker

**BudgetBrain** is a full-stack, production-ready personal finance tracking and budgeting platform designed to empower individuals with clear financial awareness, real-time budget threshold controls, savings goal tracking, recurring payment automation, and natural-language spending analysis powered by **Google Gemini (Free Tier, with user consent)** or **local Ollama Llama 3**.

> [!IMPORTANT]
> **Financial Awareness Disclaimer:** BudgetBrain is a personal budgeting, expense tracking, and financial habit awareness tool. It is **not a registered financial planner or investment advisor** and does not offer stock recommendations, investment advice, or guaranteed financial returns.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete step-by-step free-tier deployment guide (Vercel + Render + MongoDB Atlas + Cloudinary + Gemini).

---

## 📑 Table of Contents

- [Architectural Overview](#-architectural-overview)
- [Separation of Concerns: Deterministic Math vs AI](#-separation-of-concerns-deterministic-math-vs-ai)
- [Data Isolation & Security Model](#-data-isolation--security-model)
- [Role-Based Access Control (RBAC)](#-role-based-access-control-rbac)
- [Key Features](#-key-features)
  - [1. Authentication & Session Management](#1-authentication--session-management)
  - [2. Income & Expense Tracking](#2-income--expense-tracking)
  - [3. Category-Based Monthly Budgets & Smart Alerts](#3-category-based-monthly-budgets--smart-alerts)
  - [4. In-App Notification Center](#4-in-app-notification-center)
  - [5. Financial Analytics & Trend Visualizations](#5-financial-analytics--trend-visualizations)
  - [6. AI Spending Insights (Local Ollama Llama 3)](#6-ai-spending-insights-local-ollama-llama-3)
  - [7. Audit Logging System](#7-audit-logging-system)
  - [8. Administrator Management Portal](#8-administrator-management-portal)
- [Technology Stack](#-technology-stack)
- [Repository Structure](#-repository-structure)
- [Prerequisites](#-prerequisites)
- [Local Setup & Installation](#-local-setup--installation)
  - [1. Backend Setup (`api/`)](#1-backend-setup-api)
  - [2. Frontend Setup (`web/`)](#2-frontend-setup-web)
  - [3. Local Ollama AI Setup](#3-local-ollama-ai-setup)
  - [4. Bootstrapping Administrator Accounts](#4-bootstrapping-administrator-accounts)
- [Environment Variables Guide](#-environment-variables-guide)
- [REST API Reference](#-rest-api-reference)
- [Automated Verification & Testing](#-automated-verification--testing)
- [Production Deployment](#-production-deployment)
  - [Frontend Deployment (Vercel)](#frontend-deployment-vercel)
  - [Backend Deployment (Render / VPS / Docker)](#backend-deployment-render--vps--docker)
- [Contributing & License](#-contributing--license)

---

## 🏛️ Architectural Overview

BudgetBrain is architected around a modern decoupled client-server model:

```mermaid
flowchart TD
    User([User Browser]) -->|HTTPS / REST API| Web[React 18 + Vite + Ant Design]
    Web -->|JWT Bearer Authentication| API[Flask RESTful Backend]
    
    subgraph Security & Access Control
        API --> AuthFilter{JWT & RBAC Guard}
        AuthFilter -->|Role: user| UserOps[User Financial Services]
        AuthFilter -->|Role: admin| AdminOps[Admin Management Services]
        UserOps --> Audit[Audit Logger]
        AdminOps --> Audit
        Audit --> MongoAudit[(MongoDB auditLogs)]
    end

    subgraph Data & Computation
        UserOps --> PyCalc[Deterministic Python Analytics Engine]
        PyCalc --> MongoData[(MongoDB Atlas / Local)]
        PyCalc --> PromptEngine[Prompt Pre-processor]
        PromptEngine --> OllamaLocal[Local Ollama Llama 3 Service]
    end
```

---

## 🧮 Separation of Concerns: Deterministic Math vs AI

A foundational design principle of BudgetBrain is that **large language models are never trusted with financial arithmetic**. 

1. **Python Deterministic Engine:**
   - All income totals, expense subtotals, net savings, savings rates, and budget variances are computed deterministically using standard Python arithmetic libraries.
   - Percentage usage and budget threshold alerts (80% warning, 100% exceeded) are evaluated with mathematical precision.
2. **Local Ollama LLM (Llama 3):**
   - Receives pre-calculated numbers in a strictly formatted prompt.
   - Formulates qualitative observations, highlights behavioral patterns, and suggests practical budgeting tips without altering or inventing figures.
   - If Ollama is offline or unreachable, the system gracefully falls back to deterministic rule-based advice.

---

## 🔒 Data Isolation & Security Model

User data privacy is strictly protected:

- **Server-Side Identity Verification:** The backend extracts the authenticated `userId` exclusively from verified JWT identity claims (`get_jwt_identity()`). The backend never trusts client-supplied user identifiers.
- **Strict Query Scoping:** Every database read, write, update, and delete operation is scoped to `{"userId": current_user_id}`.
- **Administrative Privacy:** System administrators have access to platform analytics, user account status controls, and audit logs, but **cannot view personal financial transactions or private balances** of other users.
- **Password Security:** Passwords are never stored in plain text; they are hashed using `bcrypt` with unique salts.
- **JWT Lifecycles:** Short-lived access tokens (1 hour) paired with long-lived refresh tokens (30 days) permit continuous sessions with minimal security exposure.

---

## 🛡️ Role-Based Access Control (RBAC)

BudgetBrain enforces distinct, server-governed roles:

| Capability | Regular User (`role: user`) | Administrator (`role: admin`) |
| :--- | :---: | :---: |
| Access Public Landing & Documentation | ✅ | ✅ |
| Track Personal Income & Expenses | ✅ | ✅ |
| Manage Personal Monthly Budgets | ✅ | ✅ |
| Receive Threshold Notifications | ✅ | ✅ |
| Request Ollama Spending Insights | ✅ | ✅ |
| View System KPI Aggregates | ❌ (403 Forbidden) | ✅ |
| User Account Status Management (Active/Disabled) | ❌ (403 Forbidden) | ✅ |
| Promote / Demote User Roles | ❌ (403 Forbidden) | ✅ |
| Inspect Immutable Platform Audit Trail | ❌ (403 Forbidden) | ✅ |
| Run System Health & Ollama Diagnostics | ❌ (403 Forbidden) | ✅ |

---

## ✨ Key Features

### 1. Authentication & Session Management
- **Registration, Login & Password Reset:** Clean registration with email, full name, and password validation, plus token-based **Forgot Password / Reset Password** flow.
- **Token Refresh & Rate Limiting:** Automatic token refresh on `401 Unauthorized` responses via Axios interceptors, protected by backend rate limiting and HTTP security headers.
- **Account Profile & Preferences:** Configure currency (`INR`, `USD`, `EUR`, `GBP`), date format, **Light/Dark theme**, notification preferences, JSON data export, and permanent account deletion.

### 2. Income, Expense & Category Management
- **Default & Custom Categories:** Pre-configured categories for income and expenses plus user-managed custom categories (`categories` collection).
- **Payment Methods:** Support for **UPI**, **Cash**, **Card**, and **Net Banking**.
- **Search, Filter, Sort & Pagination:** Instant search, type/category filters, sorting by date or amount, and server-side pagination.
- **CSV Import/Export & Receipt Attachments:** Bulk CSV import with automatic duplicate detection, CSV export, and optional **Cloudinary** receipt upload & preview.

### 3. Category-Based Monthly Budgets & Smart Alerts
- Set budget limits per category for any selected month and year without duplicate periods.
- Dynamic color-coded progress bars displaying percent consumed (`(Category Expenses / Category Budget) × 100`).
- Automatic notifications when spending crosses **80%** (Warning) or **100%** (Exceeded).

### 4. Financial Savings Goals & Recurring Transactions
- **Savings Goals:** Create user-defined savings targets with target dates, track contributions, and monitor completion percentages (`goals` collection).
- **Recurring Transactions:** Schedule daily, weekly, monthly, or yearly income/expenses with upcoming reminders and idempotent duplicate-safe execution (`recurringTransactions` collection).

### 5. In-App Notification Center
- Bell icon in top header with real-time unread badge count for budget alerts, goal milestones, and recurring reminders.

### 6. Financial Analytics & Dashboard Filters
- Filter dashboard metrics by **Selected Month**, **Previous Month**, **Last 3 Months**, **Last 6 Months**, or **Custom Date Range**.
- Displays income, expenses, net savings, savings rate, average daily expense, category breakdowns, and 6-month trends.

### 7. AI Spending Insights & Conversational Q&A
- **Google Gemini Free Tier (with explicit consent)** and **Local Ollama (`llama3`)** fallback, plus **Deterministic Python Fallback** if AI services are unavailable.
- Includes month-over-month comparisons, anonymized prompt preview (zero PII sent), and an interactive **Ask BudgetBrain AI** Q&A interface.

### 7. Audit Logging System
- Comprehensive event logging into MongoDB `auditLogs` collection using `camelCase` keys:
  - `userId`, `actorRole`, `action`, `entityType`, `entityId`, `status`, `createdAt`, `metadata`.
- Logs all authentication attempts, transactions CRUD, budget adjustments, AI queries, and administrative updates.

### 8. Administrator Management Portal
- **Admin Dashboard:** High-level system counts (total registered users, active/inactive split, total transactions, AI insights generated, audit events).
- **User Accounts:** Searchable table of registered accounts, role tags, and instantaneous active/inactive toggle switch.
- **Audit Log Inspector:** Filter system events by action, actor role, or status with modal inspection of JSON payloads.
- **System Health:** Live diagnostic ping testing MongoDB connection, collection counts, and local Ollama model availability.

---

## 🛠️ Technology Stack

### Frontend
- **Framework:** React 18 with TypeScript / JSX
- **Build Tool:** Vite
- **UI Framework:** Ant Design (`antd`)
- **Styling:** Tailwind CSS (utility layout classes)
- **Routing:** React Router v6
- **HTTP Client:** Axios with JWT auto-refresh interceptors
- **Date Utilities:** Day.js

### Backend
- **Framework:** Python 3.10+, Flask, Flask-RESTful
- **Authentication:** Flask-JWT-Extended, Bcrypt
- **Schema Validation:** Marshmallow
- **Database Driver:** PyMongo
- **CORS:** Flask-CORS

### Database
- **Engine:** MongoDB (MongoDB Atlas Free Tier or Local MongoDB 6.0+)
- **Collections:** `users`, `transactions`, `budgets`, `ai_insights`, `notifications`, `auditLogs`

### AI Service
- **Engine:** Ollama (Local LLM Server)
- **Model:** Llama 3 (`llama3`)

---

## 📂 Repository Structure

```text
budgetbrain/
├── api/                             # Flask RESTful Backend
│   ├── config.py                    # Environment configuration & JWT settings
│   ├── run.py                       # Application entrypoint
│   ├── requirements.txt             # Python dependencies
│   ├── .env.example                 # Backend environment variable template
│   ├── root/
│   │   ├── __init__.py              # Flask app factory & blueprint registration
│   │   ├── db.py                    # PyMongo lazy connection wrapper
│   │   ├── admin/
│   │   │   └── routes.py            # Admin REST endpoints (stats, users, audit, health)
│   │   ├── users/
│   │   │   ├── __init__.py          # API route bindings
│   │   │   ├── __schema__.py        # Marshmallow request schemas
│   │   │   ├── users.py             # Auth endpoints (register, login, refresh, profile)
│   │   │   ├── transactions.py      # Transactions CRUD & threshold trigger
│   │   │   ├── budgets.py           # Budgets CRUD & spending calculations
│   │   │   ├── analytics.py         # Dashboard analytics & trends
│   │   │   ├── ai.py                # AI spending analysis endpoint
│   │   │   └── notifications.py     # In-app notifications endpoints
│   │   └── libs/
│   │       ├── ai_service.py        # Ollama integration & summary formatting
│   │       ├── audit_logger.py      # Application audit logging service
│   │       ├── auth_helpers.py      # Server-side @adminRequired decorator
│   │       └── notification_service.py # In-app notification dispatcher
│   └── scripts/
│       ├── bootstrap_admin.py       # Admin promotion & bootstrapping script
│       └── verify_full_system.py    # Automated end-to-end test suite
│
├── web/                             # React 18 Frontend
│   ├── package.json                 # Node dependencies
│   ├── vite.config.js               # Vite build configuration
│   ├── vercel.json                  # Vercel deployment & SPA routing rules
│   ├── .env.example                 # Frontend environment variable template
│   └── src/
│       ├── App.jsx                  # Main application routes & auth wrappers
│       ├── context/
│       │   └── AuthContext.tsx      # Global auth state & user session context
│       ├── components/
│       │   ├── ProtectedRoute.tsx   # Authenticated route guard
│       │   ├── AdminRoute.tsx       # Administrator route guard
│       │   └── NotificationDrawer.tsx # In-app notification drawer
│       ├── layout/
│       │   ├── AppLayout.tsx        # Responsive full-width dashboard layout
│       │   └── PublicLayout.tsx     # Landing page public layout
│       ├── pages/
│       │   ├── landing/             # Public marketing landing page
│       │   ├── loginAndRegister/    # Auth pages (Login, Register)
│       │   ├── user/                # User tracker pages (Dashboard, Transactions, etc.)
│       │   └── admin/               # Admin pages (Overview, Users, Audit, Health)
│       └── utils/
│           └── request.ts           # Axios client with interceptors
└── README.md                        # Project documentation
```

---

## 📋 Prerequisites

Ensure you have the following installed on your machine:
- **Python:** 3.10 or higher
- **Node.js:** 18.x or higher (with `npm`)
- **MongoDB:** Local MongoDB community server (port 27017) or MongoDB Atlas URI
- **Ollama:** Installed locally from [ollama.com](https://ollama.com)

---

## 🚀 Local Setup & Installation

### 1. Backend Setup (`api/`)

1. Open a terminal in the `api/` directory:
   ```bash
   cd api
   ```
2. Create and activate a Python virtual environment:
   ```bash
   # On Windows (PowerShell):
   python -m venv venv
   .\venv\Scripts\activate

   # On macOS/Linux:
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` to configure your `MONGO_URI` (default: `mongodb://localhost:27017/bb`) and `SECRET_KEY`.*
5. Run the Flask development server:
   ```bash
   python run.py
   ```
   *The backend will start at `http://127.0.0.1:5000`.*

---

### 2. Frontend Setup (`web/`)

1. Open a new terminal in the `web/` directory:
   ```bash
   cd web
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` to point `VITE_API_BASE_URL` to your backend URL (e.g., `http://127.0.0.1:5000` or empty if using Vite proxy).*
4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *Open `http://localhost:5173` in your browser.*

---

### 3. Local Ollama AI Setup

BudgetBrain uses Ollama locally for privacy-preserving, cost-free AI inference.

1. Ensure Ollama is running:
   ```bash
   ollama serve
   ```
2. Pull the Llama 3 model:
   ```bash
   ollama pull llama3
   ```
3. Verify the model runs:
   ```bash
   ollama run llama3 "Hello, BudgetBrain!"
   ```
   *Once installed, BudgetBrain automatically communicates with Ollama at `http://localhost:11434`.*

---

### 4. Bootstrapping Administrator Accounts

By default, all user registrations are assigned `role: user` to prevent privilege escalation.

To promote an existing user to Administrator:

```bash
# In the api/ directory with venv activated:
python scripts/bootstrap_admin.py promote your-email@example.com
```

To create a brand new Administrator directly:

```bash
python scripts/bootstrap_admin.py create admin@budgetbrain.local AdminSecurePassword123! "Lead Administrator"
```

Once promoted, logging in with that account reveals the **ADMIN PORTAL** section in the navigation menu.

---

## 🔑 Environment Variables Guide

### Backend (`api/.env`)

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `SECRET_KEY` | Flask session and cryptographic secret | `bb-secret-key-change-in-production` |
| `JWT_SECRET_KEY` | Secret key used to sign access/refresh tokens | `bb-jwt-secret-key-change-in-production` |
| `MONGO_URI` | MongoDB connection URI (Atlas or Local) | `mongodb://localhost:27017/bb` |
| `MONGO_DB_NAME` | Target MongoDB database name | `bb` |
| `OLLAMA_BASE_URL` | Local Ollama HTTP API endpoint | `http://localhost:11434` |
| `OLLAMA_MODEL` | Ollama model identifier | `llama3` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://localhost:3000` |

### Frontend (`web/.env`)

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Backend API base URL | `http://127.0.0.1:5000` |

---

## 📡 REST API Reference

All protected endpoints require the HTTP header: `Authorization: Bearer <access_token>`.

### Authentication Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/server/api/auth/register` | Public | Register a new user account |
| `POST` | `/server/api/auth/login` | Public | Authenticate user; returns tokens |
| `POST` | `/server/api/auth/refresh` | Bearer (Refresh) | Issue new access token using refresh token |
| `GET` | `/server/api/auth/me` | Bearer (Access) | Get current user profile and role |
| `PUT` | `/server/api/auth/profile` | Bearer (Access) | Update display name or password |
| `POST` | `/server/api/auth/logout` | Bearer (Access) | Invalidate current user session |

### Transaction Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/server/api/get/transactions/list` | Bearer (Access) | Paginated list with type/category search |
| `POST` | `/server/api/create/transaction` | Bearer (Access) | Record or update income/expense transaction |
| `DELETE` | `/server/api/delete/transaction` | Bearer (Access) | Delete transaction by `_id` |

### Budget Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/server/api/get/budgets/list` | Bearer (Access) | Category budgets for month & year with variances |
| `POST` | `/server/api/save/budget` | Bearer (Access) | Save category budget limit |
| `DELETE` | `/server/api/delete/budget` | Bearer (Access) | Delete category budget |

### Analytics & AI Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/server/api/analytics/dashboard` | Bearer (Access) | Aggregated monthly totals, savings rate & trends |
| `POST` | `/server/api/ai/analyze` | Bearer (Access) | Run deterministic stats + Ollama Llama 3 analysis |
| `GET` | `/server/api/ai/analyze` | Bearer (Access) | Fetch previously saved monthly analysis |

### Notification Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/server/api/notifications` | Bearer (Access) | Retrieve unread/read budget alerts |
| `PUT` | `/server/api/notifications` | Bearer (Access) | Mark single or all notifications as read |
| `DELETE` | `/server/api/notifications` | Bearer (Access) | Clear notification(s) |

### Administrator Endpoints (Protected by `@adminRequired`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/server/api/admin/stats` | Admin Only | System KPIs (user counts, records, audit events) |
| `GET` | `/server/api/admin/users` | Admin Only | Paginated list of registered user accounts |
| `PUT` | `/server/api/admin/users` | Admin Only | Update user active status or role |
| `GET` | `/server/api/admin/audit-logs` | Admin Only | Platform-wide audit activity logs |
| `GET` | `/server/api/admin/system/health`| Admin Only | Database & Ollama service connectivity diagnostics |

---

## 🧪 Automated Verification & Testing

BudgetBrain includes a comprehensive end-to-end verification script testing all 12 core system requirements:

```bash
# In the api/ directory with venv activated:
python -u scripts/verify_full_system.py
```

### Verified Test Suite Capabilities:
1. User registration with automatic `role: "user"` assignment.
2. User authentication with JWT Access and Refresh token generation.
3. Authenticated profile retrieval (`/auth/me`).
4. Access token rotation via Refresh token (`/auth/refresh`).
5. Category budget creation.
6. Income transaction recording.
7. Expense transaction recording triggering the **80% budget threshold alert**.
8. Automatic generation and delivery of in-app notifications.
9. Deterministic mathematical calculations in analytics (Income, Expense, Net Savings, Savings Rate).
10. AI spending analysis with local Ollama Llama 3 inference.
11. Strict RBAC enforcement: standard users are rejected with `403 Forbidden` on admin routes.
12. Administrator portal operations (KPI stats, user account management, audit logs, system diagnostics).

---

## 🚢 Production Deployment

### Frontend Deployment (Vercel)

The frontend is ready for zero-configuration Vercel deployment:

1. Connect your repository to [Vercel](https://vercel.com).
2. Set the **Root Directory** to `web`.
3. Set the **Build Command** to `npm run build` and **Output Directory** to `dist`.
4. Configure the environment variable:
   - `VITE_API_BASE_URL`: The URL of your deployed backend (e.g., `https://budgetbrain-api.onrender.com`).
5. The included `web/vercel.json` ensures client-side routing works seamlessly:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/" }]
   }
   ```

### Backend Deployment (Render / VPS / Docker)

1. Deploy the `api/` directory on any Python-capable host (Render, Railway, AWS EC2, DigitalOcean).
2. Start command using Gunicorn:
   ```bash
   gunicorn run:app --bind 0.0.0.0:$PORT --workers 4
   ```
3. Set production environment variables in your hosting dashboard:
   - `MONGO_URI`: Your MongoDB Atlas connection string.
   - `SECRET_KEY` & `JWT_SECRET_KEY`: High-entropy production secrets.
   - `CORS_ORIGINS`: Your Vercel frontend domain (e.g., `https://budgetbrain.vercel.app`).
4. For AI insights in cloud environments, configure `OLLAMA_BASE_URL` to point to a self-hosted Ollama instance or fallback server.

---

## 🤝 Contributing & License

Contributions, feature requests, and bug reports are welcome! Please feel free to submit an issue or pull request.

Distributed under the MIT License. Built with ❤️ for financial literacy and intelligent budgeting.
