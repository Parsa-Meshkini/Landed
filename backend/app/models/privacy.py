import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPkMixin, utcnow


class ConsentPreference(UUIDPkMixin, Base):
    __tablename__ = "consent_preferences"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    analytics_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    partner_offers_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    # Off until the user opts in (CASL needs express consent), and Landed sends no email yet (#64).
    email_reminders: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
