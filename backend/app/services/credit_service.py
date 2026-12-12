"""Credit Builder (K-3.2): accounts, payment check-ins and the readiness overview."""

import uuid
from datetime import date

from fastapi import status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.base import utcnow
from app.models import CreditAccount, CreditPayment, User
from app.models.enums import CreditAccountType, PaymentStatus
from app.schemas.credit import (
    CreditAccountCreate,
    CreditAccountOut,
    CreditAccountUpdate,
    CreditOverview,
    CreditPaymentCreate,
    CreditPaymentOut,
    ReadinessFactor,
    TrajectoryPoint,
)
from app.services import credit_engine, plans
from app.services.credit_engine import PaymentRecord, ReadinessResult

CANADIAN_CARRIERS = (
    "Rogers", "Bell", "Telus", "Fido", "Koodo", "Virgin Plus", "Freedom", "Public Mobile", "Chatr",
)
_CARRIER_LOOKUP = {c.casefold(): c for c in CANADIAN_CARRIERS}
SECURED_MIN_CENTS, SECURED_MAX_CENTS = 2500, 10_000
RECENT_PAYMENTS = 12


# --------------------------------------------------------------------------- validation
def _canonical_provider(account_type: CreditAccountType, provider: str) -> str:
    provider = provider.strip()
    if account_type == CreditAccountType.PHONE_BILL:
        canonical = _CARRIER_LOOKUP.get(" ".join(provider.split()).casefold())
        if canonical is None:
            raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "UNSUPPORTED_CARRIER",
                           f"Carrier must be one of: {', '.join(CANADIAN_CARRIERS)}")
        return canonical
    if not provider:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "VALIDATION_ERROR",
                       "provider_name must not be blank")
    return provider


def _check_amount(account_type: CreditAccountType, cents: int) -> None:
    if account_type == CreditAccountType.SECURED_LINE and not (
        SECURED_MIN_CENTS <= cents <= SECURED_MAX_CENTS
    ):
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_SECURED_AMOUNT",
                       "Secured credit line plans must be $25–$100 per month")


async def get_account(db: AsyncSession, user: User, account_id: uuid.UUID) -> CreditAccount:
    account = await db.get(CreditAccount, account_id)
    if account is None or account.user_id != user.id:
        raise AppError(status.HTTP_404_NOT_FOUND, "CREDIT_ACCOUNT_NOT_FOUND",
                       "Credit account not found")
    return account


# --------------------------------------------------------------------------- writes
async def create_account(db: AsyncSession, user: User, body: CreditAccountCreate
                         ) -> CreditAccountOut:
    provider = _canonical_provider(body.type, body.provider_name)
    _check_amount(body.type, body.monthly_amount_cents)
    account = CreditAccount(user_id=user.id, type=body.type, provider_name=provider,
                            monthly_amount_cents=body.monthly_amount_cents,
                            billing_day=body.billing_day, active=True, started_at=utcnow())
    db.add(account)
    await db.commit()
    await db.refresh(account)
    return account_out(account)


async def update_account(db: AsyncSession, user: User, account_id: uuid.UUID,
                         body: CreditAccountUpdate) -> CreditAccountOut:
    account = await get_account(db, user, account_id)
    changes = body.model_dump(exclude_unset=True)
    if changes.get("provider_name") is not None:
        account.provider_name = _canonical_provider(account.type, changes["provider_name"])
    if changes.get("monthly_amount_cents") is not None:
        _check_amount(account.type, changes["monthly_amount_cents"])
        account.monthly_amount_cents = changes["monthly_amount_cents"]
    if changes.get("billing_day") is not None:
        account.billing_day = changes["billing_day"]
    if changes.get("active") is not None:
        account.active = changes["active"]
    await db.commit()
    await db.refresh(account)
    return account_out(account)


