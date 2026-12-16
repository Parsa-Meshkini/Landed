"""Stripe billing (K-4.2): Checkout, Customer Portal, verified webhooks, referral credits.

All Stripe SDK calls are synchronous; they run in a worker thread so the event loop never
blocks. The secret key is passed per call (`api_key=`) instead of mutating `stripe.api_key`.

Webhook handlers only `flush()`; the router commits once per event. Every handler sets state
from the event payload deterministically, so replaying an event yields the same row.
"""

import asyncio
import json
import logging
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import stripe
from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.models import Subscription, User
from app.models.enums import SubscriptionStatus, SubscriptionTier
from app.services import plans, referral_service

log = logging.getLogger(__name__)

PLUS_MONTHLY_CENTS = 599
CURRENCY = "cad"
REFERRAL_CREDIT_DESCRIPTION = "Landed referral reward: 1 free month"

# Stripe subscription status → our status. `incomplete` (None) leaves the row unchanged.
_STATUS_MAP: dict[str, SubscriptionStatus | None] = {
    "active": SubscriptionStatus.ACTIVE,
    "trialing": SubscriptionStatus.TRIALING,
    "past_due": SubscriptionStatus.PAST_DUE,
    "unpaid": SubscriptionStatus.PAST_DUE,
    "canceled": SubscriptionStatus.CANCELED,
    "incomplete_expired": SubscriptionStatus.CANCELED,
    "incomplete": None,
}
_KEEP_PLUS = (SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING,
              SubscriptionStatus.PAST_DUE)


# --------------------------------------------------------------------------- helpers
def _not_configured() -> AppError:
    return AppError(status.HTTP_503_SERVICE_UNAVAILABLE, "BILLING_NOT_CONFIGURED",
                    "Billing is not configured on this server")


def _require_config() -> Settings:
    settings = get_settings()
    if not settings.stripe_secret_key or not settings.stripe_plus_price_id:
        raise _not_configured()
    return settings


