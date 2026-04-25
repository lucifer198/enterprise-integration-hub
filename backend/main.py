"""
Enterprise Integration Hub — FastAPI Backend
Orchestrates HubSpot CRM, SendGrid Email, and Slack Notifications
for automated customer onboarding workflows.
"""

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
import asyncio
import logging
from datetime import datetime
from typing import Optional

from database import engine, SessionLocal
from models import Base, IntegrationLog, Customer
from integrations.hubspot import create_hubspot_contact
from integrations.sendgrid import send_welcome_email
from integrations.slack import post_slack_notification

# ── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("integration_hub")

# ── App Init ──────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Enterprise Integration Hub",
    description="Multi-API customer onboarding orchestration platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create DB tables on startup
Base.metadata.create_all(bind=engine)


# ── Schemas ───────────────────────────────────────────────────────────────────
class CustomerSignup(BaseModel):
    name: str
    email: EmailStr
    company: str
    phone: Optional[str] = None


class IntegrationResult(BaseModel):
    service: str
    status: str          # "success" | "failed" | "skipped"
    message: str
    timestamp: str
    duration_ms: Optional[int] = None


class OnboardingResponse(BaseModel):
    customer_id: int
    customer_name: str
    customer_email: str
    overall_status: str  # "complete" | "partial" | "failed"
    integrations: list[IntegrationResult]
    triggered_at: str


# ── Core Orchestration Logic ──────────────────────────────────────────────────
async def run_integration(name: str, coro, db, customer_id: int) -> IntegrationResult:
    """
    Wraps any integration coroutine with timing, error capture,
    and automatic DB logging. Returns a structured result regardless
    of success or failure — no integration should crash the entire flow.
    """
    start = datetime.utcnow()
    try:
        result_msg = await coro
        duration = int((datetime.utcnow() - start).total_seconds() * 1000)
        status = "success"
        message = result_msg
        logger.info(f"[{name}] ✅ Success in {duration}ms")
    except Exception as exc:
        duration = int((datetime.utcnow() - start).total_seconds() * 1000)
        status = "failed"
        message = str(exc)
        logger.error(f"[{name}] ❌ Failed after {duration}ms — {exc}")

    # Persist to DB
    log = IntegrationLog(
        customer_id=customer_id,
        service=name,
        status=status,
        message=message,
        duration_ms=duration,
    )
    db.add(log)
    db.commit()

    return IntegrationResult(
        service=name,
        status=status,
        message=message,
        timestamp=datetime.utcnow().isoformat(),
        duration_ms=duration,
    )


# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "Enterprise Integration Hub", "version": "1.0.0"}


@app.post("/api/onboard", response_model=OnboardingResponse)
async def onboard_customer(payload: CustomerSignup):
    """
    Primary onboarding endpoint. Orchestrates all three integrations
    in parallel, logs every result, and returns a unified status report.
    """
    db = SessionLocal()
    try:
        # 1. Persist customer record first so we have an ID for logging
        customer = Customer(
            name=payload.name,
            email=payload.email,
            company=payload.company,
            phone=payload.phone,
        )
        db.add(customer)
        db.commit()
        db.refresh(customer)
        logger.info(f"Customer created: {customer.id} — {payload.email}")

        # 2. Run all three integrations concurrently
        results = await asyncio.gather(
            run_integration(
                "HubSpot CRM",
                create_hubspot_contact(payload.name, payload.email, payload.company, payload.phone),
                db,
                customer.id,
            ),
            run_integration(
                "SendGrid Email",
                send_welcome_email(payload.name, payload.email, payload.company),
                db,
                customer.id,
            ),
            run_integration(
                "Slack Notification",
                post_slack_notification(payload.name, payload.email, payload.company),
                db,
                customer.id,
            ),
        )

        # 3. Derive overall status
        statuses = {r.status for r in results}
        if statuses == {"success"}:
            overall = "complete"
        elif "success" in statuses:
            overall = "partial"
        else:
            overall = "failed"

        logger.info(f"Onboarding for {payload.email} completed — overall: {overall}")

        return OnboardingResponse(
            customer_id=customer.id,
            customer_name=payload.name,
            customer_email=payload.email,
            overall_status=overall,
            integrations=list(results),
            triggered_at=datetime.utcnow().isoformat(),
        )

    finally:
        db.close()


@app.get("/api/customers")
def list_customers():
    """Returns all customers with their latest integration statuses."""
    db = SessionLocal()
    try:
        customers = db.query(Customer).order_by(Customer.created_at.desc()).all()
        result = []
        for c in customers:
            logs = (
                db.query(IntegrationLog)
                .filter(IntegrationLog.customer_id == c.id)
                .all()
            )
            result.append({
                "id": c.id,
                "name": c.name,
                "email": c.email,
                "company": c.company,
                "created_at": c.created_at.isoformat(),
                "integrations": [
                    {
                        "service": log.service,
                        "status": log.status,
                        "message": log.message,
                        "duration_ms": log.duration_ms,
                        "timestamp": log.created_at.isoformat(),
                    }
                    for log in logs
                ],
            })
        return result
    finally:
        db.close()


@app.get("/api/customers/{customer_id}")
def get_customer(customer_id: int):
    """Detailed view of a single customer and all their integration logs."""
    db = SessionLocal()
    try:
        customer = db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail=f"Customer {customer_id} not found")
        logs = db.query(IntegrationLog).filter(IntegrationLog.customer_id == customer_id).all()
        return {
            "id": customer.id,
            "name": customer.name,
            "email": customer.email,
            "company": customer.company,
            "phone": customer.phone,
            "created_at": customer.created_at.isoformat(),
            "integrations": [
                {
                    "service": log.service,
                    "status": log.status,
                    "message": log.message,
                    "duration_ms": log.duration_ms,
                    "timestamp": log.created_at.isoformat(),
                }
                for log in logs
            ],
        }
    finally:
        db.close()


@app.get("/api/dashboard/stats")
def dashboard_stats():
    """Aggregate stats for the dashboard overview cards."""
    db = SessionLocal()
    try:
        total_customers = db.query(Customer).count()
        logs = db.query(IntegrationLog).all()
        total_calls = len(logs)
        successful = sum(1 for l in logs if l.status == "success")
        failed = sum(1 for l in logs if l.status == "failed")
        avg_duration = (
            sum(l.duration_ms for l in logs if l.duration_ms) / total_calls
            if total_calls else 0
        )
        return {
            "total_customers": total_customers,
            "total_api_calls": total_calls,
            "successful_calls": successful,
            "failed_calls": failed,
            "success_rate": round(successful / total_calls * 100, 1) if total_calls else 0,
            "avg_duration_ms": round(avg_duration),
        }
    finally:
        db.close()


@app.post("/api/webhook/receive")
async def receive_webhook(payload: dict):
    """
    Generic webhook receiver — logs inbound events from external services.
    Extend this to handle HubSpot contact updates, SendGrid delivery events, etc.
    """
    logger.info(f"Inbound webhook received: {payload}")
    return {"status": "received", "timestamp": datetime.utcnow().isoformat()}
