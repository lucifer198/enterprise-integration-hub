"""
integrations/hubspot.py — HubSpot CRM contact creation.

Docs: https://developers.hubspot.com/docs/api/crm/contacts
Auth: Private App Access Token (recommended over API keys since Nov 2022)
"""

import httpx
import logging
from typing import Optional
from config import settings
from utils.retry import async_retry

logger = logging.getLogger("integration_hub.hubspot")

CONTACTS_ENDPOINT = f"{settings.hubspot_api_base}/crm/v3/objects/contacts"


@async_retry(max_attempts=3, delay=2.0, backoff=2.0, service_name="HubSpot CRM")
async def create_hubspot_contact(
    name: str,
    email: str,
    company: str,
    phone: Optional[str] = None,
) -> str:
    """
    Creates or updates a contact in HubSpot CRM.

    Returns a success message string on success.
    Raises a descriptive RuntimeError on failure (caught by orchestrator).
    """
    if not settings.hubspot_access_token:
        raise RuntimeError(
            "HubSpot access token not configured. "
            "Set HUBSPOT_ACCESS_TOKEN in your .env file."
        )

    first_name, *rest = name.strip().split(" ", 1)
    last_name = rest[0] if rest else ""

    payload = {
        "properties": {
            "firstname": first_name,
            "lastname": last_name,
            "email": email,
            "company": company,
            **({"phone": phone} if phone else {}),
            "hs_lead_status": "NEW",
            "lifecyclestage": "lead",
        }
    }

    headers = {
        "Authorization": f"Bearer {settings.hubspot_access_token}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(CONTACTS_ENDPOINT, json=payload, headers=headers)

    if response.status_code == 409:
        # Contact already exists — treat as success (idempotent)
        logger.info(f"[HubSpot] Contact {email} already exists — skipping duplicate creation")
        return f"Contact already exists in HubSpot CRM for {email}"

    if response.status_code == 429:
        # Rate limit — the retry decorator will handle this
        retry_after = response.headers.get("Retry-After", "30")
        raise RuntimeError(
            f"HubSpot API rate limit exceeded. Retry allowed after {retry_after}s. "
            "HubSpot free tier allows 100 requests/10s."
        )

    if response.status_code not in (200, 201):
        error_body = response.json()
        raise RuntimeError(
            f"HubSpot API error {response.status_code}: "
            f"{error_body.get('message', 'Unknown error')} "
            f"(category: {error_body.get('category', 'N/A')})"
        )

    contact = response.json()
    contact_id = contact.get("id", "unknown")
    logger.info(f"[HubSpot] Contact created — id={contact_id}, email={email}")
    return f"HubSpot contact created successfully (id: {contact_id})"
