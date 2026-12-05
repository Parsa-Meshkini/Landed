import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPkMixin, utcnow
from app.models._types import str_enum
from app.models.enums import PartnerCategory


class PartnerOffer(UUIDPkMixin, Base):
    __tablename__ = "partner_offers"

    name: Mapped[str] = mapped_column(String(120), unique=True)
    category: Mapped[PartnerCategory] = mapped_column(str_enum(PartnerCategory), index=True)
    tagline_key: Mapped[str] = mapped_column(String(160))
    cta_url: Mapped[str] = mapped_column(String(500))
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class PartnerClick(UUIDPkMixin, Base):
    __tablename__ = "partner_clicks"

    offer_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("partner_offers.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    clicked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
