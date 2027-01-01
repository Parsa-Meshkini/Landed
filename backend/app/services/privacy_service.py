"""PIPEDA Privacy Center (K-5.3): consents, right of access (export), right of erasure.

Queries other domains' models directly (read-only) to stay decoupled from their services.
"""

import logging

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import (
    BudgetEntry,
    ChecklistItem,
    ConsentPreference,
    CreditAccount,
    CreditPayment,
    LandlordReport,
    Lesson,
    PartnerClick,
    PartnerOffer,
    Referral,
    Subscription,
    User,
    UserChecklistProgress,
    UserLessonProgress,
)
from app.schemas.budget import BudgetEntryOut
from app.schemas.credit import CreditAccountOut, CreditPaymentOut
from app.schemas.privacy import (
    ChecklistProgressExport,
    ConsentOut,
    ConsentUpdate,
    LessonProgressExport,
    PartnerClickExport,
    PrivacyExport,
    SubscriptionCancellation,
)
from app.schemas.referrals import ReferralEntry
from app.schemas.reports import LandlordReportOut, ReportSnapshot
from app.services import cancellation_service, plans

logger = logging.getLogger(__name__)
_aware = plans._aware


# --------------------------------------------------------------------------- consents
async def get_consent(db: AsyncSession, user: User) -> ConsentPreference:
    """Return the user's consent row, creating the default (opt-out) one if missing."""
    consent = await db.scalar(
        select(ConsentPreference).where(ConsentPreference.user_id == user.id)
    )
    if consent is None:
        consent = ConsentPreference(user_id=user.id)
        db.add(consent)
        await db.commit()
    return consent


def consent_out(consent: ConsentPreference) -> ConsentOut:
    return ConsentOut(
        analytics_opt_in=consent.analytics_opt_in,
        partner_offers_opt_in=consent.partner_offers_opt_in,
        email_reminders=consent.email_reminders,
        updated_at=_aware(consent.updated_at),
    )


async def update_consent(db: AsyncSession, user: User, body: ConsentUpdate) -> ConsentPreference:
    consent = await get_consent(db, user)
    for field, value in body.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(consent, field, value)
    consent.updated_at = utcnow()
    await db.commit()
    return consent


# --------------------------------------------------------------------------- export
def display_name(name: str) -> str:
    """Privacy-preserving referee name: first name + last initial ("Aisha T.")."""
    parts = name.split()
    if not parts:
        return "Friend"
    return f"{parts[0]} {parts[-1][0].upper()}." if len(parts) > 1 else parts[0]


def report_out(report: LandlordReport) -> LandlordReportOut:
    now = utcnow()
    expires_at = _aware(report.expires_at)
    revoked_at = _aware(report.revoked_at)
    if revoked_at is not None:
        status = "REVOKED"
    elif expires_at < now:
        status = "EXPIRED"
    else:
        status = "ACTIVE"
    return LandlordReportOut(
        id=report.id,
        verify_token=report.verify_token,
        verify_url=f"{get_settings().frontend_url.rstrip('/')}/verify/{report.verify_token}",
        status=status,
        created_at=_aware(report.created_at),
        expires_at=expires_at,
        revoked_at=revoked_at,
        snapshot=ReportSnapshot.model_validate(report.snapshot_json),
    )


async def build_export(db: AsyncSession, user: User) -> PrivacyExport:
    uid = user.id
    profile = await plans.user_out(db, user)
    consent = await get_consent(db, user)

    checklist = (await db.execute(
        select(UserChecklistProgress, ChecklistItem.slug)
        .join(ChecklistItem, ChecklistItem.id == UserChecklistProgress.item_id)
        .where(UserChecklistProgress.user_id == uid)
        .order_by(ChecklistItem.sort_order, ChecklistItem.slug)
    )).all()
    lessons = (await db.execute(
        select(UserLessonProgress, Lesson.slug)
        .join(Lesson, Lesson.id == UserLessonProgress.lesson_id)
        .where(UserLessonProgress.user_id == uid)
        .order_by(Lesson.module, Lesson.sort_order)
    )).all()
    accounts = (await db.scalars(
        select(CreditAccount).where(CreditAccount.user_id == uid)
        .order_by(CreditAccount.started_at)
    )).all()
    payments = (await db.scalars(
        select(CreditPayment).where(CreditPayment.user_id == uid)
        .order_by(CreditPayment.period_month, CreditPayment.created_at)
    )).all()
    reports = (await db.scalars(
        select(LandlordReport).where(LandlordReport.user_id == uid)
        .order_by(LandlordReport.created_at)
    )).all()
    budget = (await db.scalars(
        select(BudgetEntry).where(BudgetEntry.user_id == uid)
        .order_by(BudgetEntry.month, BudgetEntry.created_at)
    )).all()
    referrals = (await db.execute(
        select(Referral, User.name)
        .join(User, User.id == Referral.referee_id)
        .where(Referral.referrer_id == uid)
        .order_by(Referral.created_at)
    )).all()
    clicks = (await db.execute(
        select(PartnerOffer.name, PartnerClick.clicked_at)
        .join(PartnerOffer, PartnerOffer.id == PartnerClick.offer_id)
        .where(PartnerClick.user_id == uid)
        .order_by(PartnerClick.clicked_at)
    )).all()

    return PrivacyExport(
        exported_at=utcnow(),
        profile=profile,
        plan=profile.plan,
        consents=consent_out(consent),
        checklist_progress=[
            ChecklistProgressExport(item_slug=slug, completed=p.completed,
                                    completed_at=_aware(p.completed_at), notes=p.notes)
            for p, slug in checklist
        ],
        lesson_progress=[
            LessonProgressExport(lesson_slug=slug, completed=p.completed,
                                 quiz_score=p.quiz_score, completed_at=_aware(p.completed_at))
            for p, slug in lessons
        ],
        credit_accounts=[CreditAccountOut.model_validate(a) for a in accounts],
        credit_payments=[CreditPaymentOut.model_validate(p) for p in payments],
        landlord_reports=[report_out(r) for r in reports],
        budget_entries=[BudgetEntryOut.model_validate(b) for b in budget],
        referrals=[
            ReferralEntry(id=r.id, referee_display_name=display_name(name), status=r.status,
                          reward_months=r.reward_months, created_at=_aware(r.created_at))
            for r, name in referrals
        ],
        partner_clicks=[
            PartnerClickExport(partner_name=name, clicked_at=_aware(at)) for name, at in clicks
        ],
    )


# --------------------------------------------------------------------------- erasure
async def delete_account(db: AsyncSession, user: User) -> SubscriptionCancellation:
    """Erase the user. DB FKs cascade every user-owned row (subscription, consents, progress,
    credit, reports, budget, referrals); partner_clicks.user_id is SET NULL, so B2B click counts
    survive anonymized; other users' referred_by_id is SET NULL.

    A paid subscription is queued for cancellation in the same transaction, so a Stripe outage
    neither blocks the erasure nor leaves the subscription running unnoticed (#109)."""
    stripe_sub_id = await db.scalar(
        select(Subscription.stripe_sub_id).where(Subscription.user_id == user.id)
    )
    owed = cancellation_service.queue(db, stripe_sub_id) if stripe_sub_id else None
    uid = user.id
    db.expunge(user)
    await db.execute(delete(User).where(User.id == uid))
    await db.commit()
    if owed is None:
        return "none"
    try:
        return "confirmed" if await cancellation_service.process(db, owed) else "pending"
    except Exception:  # the account is already gone: report pending, the retry loop has the row
        logger.exception("Could not record the Stripe cancellation attempt")
        return "pending"
