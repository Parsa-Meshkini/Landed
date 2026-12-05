import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAtMixin, JSONType, UUIDPkMixin, utcnow
from app.models._types import str_enum
from app.models.enums import CreditAccountType, PaymentStatus


class CreditAccount(UUIDPkMixin, Base):
    __tablename__ = "credit_accounts"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[CreditAccountType] = mapped_column(str_enum(CreditAccountType))
    provider_name: Mapped[str] = mapped_column(String(80))
    monthly_amount_cents: Mapped[int] = mapped_column(Integer)
    billing_day: Mapped[int] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CreditPayment(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "credit_payments"
    __table_args__ = (
        UniqueConstraint("credit_account_id", "period_month", name="uq_credit_payment_period"),
    )

    credit_account_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("credit_accounts.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    period_month: Mapped[str] = mapped_column(String(7))  # YYYY-MM
    amount_cents: Mapped[int] = mapped_column(Integer)
    status: Mapped[PaymentStatus] = mapped_column(
        str_enum(PaymentStatus), default=PaymentStatus.PENDING
    )
    reported_to_bureau: Mapped[bool] = mapped_column(Boolean, default=False)
    reported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LandlordReport(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "landlord_reports"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    verify_token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    snapshot_json: Mapped[dict] = mapped_column(JSONType, default=dict)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