async def log_payment(db: AsyncSession, user: User, body: CreditPaymentCreate
                      ) -> CreditPaymentOut:
    account = await get_account(db, user, body.credit_account_id)
    if not account.active:
        raise AppError(status.HTTP_409_CONFLICT, "CREDIT_ACCOUNT_INACTIVE",
                       "This credit account is paused; reactivate it to log payments")
    now = utcnow()
    period = credit_engine.month_index(body.period_month)
    if period > credit_engine.today_month(now.date()):
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_PERIOD",
                       "Payments can't be logged for a future month")
    # Landlord reports count these months, so history can't be backfilled from before the
    # account was added to Landed (#55).
    if period < credit_engine.today_month(account.started_at.date()):
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_PERIOD",
                       "Payments can't be logged for months before this account was added")
    duplicate = await db.scalar(select(CreditPayment.id).where(
        CreditPayment.credit_account_id == account.id,
        CreditPayment.period_month == body.period_month,
    ))
    if duplicate is not None:
        raise _already_logged()
    reported = body.status in (PaymentStatus.ON_TIME, PaymentStatus.LATE)
    payment = CreditPayment(
        credit_account_id=account.id, user_id=user.id, period_month=body.period_month,
        amount_cents=body.amount_cents, status=body.status,
        # Simulated bureau reporting — partner integration ready for Equifax/TransUnion.
        reported_to_bureau=reported, reported_at=now if reported else None,
    )
    db.add(payment)
    try:
        await db.commit()
    except IntegrityError as exc:  # concurrent duplicate
        await db.rollback()
        raise _already_logged() from exc
    await db.refresh(payment)
    return payment_out(payment)


def _already_logged() -> AppError:
    return AppError(status.HTTP_409_CONFLICT, "PAYMENT_ALREADY_LOGGED",
                    "A payment is already logged for this account and month")


# --------------------------------------------------------------------------- reads
def account_out(a: CreditAccount) -> CreditAccountOut:
    out = CreditAccountOut.model_validate(a)
    out.started_at = plans._aware(a.started_at)
    return out


def payment_out(p: CreditPayment) -> CreditPaymentOut:
    out = CreditPaymentOut.model_validate(p)
    out.reported_at = plans._aware(p.reported_at)
    out.created_at = plans._aware(p.created_at)
    return out


async def load_history(db: AsyncSession, user: User
                       ) -> tuple[list[CreditAccount], list[CreditPayment]]:
    accounts = list(await db.scalars(
        select(CreditAccount).where(CreditAccount.user_id == user.id)
        .order_by(CreditAccount.started_at)
    ))
    payments = list(await db.scalars(
        select(CreditPayment).where(CreditPayment.user_id == user.id)
        .order_by(CreditPayment.period_month.desc(), CreditPayment.created_at.desc())
    ))
    return accounts, payments


def evaluate(accounts: list[CreditAccount], payments: list[CreditPayment],
             today: date | None = None) -> ReadinessResult:
    types = {a.id: a.type for a in accounts}
    records = [PaymentRecord(p.period_month, p.status, types[p.credit_account_id])
               for p in payments if p.credit_account_id in types]
    active = [a.type for a in accounts if a.active]
    return credit_engine.compute_readiness(records, active, today or utcnow().date())


def _overview(result: ReadinessResult, *, is_plus: bool, preview: bool,
              accounts: list[CreditAccountOut], payments: list[CreditPaymentOut]
              ) -> CreditOverview:
    return CreditOverview(
        is_plus=is_plus,
        preview=preview,
        readiness_tier=result.tier,
        score_range=result.score_range,
        on_time_streak_months=result.on_time_streak_months,
        reported_months=result.reported_months,
        on_time_rate=result.on_time_rate,
        accounts=accounts,
        recent_payments=payments,
        trajectory=[TrajectoryPoint(month_index=t.month_index, period_month=t.period_month,
                                    tier=t.tier, score_range=t.score_range,
                                    projected=t.projected) for t in result.trajectory],
        factors=[ReadinessFactor(key=f.key, label_key=f.label_key, impact=f.impact,
                                 value=f.value) for f in result.factors],
    )


def sample_overview(today: date | None = None) -> CreditOverview:
    """Read-only preview for Free users: a Fido phone bill with 3 on-time months.
    Built from fixed sample records, never from any real user's data."""
    today = today or utcnow().date()
    now = credit_engine.today_month(today)
    records = [PaymentRecord(credit_engine.month_str(now - i), PaymentStatus.ON_TIME,
                             CreditAccountType.PHONE_BILL) for i in range(3)]
    result = credit_engine.compute_readiness(records, [CreditAccountType.PHONE_BILL], today)
    return _overview(result, is_plus=False, preview=True, accounts=[], payments=[])


async def overview(db: AsyncSession, user: User) -> CreditOverview:
    if not await plans.is_plus(db, user):
        await db.commit()  # persist a lazily-created FREE subscription row, if any
        return sample_overview()
    accounts, payments = await load_history(db, user)
    result = evaluate(accounts, payments)
    return _overview(
        result, is_plus=True, preview=False,
        accounts=[account_out(a) for a in accounts],
        payments=[payment_out(p) for p in payments[:RECENT_PAYMENTS]],
    )