async def _call(fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
    return await asyncio.to_thread(fn, *args, **kwargs)


def _stripe_failed(exc: stripe.StripeError) -> AppError:
    log.warning("Stripe API error: %s", exc)
    return AppError(status.HTTP_502_BAD_GATEWAY, "STRIPE_ERROR",
                    "Our payment provider is unavailable. Please try again.")


def _get(obj: Any, key: str, default: Any = None) -> Any:
    """Read a field from a Stripe object or plain dict."""
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    try:
        return obj[key]
    except (KeyError, TypeError):
        return getattr(obj, key, default)


def _id(value: Any) -> str | None:
    """Stripe fields may be an id string or an expanded object."""
    if value is None or isinstance(value, str):
        return value
    return _get(value, "id")


def _ts(value: Any) -> datetime | None:
    return datetime.fromtimestamp(int(value), UTC) if value else None


def has_active_stripe_plus(sub: Subscription) -> bool:
    return bool(sub.stripe_sub_id) and plans.effective_tier(sub) == SubscriptionTier.PLUS


# --------------------------------------------------------------------------- checkout / portal
async def _ensure_customer(db: AsyncSession, user: User, sub: Subscription,
                           settings: Settings) -> str:
    if sub.stripe_customer_id:
        return sub.stripe_customer_id
    customer = await _call(
        stripe.Customer.create,
        api_key=settings.stripe_secret_key,
        email=user.email,
        name=user.name,
        metadata={"user_id": str(user.id)},
    )
    sub.stripe_customer_id = _id(customer)
    await db.commit()  # keep the customer even if session creation fails below
    return sub.stripe_customer_id  # type: ignore[return-value]


async def create_checkout_session(db: AsyncSession, user: User) -> str:
    settings = _require_config()
    sub = await plans.get_subscription(db, user)
    if has_active_stripe_plus(sub):
        raise AppError(status.HTTP_409_CONFLICT, "ALREADY_SUBSCRIBED",
                       "You already have an active Landed Plus subscription")
    base = settings.frontend_url.rstrip("/")
    try:
        customer_id = await _ensure_customer(db, user, sub, settings)
        session = await _call(
            stripe.checkout.Session.create,
            api_key=settings.stripe_secret_key,
            mode="subscription",
            customer=customer_id,
            line_items=[{"price": settings.stripe_plus_price_id, "quantity": 1}],
            client_reference_id=str(user.id),
            metadata={"user_id": str(user.id)},
            subscription_data={"metadata": {"user_id": str(user.id)}},
            allow_promotion_codes=True,
            success_url=f"{base}/settings?checkout=success",
            cancel_url=f"{base}/pricing?checkout=cancel",
        )
    except stripe.StripeError as exc:
        raise _stripe_failed(exc) from exc
    return _get(session, "url")


async def create_portal_session(db: AsyncSession, user: User) -> str:
    settings = _require_config()
    sub = await plans.get_subscription(db, user)
    if not sub.stripe_customer_id:
        raise AppError(status.HTTP_404_NOT_FOUND, "NO_BILLING_ACCOUNT",
                       "No billing account yet. Upgrade to Landed Plus first.")
    try:
        session = await _call(
            stripe.billing_portal.Session.create,
            api_key=settings.stripe_secret_key,
            customer=sub.stripe_customer_id,
            return_url=f"{settings.frontend_url.rstrip('/')}/settings",
        )
    except stripe.StripeError as exc:
        raise _stripe_failed(exc) from exc
    return _get(session, "url")


# --------------------------------------------------------------------------- webhook
def verify_event(payload: bytes, sig_header: str | None) -> dict[str, Any]:
    """Verify the Stripe signature over the RAW body; return the event as a plain dict."""
    secret = get_settings().stripe_webhook_secret
    if not secret:
        raise AppError(status.HTTP_503_SERVICE_UNAVAILABLE, "BILLING_NOT_CONFIGURED",
                       "Stripe webhooks are not configured on this server")
    if not sig_header:
        raise AppError(status.HTTP_400_BAD_REQUEST, "INVALID_SIGNATURE",
                       "Missing Stripe signature")
    try:
        stripe.Webhook.construct_event(payload, sig_header, secret)
        event = json.loads(payload)
    except (stripe.SignatureVerificationError, ValueError) as exc:
        raise AppError(status.HTTP_400_BAD_REQUEST, "INVALID_SIGNATURE",
                       "Invalid Stripe signature") from exc
    if not isinstance(event, dict):
        raise AppError(status.HTTP_400_BAD_REQUEST, "INVALID_SIGNATURE", "Invalid payload")
    return event


async def _user_from_ref(db: AsyncSession, *refs: Any) -> User | None:
    for ref in refs:
        if not ref:
            continue
        try:
            user = await db.get(User, uuid.UUID(str(ref)))
        except ValueError:
            continue
        if user is not None:
            return user
    return None


async def _sub_for_stripe(db: AsyncSession, stripe_sub_id: str | None,
                          customer_id: str | None) -> Subscription | None:
    if stripe_sub_id:
        sub = await db.scalar(
            select(Subscription).where(Subscription.stripe_sub_id == stripe_sub_id)
        )
        if sub is not None:
            return sub
    if customer_id:
        return await db.scalar(
            select(Subscription).where(Subscription.stripe_customer_id == customer_id).limit(1)
        )
    return None


async def _on_checkout_completed(db: AsyncSession, session: dict[str, Any]) -> None:
    metadata = _get(session, "metadata") or {}
    user = await _user_from_ref(db, _get(session, "client_reference_id"),
                                _get(metadata, "user_id"))
    if user is None:
        log.warning("checkout.session.completed without a known user: %s", _get(session, "id"))
        return
    sub = await plans.get_subscription(db, user)
    customer_id = _id(_get(session, "customer"))
    stripe_sub_id = _id(_get(session, "subscription"))
    if customer_id:
        sub.stripe_customer_id = customer_id
    if stripe_sub_id and sub.stripe_sub_id != stripe_sub_id:
        # New paid subscription: drop any stale (e.g. expired Campus Pass) period end; the
        # customer.subscription.* events set the real one.
        await _release_stripe_sub_id(db, stripe_sub_id, keep=sub)
        sub.stripe_sub_id = stripe_sub_id
        sub.current_period_end = None
        sub.cancel_at_period_end = False
    sub.tier = SubscriptionTier.PLUS
    sub.status = SubscriptionStatus.ACTIVE
    await db.flush()
    await referral_service.qualify_referral(db, user)  # paid Plus only (#58; idempotent)


async def _release_stripe_sub_id(db: AsyncSession, stripe_sub_id: str,
                                 keep: Subscription) -> None:
    """stripe_sub_id is unique: detach it from any other row before assigning it."""
    other = await db.scalar(select(Subscription).where(Subscription.stripe_sub_id == stripe_sub_id))
    if other is not None and other.id != keep.id:
        other.stripe_sub_id = None
        await db.flush()


def _period_end(obj: dict[str, Any]) -> datetime | None:
    end = _get(obj, "current_period_end")
    if not end:  # newer API versions moved it onto the subscription items
        items = _get(_get(obj, "items") or {}, "data") or []
        if items:
            end = _get(items[0], "current_period_end")
    return _ts(end)


async def _on_subscription_changed(db: AsyncSession, obj: dict[str, Any]) -> None:
    stripe_sub_id = _id(_get(obj, "id"))
    customer_id = _id(_get(obj, "customer"))
    sub = await _sub_for_stripe(db, stripe_sub_id, customer_id)
    if sub is None:
        user = await _user_from_ref(db, _get(_get(obj, "metadata") or {}, "user_id"))
        if user is None:
            log.info("subscription event for unknown customer %s", customer_id)
            return
        sub = await plans.get_subscription(db, user)
    mapped = _STATUS_MAP.get(str(_get(obj, "status", "")))
    if mapped is None:
        return  # `incomplete` / unknown: leave unchanged
    if (sub.stripe_sub_id and sub.stripe_sub_id != stripe_sub_id
            and mapped not in (SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING)):
        return  # stale event for an older subscription of the same customer
    if customer_id:
        sub.stripe_customer_id = customer_id
    if stripe_sub_id and sub.stripe_sub_id != stripe_sub_id:
        await _release_stripe_sub_id(db, stripe_sub_id, keep=sub)
        sub.stripe_sub_id = stripe_sub_id
    if mapped in _KEEP_PLUS:
        sub.tier = SubscriptionTier.PLUS
    sub.status = mapped
    sub.current_period_end = _period_end(obj)
    sub.cancel_at_period_end = bool(_get(obj, "cancel_at_period_end", False))
    await db.flush()


async def _on_subscription_deleted(db: AsyncSession, obj: dict[str, Any]) -> None:
    stripe_sub_id = _id(_get(obj, "id"))
    sub = await _sub_for_stripe(db, stripe_sub_id, _id(_get(obj, "customer")))
    if sub is None:
        return
    if sub.stripe_sub_id not in (None, stripe_sub_id):
        return  # customer already has a newer subscription
    if sub.tier == SubscriptionTier.PLUS or sub.stripe_sub_id is not None:
        sub.tier = SubscriptionTier.FREE
        sub.status = SubscriptionStatus.CANCELED
    sub.stripe_sub_id = None
    sub.cancel_at_period_end = False
    await db.flush()


_HANDLERS = {
    "checkout.session.completed": _on_checkout_completed,
    "customer.subscription.created": _on_subscription_changed,
    "customer.subscription.updated": _on_subscription_changed,
    "customer.subscription.deleted": _on_subscription_deleted,
}


async def handle_event(db: AsyncSession, event: dict[str, Any]) -> bool:
    """Apply a verified event. Returns False for event types we ignore. Caller commits."""
    handler = _HANDLERS.get(str(event.get("type", "")))
    if handler is None:
        return False
    obj = (event.get("data") or {}).get("object") or {}
    await handler(db, obj)
    return True


# --------------------------------------------------------------------------- referral credit
async def credit_referral_month(db: AsyncSession, user: User,
                                idempotency_key: str | None = None) -> bool:
    """Credit one month of Plus (-599 CAD cents) to a paying user's Stripe customer balance.

    Returns True when a credit was created; False when Stripe isn't configured, the user has no
    active Stripe subscription, or Stripe refused (callers should fall back to local days).
    """
    settings = get_settings()
    if not settings.stripe_secret_key:
        return False
    sub = await plans.get_subscription(db, user)
    if not sub.stripe_customer_id or not has_active_stripe_plus(sub):
        return False
    params: dict[str, Any] = {
        "api_key": settings.stripe_secret_key,
        "amount": -PLUS_MONTHLY_CENTS,
        "currency": CURRENCY,
        "description": REFERRAL_CREDIT_DESCRIPTION,
        "metadata": {"user_id": str(user.id), "reason": "referral_reward"},
    }
    if idempotency_key:
        params["idempotency_key"] = idempotency_key
    try:
        await _call(stripe.Customer.create_balance_transaction, sub.stripe_customer_id, **params)
    except stripe.StripeError as exc:
        log.warning("Referral credit failed for user %s: %s", user.id, exc)
        return False
    return True
