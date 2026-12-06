from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.auth import PlanSummary


class CheckoutResponse(BaseModel):
    url: str = Field(description="Stripe Checkout URL to redirect the browser to")


class PortalResponse(BaseModel):
    url: str = Field(description="Stripe Customer Portal URL")


class CampusPassRedeemRequest(BaseModel):
    code: str = Field(min_length=3, max_length=32, examples=["YORKU-K7QM-P4XD"])


class CampusPassRedeemResponse(BaseModel):
    school_name: str
    trial_ends_at: datetime
    plan: PlanSummary


class WebhookAck(BaseModel):
    received: bool = True
