import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, CreatedAtMixin, UUIDPkMixin, utcnow
from app.models._types import str_enum
from app.models.enums import ArrivalStage, Locale, NewcomerStatus, Role


class User(UUIDPkMixin, CreatedAtMixin, Base):
    """Core user & newcomer profile. NOTE: Landed never stores a SIN."""

    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    # Goes up with every email or password change; emailed links are bound to it.
    credential_revision: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[Role] = mapped_column(str_enum(Role), default=Role.USER)
    locale: Mapped[Locale] = mapped_column(str_enum(Locale), default=Locale.EN)
    newcomer_status: Mapped[NewcomerStatus | None] = mapped_column(str_enum(NewcomerStatus))
    arrival_stage: Mapped[ArrivalStage | None] = mapped_column(str_enum(ArrivalStage))
    city: Mapped[str | None] = mapped_column(String(120), default="Toronto")
    onboarding_done: Mapped[bool] = mapped_column(Boolean, default=False)
    referral_code: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    referred_by_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    last_active_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=utcnow)

    subscription: Mapped["Subscription | None"] = relationship(  # noqa: F821
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
