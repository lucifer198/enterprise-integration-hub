"""
models.py — Database models for customers and integration audit logs.
"""

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    company = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    logs = relationship("IntegrationLog", back_populates="customer")

    def __repr__(self):
        return f"<Customer id={self.id} email={self.email}>"


class IntegrationLog(Base):
    """
    Audit trail for every API call made during onboarding.
    One row per service per customer — retries append new rows.
    """
    __tablename__ = "integration_logs"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    service = Column(String(100), nullable=False)   # "HubSpot CRM" | "SendGrid Email" | "Slack Notification"
    status = Column(String(50), nullable=False)     # "success" | "failed" | "retrying"
    message = Column(Text, nullable=True)           # Human-readable outcome or error detail
    duration_ms = Column(Integer, nullable=True)    # How long the API call took
    created_at = Column(DateTime, default=datetime.utcnow)

    customer = relationship("Customer", back_populates="logs")

    def __repr__(self):
        return f"<IntegrationLog customer={self.customer_id} service={self.service} status={self.status}>"
