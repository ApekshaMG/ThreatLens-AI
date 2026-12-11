# ThreatLens AI — Production Deployment Guide

This guide covers deploying **ThreatLens AI** across **MySQL**, **Railway (Backend)**, and **Vercel (Frontend)**.

---

## 1. Database Deployment (Managed MySQL)

You can provision MySQL 8.0 on **Railway MySQL**, **AWS RDS**, **DigitalOcean Managed MySQL**, or **Aiven**.

### Step A — Create & Initialize Schema
Run the schema and baseline seed SQL against your managed MySQL instance:

```bash
mysql -h <MYSQL_HOST> -P <MYSQL_PORT> -u <MYSQL_USER> -p < database/schema.sql
mysql -h <MYSQL_HOST> -P <MYSQL_PORT> -u <MYSQL_USER> -p < database/seed.sql
```

> **Note on Seed Credentials:** `database/seed.sql` inserts `admin@threatlens.ai` and `analyst@threatlens.ai` with a boot-initialization sentinel. When the backend server starts (`npm start`), it automatically upgrades those accounts to a real bcrypt hash using `SEED_DEFAULT_PASSWORD` (defaults to `ThreatLens@2026`). Change `SEED_DEFAULT_PASSWORD` before first boot or rotate passwords immediately after sign-in.

---

## 2. Backend Deployment (Railway)

1. Push this repository to GitHub/GitLab.
2. In **Railway**, click **New Project → Deploy from GitHub Repo** and set the **Root Directory** to `backend`.
3. Railway will automatically detect [backend/railway.json](backend/railway.json), run `npm install && npm run build`, start `npm start`, and monitor `/api/health/ready`.
4. Configure the following **Environment Variables** in Railway:

| Variable | Example / Value | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables JSON Winston logging |
| `PORT` | `5000` | Railway injects `PORT` automatically |
| `DB_HOST` | `containers-us-west-xx.railway.app` | Managed MySQL host |
| `DB_PORT` | `3306` | Managed MySQL port |
| `DB_USER` | `root` | Database user |
| `DB_PASSWORD` | `<secret>` | Database password |
| `DB_NAME` | `threatlens_ai` | Database schema name |
| `DB_SSL` | `true` | Enable for cloud MySQL requiring TLS |
| `JWT_SECRET` | `<64-char-random-hex>` | Strong signing secret |
| `JWT_EXPIRES_IN` | `12h` | Token lifetime |
| `CORS_ORIGIN` | `https://threatlens-ai.vercel.app` | Your Vercel frontend origin |
| `SEED_DEFAULT_PASSWORD` | `<strong-initial-password>` | Password assigned on first seed boot |
| `SMTP_HOST` | `smtp.sendgrid.net` | Optional Nodemailer SMTP host |
| `SMTP_PORT` | `587` | SMTP port (`465` if `SMTP_SECURE=true`) |
| `SMTP_SECURE` | `false` | TLS flag |
| `SMTP_USER` | `apikey` | SMTP username |
| `SMTP_PASS` | `<smtp-secret>` | SMTP password / API key |
| `SMTP_FROM` | `ThreatLens AI SOC <alerts@yourdomain.com>` | Sender address |
| `ALERT_RECIPIENT_EMAIL` | `soc@yourdomain.com` | Default SOC email recipient |

5. Verify the deployment:
   - Health check: `https://<your-railway-domain>/api/health`
   - Readiness check: `https://<your-railway-domain>/api/health/ready`
   - Interactive OpenAPI Docs: `https://<your-railway-domain>/api/docs`

---

## 3. Frontend Deployment (Vercel)

1. In **Vercel**, import the repository and set the **Root Directory** to `frontend`.
2. Vercel detects Vite and reads [frontend/vercel.json](frontend/vercel.json) for SPA client-side routing rewrites.
3. Add the **Environment Variable** in Vercel:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-railway-domain>/api` |

4. Deploy and ensure `CORS_ORIGIN` on Railway matches the final Vercel domain (`https://<your-app>.vercel.app`).

---

## 4. Local / Docker Compose Production Stack

Run the entire stack (MySQL 8.0 + Express Backend + Nginx-served React Frontend with SSE proxy) locally:

```bash
docker compose up --build
```

- Frontend (Nginx): `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`
- Swagger API Docs: `http://localhost:5000/api/docs`
