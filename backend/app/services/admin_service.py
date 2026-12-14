"""Admin KPI analytics (K-5.2): Group 9's Year-1 SMART targets.

KPI definitions:
- signups: number of accounts with role USER (target 5,000).
- plus_conversion: % of USER accounts whose effective tier is PLUS from a *paid* Stripe
  subscription (tier PLUS, stripe_sub_id set, ACTIVE/TRIALING, not past period end). Campus Pass
  and referral-reward Plus do not count (target 10%).
- day90_retention: among USER accounts at least 90 days old, % whose last_active_at is at
  least 90 days after created_at (target 40%).
- active_partners: distinct school names of active, unexpired campus codes + active partner
  offers (target 5).
"""

from datetime import datetime, timedelta
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import utcnow
from app.models import CampusCode, PartnerClick, PartnerOffer, Referral, Subscription, User
from app.models.enums import ReferralStatus, Role, SubscriptionTier
from app.schemas.admin import (
    AdminKpis,
    CampusPassBreakdown,
    KpiMetric,
    PartnerClickCount,
    ReferralBreakdown,
)
from app.services.plans import LIVE_STATUSES, _aware, effective_tier

SIGNUPS_TARGET = 5000
PLUS_CONVERSION_TARGET = 10
DAY90_RETENTION_TARGET = 40
ACTIVE_PARTNERS_TARGET = 5
RETENTION_WINDOW = timedelta(days=90)


def _percent(part: int, whole: int) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def _metric(key: str, label: str, value: float, target: float, unit: str) -> KpiMetric:
    progress = min(100.0, value / target * 100) if target else 0.0
    return KpiMetric(key=key, label=label, value=value, target=target, unit=unit,
                     progress_percent=round(progress, 1))


async def _signups(db: AsyncSession) -> int:
    return await db.scalar(select(func.count(User.id)).where(User.role == Role.USER)) or 0


async def _paid_plus_count(db: AsyncSession, now: datetime) -> int:
    subs = (await db.scalars(
        select(Subscription)
        .join(User, User.id == Subscription.user_id)
        .where(User.role == Role.USER, Subscription.tier == SubscriptionTier.PLUS,
               Subscription.stripe_sub_id.is_not(None), Subscription.status.in_(LIVE_STATUSES))
    )).all()
    return sum(1 for s in subs if effective_tier(s, now) == SubscriptionTier.PLUS)


async def _day90_retention(db: AsyncSession, now: datetime) -> float:
    # Datetime arithmetic differs across dialects; compare in Python (naive = UTC for SQLite).
    rows = (await db.execute(
        select(User.created_at, User.last_active_at).where(User.role == Role.USER)
    )).all()
    cohort = retained = 0
    for created, last_active in rows:
        created = _aware(created)
        if created is None or now - created < RETENTION_WINDOW:
            continue
        cohort += 1
        last_active = _aware(last_active)
        if last_active is not None and last_active >= created + RETENTION_WINDOW:
            retained += 1
    return _percent(retained, cohort)


async def _active_partners(db: AsyncSession, now: datetime) -> int:
    codes = (await db.execute(
        select(CampusCode.school_name, CampusCode.expires_at).where(CampusCode.active.is_(True))
    )).all()
    schools = {
        name.strip().lower() for name, expires in codes
        if expires is None or _aware(expires) > now
    }
    offers = await db.scalar(
        select(func.count(PartnerOffer.id)).where(PartnerOffer.active.is_(True))
    ) or 0
    return len(schools) + offers


def _campus_status(code: CampusCode, now: datetime) -> Literal["active", "retired", "expired"]:
    if not code.active:
        return "retired"
    expires = _aware(code.expires_at)
    if expires is not None and expires <= now:
        return "expired"
    return "active"


async def _campus_pass(db: AsyncSession, now: datetime) -> list[CampusPassBreakdown]:
    codes = (await db.scalars(select(CampusCode))).all()
    rows = [
        CampusPassBreakdown(
            code=c.code,
            school_name=c.school_name,
            used_count=c.used_count,
            active=c.active,
            expires_at=_aware(c.expires_at),
            status=_campus_status(c, now),
        )
        for c in codes
    ]
    # Active first, then by redemptions (issue #40).
    status_rank = {"active": 0, "expired": 1, "retired": 2}
    rows.sort(key=lambda r: (status_rank[r.status], -r.used_count, r.code))
    return rows


async def _referrals(db: AsyncSession) -> ReferralBreakdown:
    counts = dict((await db.execute(
        select(Referral.status, func.count(Referral.id)).group_by(Referral.status)
    )).all())
    return ReferralBreakdown(
        pending=counts.get(ReferralStatus.PENDING, 0),
        qualified=counts.get(ReferralStatus.QUALIFIED, 0),
        rewarded=counts.get(ReferralStatus.REWARDED, 0),
    )


async def _partner_clicks(db: AsyncSession) -> list[PartnerClickCount]:
    clicks = func.count(PartnerClick.id)
    rows = (await db.execute(
        select(PartnerOffer.id, PartnerOffer.name, clicks)
        .outerjoin(PartnerClick, PartnerClick.offer_id == PartnerOffer.id)
        .group_by(PartnerOffer.id, PartnerOffer.name)
        .order_by(clicks.desc(), PartnerOffer.name)
    )).all()
    return [PartnerClickCount(offer_id=i, name=n, clicks=c) for i, n, c in rows]


async def compute_kpis(db: AsyncSession) -> AdminKpis:
    now = utcnow()
    signups = await _signups(db)
    kpis = [
        _metric("signups", "Total sign-ups", signups, SIGNUPS_TARGET, "count"),
        _metric("plus_conversion", "Free → Plus conversion",
                _percent(await _paid_plus_count(db, now), signups),
                PLUS_CONVERSION_TARGET, "percent"),
        _metric("day90_retention", "Day-90 active retention",
                await _day90_retention(db, now), DAY90_RETENTION_TARGET, "percent"),
        _metric("active_partners", "Active campus & settlement partners",
                await _active_partners(db, now), ACTIVE_PARTNERS_TARGET, "count"),
    ]
    return AdminKpis(
        generated_at=now,
        kpis=kpis,
        campus_pass=await _campus_pass(db, now),
        referrals=await _referrals(db),
        partner_clicks=await _partner_clicks(db),
    )
