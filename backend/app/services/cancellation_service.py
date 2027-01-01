"""Ends the Stripe subscriptions of deleted accounts, however long that takes (#109).

Account deletion queues a row in the transaction that erases the user, then tries once. If
Stripe can't confirm, the row stays and `run_retries` keeps trying with growing delays.
"""

import asyncio
import logging
from datetime import datetime, timedelta

import stripe
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import StripeCancellation
from app.services import email_service

log = logging.getLogger(__name__)

RETRY_EVERY_SECONDS = 60
FIRST_DELAY = timedelta(minutes=5)
MAX_DELAY = timedelta(hours=6)
STRIPE_TIMEOUT_SECONDS = 15
ALERT_AFTER_ATTEMPTS = 3
ALERT_REPEAT_ATTEMPTS = 4  # about once a day at MAX_DELAY
_ENDED = {"canceled", "incomplete_expired"}


def _cancel(stripe_sub_id: str, api_key: str) -> None:
    try:
        stripe.Subscription.cancel(stripe_sub_id, api_key=api_key)
    except stripe.InvalidRequestError:
        # Stripe refuses to cancel twice, but answers the same way for a wrong key or a
        # test/live mix-up. Only a subscription it can show as ended counts as done.
        if stripe.Subscription.retrieve(stripe_sub_id, api_key=api_key).status not in _ENDED:
            raise


async def _attempt(stripe_sub_id: str) -> str | None:
    """Try to cancel. Returns None once Stripe confirms, otherwise a short reason."""
    key = get_settings().stripe_secret_key
    if not key:
        return "STRIPE_SECRET_KEY is not set"
    try:
        async with asyncio.timeout(STRIPE_TIMEOUT_SECONDS):
            await asyncio.to_thread(_cancel, stripe_sub_id, key)
    except Exception as exc:  # noqa: BLE001 - any failure means "not confirmed, try again"
        return type(exc).__name__
    return None


def _delay(attempts: int) -> timedelta:
    return min(FIRST_DELAY * 2 ** min(attempts - 1, 10), MAX_DELAY)


def queue(db: AsyncSession, stripe_sub_id: str) -> StripeCancellation:
    """Add the row without committing: the caller commits it together with the deletion.
    Due only after FIRST_DELAY, so the retry loop never competes with the immediate attempt."""
    row = StripeCancellation(
        stripe_sub_id=stripe_sub_id, attempts=0, next_attempt_at=utcnow() + FIRST_DELAY
    )
    db.add(row)
    return row


async def process(db: AsyncSession, row: StripeCancellation) -> bool:
    """One attempt; commits the outcome. True when the subscription is confirmed ended."""
    error = await _attempt(row.stripe_sub_id)
    if error is None:
        await db.delete(row)
        await db.commit()
        log.info("Stripe subscription %s of a deleted account is cancelled", row.stripe_sub_id)
        return True
    row.attempts += 1
    row.last_error = error[:120]
    row.next_attempt_at = utcnow() + _delay(row.attempts)
    await db.commit()
    if row.attempts < ALERT_AFTER_ATTEMPTS:
        log.warning("Stripe cancel of %s failed (%s), will retry", row.stripe_sub_id, error)
        return False
    log.error("Stripe cancel of %s failed %d times (%s): cancel it in the Stripe dashboard",
              row.stripe_sub_id, row.attempts, error)
    if (row.attempts - ALERT_AFTER_ATTEMPTS) % ALERT_REPEAT_ATTEMPTS == 0:
        await _alert(row)
    return False


async def _alert(row: StripeCancellation) -> None:
    to = get_settings().alert_email
    if not to:
        return
    await email_service.send_email(
        to,
        "Landed: a deleted account may still be billed",
        f"Stripe has not confirmed the cancellation of {row.stripe_sub_id} after "
        f"{row.attempts} attempts (last error: {row.last_error}).\n\n"
        "Its account is already deleted, so the customer can't cancel it. Please cancel it in "
        "the Stripe dashboard. Landed keeps retrying and stops once Stripe shows it as ended.\n",
    )


async def retry_due(
    session_factory: async_sessionmaker[AsyncSession], now: datetime | None = None
) -> int:
    """Attempt every cancellation that is due; returns how many Stripe confirmed."""
    now = now or utcnow()
    confirmed = 0
    while True:
        async with session_factory() as db:
            # One row per transaction. SKIP LOCKED lets several API workers share the queue.
            row = await db.scalar(
                select(StripeCancellation)
                .where(StripeCancellation.next_attempt_at <= now)
                .order_by(StripeCancellation.next_attempt_at)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if row is None:
                return confirmed
            confirmed += await process(db, row)


async def run_retries(session_factory: async_sessionmaker[AsyncSession]) -> None:
    """Background loop, started with the app."""
    while True:
        try:
            await retry_due(session_factory)
        except Exception:
            log.exception("Stripe cancellation retries failed")
        await asyncio.sleep(RETRY_EVERY_SECONDS)
