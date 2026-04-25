# Enterprise Integration Hub
### Automated Customer Onboarding — Setup & Integration Guide

> **Who this guide is for:** This document is written for technical administrators, Solutions Engineers, and IT leads responsible for deploying and configuring the Integration Hub within their organization. You do not need to understand the source code to follow this guide.

---

## What This Platform Does

When a new customer is entered into the system, the Integration Hub automatically:

| Step | System | What Happens |
|------|--------|-------------|
| 1 | **HubSpot CRM** | Creates a contact record with company details and lifecycle stage set to `Lead` |
| 2 | **Email (SendGrid)** | Sends a branded welcome email to the customer's inbox |
| 3 | **Slack** | Posts a real-time alert to your `#customer-onboarding` channel |
| 4 | **Dashboard** | Logs every API call's status, timing, and outcome for audit and review |

All three integrations run simultaneously (in parallel) — the entire onboarding workflow completes in under 2 seconds under normal conditions.

---

## Prerequisites

Before you begin, you will need:

- [ ] A **HubSpot account** (free Developer account works) with API access enabled
- [ ] A **SendGrid account** (free tier: 100 emails/day) with a verified sender email
- [ ] A **Slack workspace** where you have permission to install apps
- [ ] A **PostgreSQL database** (Railway, Render, or Supabase free tiers work)
- [ ] Node.js 18+ and Python 3.12+ installed locally (for local development only)

---

## Step 1 — Obtain Your API Credentials

### HubSpot CRM

