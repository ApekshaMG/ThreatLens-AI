# ThreatLens AI — Enterprise Web Application Threat Intelligence Platform

ThreatLens AI is a production-grade Security Operations Center (SOC) & Web Application Threat Intelligence platform that ingests and inspects HTTP traffic logs, detects 7 OWASP & behavioral threat vectors in real time, computes composite risk scores (0–100), dispatches Email/Slack alerts, generates PDF/CSV/JSON intelligence reports, and streams telemetry over Server-Sent Events (SSE).

## Technology Stack

- **Frontend:** React 18, Vite, TypeScript, TailwindCSS, React Router v6, Recharts, Lucide Icons, Nginx (Docker)
- **Backend:** Node.js, Express.js, TypeScript, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, Winston, Correlation IDs, Nodemailer, PDFKit, Swagger UI / OpenAPI 3.0
- **Database:** MySQL 8.0 (`mysql2/promise` connection pool, parameterized SQL, active connection monitor)

## Core Hardened Capabilities

- **Real-Time SSE Streaming (`/api/traffic/stream`)**: Streams live `dashboard` KPI snapshots, `traffic` events, `detection` events, and `alert` events to the SOC UI without polling.
- **7-Vector Threat Detection Engine**: SQL Injection, XSS, Brute Force, Excessive Requests, Directory Traversal, Command Injection, and Suspicious Query Parameters (SSRF / Prototype Pollution).
- **Email & Slack Alerting**: Automated Nodemailer SMTP emails and Slack Incoming Webhook alerts triggered on High/Critical detections, Brute Force attacks, and Excessive Request spikes.
- **PDF, CSV & JSON Intelligence Reports**: Generate `EXECUTIVE_SUMMARY`, `SECURITY_ASSESSMENT`, `THREAT_INTELLIGENCE`, `INCIDENT_AUDIT`, and `COMPLIANCE_SOC2` reports using real MySQL telemetry and export via PDFKit, CSV, or JSON.
- **Production Observability**: Winston structured logging, `X-Correlation-ID` request tracing, `/api/health`, `/api/health/live`, `/api/health/ready`, MySQL connection monitoring, and interactive Swagger docs at `/api/docs`.

## Quick Start (Docker Compose)

```bash
docker compose up --build
```

- **Frontend (Nginx + SSE Proxy):** `http://localhost:5173`
- **Backend Health:** `http://localhost:5000/api/health`
- **OpenAPI / Swagger UI:** `http://localhost:5000/api/docs`

### Default Seeded SOC Credentials
- **Email:** `admin@threatlens.ai` (Admin) or `analyst@threatlens.ai` (SOC Analyst)
- **Password:** `ThreatLens@2026` (configured via `SEED_DEFAULT_PASSWORD`)

## Local Development Setup

### 1. Database
```bash
cd backend
cp .env.example .env
npm install
npm run seed
```

### 2. Backend & Frontend
```bash
# Terminal 1 (Backend)
cd backend && npm run dev

# Terminal 2 (Frontend)
cd frontend && npm install && npm run dev
```

## Cloud Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for full instructions covering **Vercel (Frontend)**, **Railway (Backend)**, and **Managed MySQL**.
