"""
integrations/sendgrid.py — Transactional welcome email via SendGrid.

Docs: https://docs.sendgrid.com/api-reference/mail-send/mail-send
Auth: API Key (Bearer token)
"""

import httpx
import logging
from config import settings
from utils.retry import async_retry

logger = logging.getLogger("integration_hub.sendgrid")

SENDGRID_SEND_ENDPOINT = "https://api.sendgrid.com/v3/mail/send"


def _build_welcome_email(name: str, company: str) -> str:
    """Returns a clean HTML welcome email body."""
    first_name = name.strip().split()[0]
    return f"""
    <!DOCTYPE html>
    <html>
    <body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
      <h2 style="color: #4F46E5;">Welcome to the platform, {first_name}! 🎉</h2>
      <p>We're thrilled to have <strong>{company}</strong> on board.</p>
      <p>Your account is now being set up. Here's what happens next:</p>
      <ul>
        <li>✅ Your contact has been created in our CRM</li>
        <li>📬 Your onboarding specialist will reach out within 24 hours</li>
        <li>🔧 Your environment will be provisioned within 1 business day</li>
      </ul>
      <p>In the meantime, feel free to explore our documentation or reach out to support.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">
        This is an automated message from the Enterprise Integration Hub.
      </p>
    </body>
    </html>
    """


@async_retry(max_attempts=3, delay=1.0, backoff=2.0, service_name="SendGrid Email")
async def send_welcome_email(name: str, email: str, company: str) -> str:
    """
    Sends a transactional welcome email via SendGrid.

    Returns a success message string on success.
    Raises a descriptive RuntimeError on failure (caught by orchestrator).
    """
    if not settings.sendgrid_api_key:
        raise RuntimeError(
            "SendGrid API key not configured. "
            "Set SENDGRID_API_KEY in your .env file."
        )

    payload = {
        "personalizations": [
            {
                "to": [{"email": email, "name": name}],
                "subject": f"Welcome aboard, {name.split()[0]}! Your onboarding has started.",
            }
        ],
        "from": {
            "email": settings.sendgrid_from_email,
            "name": settings.sendgrid_from_name,
        },
        "content": [
            {"type": "text/html", "value": _build_welcome_email(name, company)}
        ],
        "tracking_settings": {
            "click_tracking": {"enable": True},
            "open_tracking": {"enable": True},
        },
    }

    headers = {
        "Authorization": f"Bearer {settings.sendgrid_api_key}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(SENDGRID_SEND_ENDPOINT, json=payload, headers=headers)

    if response.status_code == 429:
        raise RuntimeError(
            "SendGrid rate limit exceeded. "
            "Free tier allows 100 emails/day. Check your SendGrid plan limits."
        )

    if response.status_code == 401:
        raise RuntimeError(
            "SendGrid authentication failed — check that SENDGRID_API_KEY is valid "
            "and has 'Mail Send' permissions enabled in your SendGrid account."
        )

    if response.status_code not in (200, 202):
        # SendGrid returns 202 Accepted for successful sends
        errors = response.json().get("errors", [])
        error_messages = "; ".join(e.get("message", "Unknown") for e in errors)
        raise RuntimeError(
            f"SendGrid API error {response.status_code}: {error_messages}"
        )

    logger.info(f"[SendGrid] Welcome email queued for delivery → {email}")
    return f"Welcome email sent to {email} (SendGrid message queued for delivery)"
