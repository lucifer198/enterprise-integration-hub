"""
integrations/slack.py — Slack channel notification via Incoming Webhooks.

Docs: https://api.slack.com/messaging/webhooks
Setup: Create a Slack App → Activate Incoming Webhooks → Copy Webhook URL
"""

import httpx
import logging
from datetime import datetime
from config import settings
from utils.retry import async_retry

logger = logging.getLogger("integration_hub.slack")


def _build_slack_message(name: str, email: str, company: str) -> dict:
    """
    Builds a Block Kit message — richer and more readable than plain text.
    Slack Block Kit docs: https://api.slack.com/block-kit
    """
    timestamp = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
    return {
        "text": f"🆕 New customer onboarded: {name} from {company}",  # Fallback for notifications
        "blocks": [
            {
                "type": "header",
                "text": {
                    "type": "plain_text",
                    "text": "🆕 New Customer Onboarded",
                    "emoji": True,
                },
            },
            {
                "type": "section",
                "fields": [
                    {"type": "mrkdwn", "text": f"*Name:*\n{name}"},
                    {"type": "mrkdwn", "text": f"*Company:*\n{company}"},
                    {"type": "mrkdwn", "text": f"*Email:*\n{email}"},
                    {"type": "mrkdwn", "text": f"*Time:*\n{timestamp}"},
                ],
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": "✅ HubSpot contact created  |  📧 Welcome email sent  |  🔔 Onboarding pipeline triggered",
                },
            },
            {"type": "divider"},
        ],
    }


@async_retry(max_attempts=3, delay=1.0, backoff=2.0, service_name="Slack Notification")
async def post_slack_notification(name: str, email: str, company: str) -> str:
    """
    Posts a formatted Block Kit notification to the configured Slack channel.

    Returns a success message string on success.
    Raises a descriptive RuntimeError on failure (caught by orchestrator).
    """
    if not settings.slack_webhook_url:
        raise RuntimeError(
            "Slack webhook URL not configured. "
            "Set SLACK_WEBHOOK_URL in your .env file. "
            "Get it from: your Slack App → Features → Incoming Webhooks."
        )

    message = _build_slack_message(name, email, company)

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            settings.slack_webhook_url,
            json=message,
            headers={"Content-Type": "application/json"},
        )

    if response.status_code == 403:
        raise RuntimeError(
            "Slack webhook returned 403 Forbidden — the webhook URL may have been revoked. "
            "Generate a new webhook URL in your Slack App settings."
        )

    if response.status_code == 404:
        raise RuntimeError(
            "Slack webhook URL not found (404). "
            "Verify SLACK_WEBHOOK_URL is correct and the Slack App is still installed in your workspace."
        )

    if response.text == "no_text":
        raise RuntimeError(
            "Slack rejected the message — 'no_text' error. "
            "The message payload is missing required content."
        )

    if response.status_code != 200 or response.text != "ok":
        raise RuntimeError(
            f"Slack API error {response.status_code}: {response.text}"
        )

    logger.info(f"[Slack] Notification posted to {settings.slack_channel} for {email}")
    return f"Slack notification posted to {settings.slack_channel} for {name} ({company})"