1. Log into [HubSpot](https://app.hubspot.com) and go to **Settings → Integrations → Private Apps**
2. Click **Create a private app**
3. Give it a name (e.g., `Integration Hub`)
4. Under **Scopes**, enable:
   - `crm.objects.contacts.read`
   - `crm.objects.contacts.write`
5. Click **Create app** → copy the **Access Token**

> ⚠️ HubSpot Access Tokens do not expire, but treat them like passwords. Never share or commit them to version control.

---

### SendGrid Email

1. Log into [SendGrid](https://app.sendgrid.com) and go to **Settings → API Keys**
2. Click **Create API Key** → choose **Restricted Access**
3. Under **Mail Send**, select **Full Access**
4. Click **Create & View** → copy the key (shown only once)
5. Go to **Settings → Sender Authentication** and verify the `FROM_EMAIL` address you plan to use

> ⚠️ SendGrid will reject emails sent from unverified sender addresses with a `403 Forbidden` error.

---

### Slack Incoming Webhook

1. Go to [api.slack.com/apps](https://api.slack.com/apps) and click **Create New App → From scratch**
2. Name the app (e.g., `Integration Hub`) and select your workspace
3. In the left sidebar, go to **Features → Incoming Webhooks** → toggle **Activate Incoming Webhooks** to ON
4. Click **Add New Webhook to Workspace**, select the `#customer-onboarding` channel (create it first if needed)
5. Click **Allow** → copy the **Webhook URL** (starts with `https://hooks.slack.com/services/...`)

---

## Step 2 — Configure Environment Variables

In the project root, copy the example env file:

```bash
cp .env.example .env
```

Open `.env` and fill in your credentials:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/integration_hub

HUBSPOT_ACCESS_TOKEN=pat-na1-xxxxxxxxxxxx
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxx
SENDGRID_FROM_EMAIL=onboarding@yourcompany.com
SENDGRID_FROM_NAME=Your Company Name

SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXX
SLACK_CHANNEL=#customer-onboarding
```

> 🔒 The `.env` file is listed in `.gitignore` and will never be committed to your repository.

---

## Step 3 — Run the Platform

### Option A — Docker (Recommended)

The fastest way to get everything running locally, including a PostgreSQL database:

```bash
# Start all services (database + backend)
docker compose up -d

# Verify the backend is healthy
curl http://localhost:8000/health
```

### Option B — Manual Setup

**Database:** Create a PostgreSQL database named `integration_hub` (or point `DATABASE_URL` at an existing one — the app creates tables automatically on first start).

**Backend:**
```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env.local
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Step 4 — Verify Your Integration

Once the platform is running, test each integration individually using the Postman collection in `docs/postman-collection.json`.

**Quick smoke test via curl:**

```bash
curl -X POST http://localhost:8000/api/onboard \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Customer",
    "email": "test@yourcompany.com",
    "company": "Test Corp"
  }'
```

**Expected response:**
```json
{
  "overall_status": "complete",
  "integrations": [
    { "service": "HubSpot CRM",        "status": "success", "duration_ms": 310 },
    { "service": "SendGrid Email",      "status": "success", "duration_ms": 245 },
    { "service": "Slack Notification",  "status": "success", "duration_ms": 188 }
  ]
}
```

---

## Understanding Integration Statuses

| Status | Meaning | Action Required |
|--------|---------|----------------|
| `success` | API call completed and accepted by the external service | None |
| `failed` | All 3 retry attempts exhausted | Check the `message` field for the specific error and remediation steps |
| `partial` | Some integrations succeeded, some failed | Review the dashboard for which service failed |

### Common Errors & Resolutions

**`HubSpot API rate limit exceeded. Retry allowed after 30s.`**
HubSpot free accounts allow 100 API calls per 10 seconds. If you are onboarding more than 10 customers per second, contact HubSpot to upgrade your API limits.

**`SendGrid authentication failed — check that SENDGRID_API_KEY is valid and has 'Mail Send' permissions enabled.`**
Your `SENDGRID_API_KEY` is either invalid or the API key scope doesn't include Mail Send. Regenerate the key in SendGrid with Full Access on Mail Send.

**`Slack webhook URL not found (404). Verify SLACK_WEBHOOK_URL is correct and the Slack App is still installed in your workspace.`**
The Slack app may have been uninstalled from the workspace, or the webhook URL was regenerated. Go back to your Slack App settings and re-copy the webhook URL.

**`HubSpot contact already exists in HubSpot CRM for {email}`**
This is not an error — HubSpot contacts are unique by email. The existing contact will not be duplicated. The onboarding flow will continue with the remaining integrations.

---

## Deployment

### Backend — Railway (Recommended)

1. Push the project to a GitHub repository
2. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub**
3. Select your repository → select the `backend` directory as root
4. Add a **PostgreSQL** plugin from the Railway dashboard
5. Copy the `DATABASE_URL` from the PostgreSQL plugin into your Railway environment variables
6. Add all other environment variables (HubSpot, SendGrid, Slack) under the **Variables** tab
7. Railway auto-deploys on every push to `main`

### Frontend — Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repository
2. Set the **Root Directory** to `frontend`
3. Add the environment variable: `VITE_API_URL=https://your-railway-backend-url.railway.app`
4. Click **Deploy**

---

## API Reference

Full API documentation is available in `docs/postman-collection.json`. Import this file into [Postman](https://postman.com) to browse and test all endpoints interactively.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Service health check |
| `/api/onboard` | POST | Trigger full customer onboarding |
| `/api/customers` | GET | List all customers with integration history |
| `/api/customers/{id}` | GET | Get a single customer's full detail |
| `/api/dashboard/stats` | GET | Aggregate stats for the dashboard |
| `/api/webhook/receive` | POST | Inbound webhook receiver |

Interactive API docs (auto-generated by FastAPI) are available at:
- `http://localhost:8000/docs` — Swagger UI
- `http://localhost:8000/redoc` — ReDoc

---

## Architecture Overview

```
React Frontend (Vercel)
        │
        ▼  REST API
FastAPI Orchestration Layer (Railway)
        │
        ├──▶ HubSpot CRM API v3
        ├──▶ SendGrid Mail API v3
        ├──▶ Slack Incoming Webhook
        │
        └──▶ PostgreSQL (Railway)
              ├── customers
              └── integration_logs
```

See `docs/architecture-diagram.mermaid` for the full system diagram (render at [mermaid.live](https://mermaid.live)).

---

## Security Notes

- All credentials are stored as server-side environment variables — never exposed to the browser
- The `.env` file is excluded from version control via `.gitignore`
- HubSpot uses Private App Tokens (more secure than legacy API keys)
- CORS is configured to allow only your Vercel domain in production

---

## Support

If you encounter issues not covered in this guide:

1. Check the backend logs: `docker compose logs backend -f` (local) or the Railway log viewer (production)
2. Review the Integration Logs on the dashboard — every failure includes a plain-language explanation of what went wrong
3. Use the Postman collection to isolate which integration is failing

---

*Enterprise Integration Hub — Built with FastAPI, React, PostgreSQL*
*Integrates: HubSpot CRM · SendGrid · Slack*
