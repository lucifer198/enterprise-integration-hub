"""
config.py — Centralized environment variable management.
All secrets live here. Never hardcode credentials elsewhere.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # ── Database ──────────────────────────────────────────────────────────────
    database_url: str = "postgresql://postgres:password@localhost:5432/integration_hub"

    # ── HubSpot ───────────────────────────────────────────────────────────────
    hubspot_access_token: str = ""
    hubspot_api_base: str = "https://api.hubapi.com"

    # ── SendGrid ──────────────────────────────────────────────────────────────
    sendgrid_api_key: str = ""
    sendgrid_from_email: str = "onboarding@yourdomain.com"
    sendgrid_from_name: str = "Integration Hub"

    # ── Slack ─────────────────────────────────────────────────────────────────
    slack_webhook_url: str = ""   # Incoming Webhook URL from Slack App settings
    slack_channel: str = "#customer-onboarding"

    # ── App ───────────────────────────────────────────────────────────────────
    app_env: str = "development"   # development | production
    max_retry_attempts: int = 3
    retry_delay_seconds: float = 2.0

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
