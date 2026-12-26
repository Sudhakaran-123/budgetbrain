# 🚀 BudgetBrain — Beginner-Friendly Deployment Guide

This guide walks you step-by-step through deploying **BudgetBrain** using free-tier cloud services, including Windows PowerShell commands and exact locations where each command should be executed.

---

## 1. Deployment Architecture Overview

BudgetBrain consists of two decoupled applications:
- **Frontend (`web/`)**: React + Vite + Ant Design — deployed on **Vercel Hobby (Free)**.
- **Backend (`api/`)**: Python + Flask RESTful API — deployed on **Render Free Web Service** (or Railway / Fly.io). *Note: Because the backend is a stateful/RESTful Flask app, hosting the React SPA on Vercel and the Flask API on a Python host like Render provides reliable routing and zero WSGI timeout issues.*
- **Database**: **MongoDB Atlas Free Cluster (M0 Sandbox)**.
- **Media Storage**: **Cloudinary Free Plan** (optional receipt image uploads).
- **AI Engine**: **Google Gemini API Free Tier** (for cloud deployments, with explicit user consent) and/or **Local Ollama Llama 3** (for local development).

---

## 2. Prerequisites (Windows PowerShell)

Install the following tools on your Windows machine:
1. **Git**: [git-scm.com](https://git-scm.com/download/win)
2. **Python 3.10+**: [python.org](https://www.python.org/downloads/)
3. **Node.js 18+ (LTS)**: [nodejs.org](https://nodejs.org/)

Verify installations in **Windows PowerShell** (run anywhere):

```powershell
git --version
python --version
node --version
npm --version
```

---

## 3. Local Installation & Dependencies

### Backend (`api/`) — Run in PowerShell inside `d:\notes\ownPro\budgetbrain\api`:

```powershell
cd d:\notes\ownPro\budgetbrain\api
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

### Frontend (`web/`) — Run in PowerShell inside `d:\notes\ownPro\budgetbrain\web`:

```powershell
cd d:\notes\ownPro\budgetbrain\web
npm install
Copy-Item .env.example .env
```

---

## 4. MongoDB Atlas Free Cluster Setup

1. Create a free account at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas).
2. Click **Build a Database** -> Select **M0 FREE** Shared Cluster -> Choose a cloud region close to your users -> Click **Create**.
3. **Database User Creation**:
   - Under **Security -> Database Access**, click **Add New Database User**.
   - Choose **Password** authentication, enter a username (e.g., `budgetbrain_app`) and a strong password (save it securely), and grant **Read and write to any database**.
4. **Network Access Configuration**:
   - Under **Security -> Network Access**, click **Add IP Address**.
   - For cloud hosting (Render/Vercel), click **Allow Access from Anywhere (`0.0.0.0/0`)** (or restrict to your backend host's static IPs if available).
5. **Get Connection String**:
   - Click **Database -> Connect -> Drivers -> Python**.
   - Copy the `mongodb+srv://...` URI and replace `<password>` with your database user's password.
   - Set `MONGODB_URI` and `MONGODB_DB_NAME=budgetbrain` in `api/.env` (and later in Render environment variables).

---

## 5. Cloudinary Free Plan Setup (Optional Receipt Storage)

1. Sign up for a free account at [cloudinary.com](https://cloudinary.com).
2. Open your **Cloudinary Dashboard** and note:
   - **Cloud Name**
   - **API Key**
   - **API Secret**
3. Add these to `api/.env` (and Render production env vars):
   - `CLOUDINARY_CLOUD_NAME=...`
   - `CLOUDINARY_API_KEY=...`
   - `CLOUDINARY_API_SECRET=...`

*If omitted, BudgetBrain automatically validates receipts and stores metadata cleanly without breaking.*

---

## 6. Google AI Studio & Gemini API Setup (Free Tier)

1. Go to [aistudio.google.com](https://aistudio.google.com/) and sign in with your Google account.
2. Click **Get API key -> Create API key**.
3. Copy the API key and set it in `api/.env` (and Render production env vars):
   - `GEMINI_API_KEY=your_gemini_api_key`
   - `GEMINI_MODEL=gemini-2.5-flash`
4. **Important Free-Tier Notice**: Google Gemini's free tier has rate limits (RPM/RPD) and may use submitted prompts to improve Google's products per its terms. BudgetBrain never sends names, emails, or PII, and requires explicit user consent in the UI before calling Gemini.

---

## 7. Pushing the Project to GitHub

1. Create a new repository on [github.com](https://github.com/new) named `budgetbrain` (keep it Private or Public; **never commit `.env` files**).
2. Run in **Windows PowerShell** inside `d:\notes\ownPro\budgetbrain`:

```powershell
cd d:\notes\ownPro\budgetbrain
git init
git add .
git status   # Confirm .env is NOT listed!
git commit -m "Initial production-ready BudgetBrain release"
git branch -M main
git remote add origin https://github.com/<your-username>/budgetbrain.git
git push -u origin main
```

---

## 8. Deploying Backend (`api/`) to Render (Free Tier)

1. Create a free account at [render.com](https://render.com) and connect your GitHub account.
2. Click **New + -> Web Service** and select your `budgetbrain` repository.
3. Configure the service:
   - **Root Directory**: `api`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt && pip install gunicorn`
   - **Start Command**: `gunicorn run:app --bind 0.0.0.0:$PORT --workers 2`
   - **Instance Type**: `Free`
4. Add **Environment Variables** in Render:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `MONGODB_DB_NAME` = `budgetbrain`
   - `AUTH_SECRET` = strong random 64-char hex string
   - `JWT_SECRET_KEY` = another strong random 64-char hex string
   - `GEMINI_API_KEY` = your Google AI Studio key
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional)
   - `CORS_ORIGINS` = `https://your-vercel-app.vercel.app` (update after Vercel deploy)
   - `APP_URL` = `https://your-vercel-app.vercel.app`
5. Click **Create Web Service** and copy your Render URL (e.g., `https://budgetbrain-api.onrender.com`).

---

## 9. Deploying Frontend (`web/`) to Vercel Hobby (Free)

1. Create a free account at [vercel.com](https://vercel.com) and connect your GitHub account.
2. Click **Add New... -> Project** and import your `budgetbrain` repository.
3. Configure the project:
   - **Root Directory**: `web`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://budgetbrain-api.onrender.com` (your Render backend URL, no trailing slash)
5. Click **Deploy**. Once deployed, copy your Vercel domain (e.g., `https://budgetbrain.vercel.app`) and update `CORS_ORIGINS` and `APP_URL` in Render to match it!

---

## 10. Testing Production & Custom Domains

1. Open your Vercel URL in a browser.
2. Register a new account, log in, add a test income & expense, verify dashboard calculations, and test **AI Spending Insights** (with Gemini consent enabled).
3. **Custom Domain (Optional)**:
   - In Vercel: **Project Settings -> Domains -> Add**, then add the DNS `CNAME` / `A` record at your domain registrar.
   - Update `CORS_ORIGINS` and `APP_URL` in Render to include your custom domain.

---

## 11. Troubleshooting Common Deployment Errors

- **CORS Error in Browser Console**: Ensure `CORS_ORIGINS` in Render exactly matches your Vercel URL (`https://...` with no trailing slash).
- **401 / Refresh Loop**: Verify `JWT_SECRET_KEY` is set in Render and did not change between restarts.
- **Render Free Tier Cold Start**: Render free services spin down after 15 minutes of inactivity; the first request after sleep may take ~30–50 seconds.
- **MongoDB `ServerSelectionTimeoutError`**: Check MongoDB Atlas **Network Access** (`0.0.0.0/0`) and verify special characters in your DB password are URL-encoded.
- **404 on Page Refresh in Vercel**: Verify `web/vercel.json` is present with `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`.

---

## 12. Updating, Monitoring & Backups

- **Updating & Redeploying**: Push new commits to `main` (`git push origin main`). Both Vercel and Render automatically rebuild and redeploy.
- **Monitoring Free-Tier Limits**:
  - **MongoDB Atlas M0**: 512 MB storage limit.
  - **Vercel Hobby**: 100 GB bandwidth/month.
  - **Render Free**: 750 free instance hours/month, sleeps after 15 min idle.
  - **Gemini Free Tier**: Subject to Google AI Studio RPM/RPD quotas.
  - **Cloudinary Free**: 25 credits/month.
- **Backup Recommendations**: Users can download a full JSON backup anytime via **Profile -> Export JSON** or CSV export on the **Transactions** page.

---

## 13. Production Security Checklist

- [ ] `.env` files are excluded from Git (`.gitignore` verified).
- [ ] `AUTH_SECRET` and `JWT_SECRET_KEY` are unique, high-entropy production secrets.
- [ ] `FLASK_DEBUG=False` in production.
- [ ] `CORS_ORIGINS` is restricted to your exact Vercel frontend origin (not `*`).
- [ ] MongoDB Atlas user has least-privilege access to the `budgetbrain` database only.
- [ ] Gemini API key and Cloudinary secrets exist **only** in backend environment variables (never in `VITE_*`).
- [ ] First admin user is promoted securely via `api/scripts/bootstrap_admin.py` (never hardcoded).
