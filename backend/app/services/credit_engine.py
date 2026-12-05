"""Credit readiness engine (K-3.1) — pure, deterministic, no DB / no clock.

Everything here is an **estimate** for coaching purposes. Landed does not pull a bureau
file; the score range is a heuristic on the 300–900 Canadian scale derived only from the
payments the user logged in Landed (simulated bureau reporting).

Inputs
------
* ``payments`` — ``PaymentRecord(period_month="YYYY-MM", status, account_type)``. Only
  ``ON_TIME`` / ``LATE`` count as *reported*; ``PENDING`` is ignored. Records dated after
  ``today``'s month are ignored.
* ``active_account_types`` — types of the user's currently active accounts (used for the
  utilization factor and to project the future trajectory).
* ``today`` — the reference date (injected; the engine never reads the clock).

Monthly aggregation
-------------------
A calendar month is *reported* if it has at least one ON_TIME/LATE payment. A reported
month is *late* if any payment in it is LATE, otherwise *on time*.

Metrics
-------
* ``reported_months`` — distinct reported months.
* ``on_time_streak_months`` — counting back from the most recent reported month, the number
  of consecutive calendar months that are on time. A LATE month or a gap (a month with no
  reported payment) ends the streak.
* ``on_time_rate`` — on-time payments / reported payments (payment-level; 0.0 with none).
* ``tradeline_types`` — distinct account types with at least one reported payment.

Readiness tier thresholds
-------------------------
* ``NO_FILE``      — 0 reported months.
* ``THIN_FILE``    — 1–2 reported months.
* ``CREDIT_READY`` — 6+ reported months AND on-time rate ≥ 95% AND no LATE month in the last
  6 calendar months (today's month included) AND (2+ tradeline types OR streak ≥ 6).
* ``BUILDING``     — everything else with 3+ reported months (3–5 months, or 6+ months that
  miss a CREDIT_READY condition, e.g. a late payment in the last 6 months).

Estimated score range (None for NO_FILE)
----------------------------------------
``m = min(reported_months, 12)``, ``s = min(streak, 12)``, ``t = tradeline_types``,
``L = LATE months in the last 12 months``::

    mid  = 580 + 10*m + 5*s + 20*max(t-1, 0) - 50*L
    half = max(25, 80 - 7*m) + 15*L
    range = [mid-half, mid+half] rounded to 5 and clamped to 300–900
    (a band pinned at either end of the scale is kept at least 50 points wide)

So every on-time month raises and narrows the range; each late payment drops it and widens it.

Factors
-------
* ``on_time_streak``     — positive ≥ 3 months, neutral 1–2 (or no file), negative 0 with a file.
* ``reported_tradelines``— positive ≥ 2 types, neutral 1, negative 0.
* ``utilization_health`` — negative if a LATE month in the last 6; positive with an active
  secured line (savings-backed, low utilization); otherwise neutral.
* ``file_age``           — months since the first reported month (inclusive of today's month):
  positive ≥ 6, neutral 3–5, negative < 3 (or no file).

Trajectory
----------
``month_index`` 0 is the first reported month (today's month when there is no history).
Past points (``projected=False``) are computed "as of" each month up to today's month; then
projected points (``projected=True``) continue to ``month_index`` 12, assuming one on-time
payment per month on each active account type (PHONE_BILL if none is active), starting with
today's month when it has no reported payment yet. Histories longer than 12 months have no
projected points.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date
from typing import Literal

from app.models.enums import CreditAccountType, PaymentStatus, ReadinessTier

Impact = Literal["positive", "neutral", "negative"]

SCORE_MIN, SCORE_MAX = 300, 900
TRAJECTORY_HORIZON = 12
_MIN_BAND = 50
_REPORTED = (PaymentStatus.ON_TIME, PaymentStatus.LATE)


@dataclass(frozen=True)
class PaymentRecord:
    period_month: str  # YYYY-MM
    status: PaymentStatus
    account_type: CreditAccountType


@dataclass(frozen=True)
class Factor:
    key: str
    label_key: str
    impact: Impact
    value: str


@dataclass(frozen=True)
class TrajectoryPointData:
    month_index: int
    period_month: str
    tier: ReadinessTier
    score_range: tuple[int, int] | None
    projected: bool


@dataclass(frozen=True)
class ReadinessResult:
    tier: ReadinessTier
    score_range: tuple[int, int] | None
    on_time_streak_months: int
    reported_months: int
    on_time_months: int
    total_payments: int
    on_time_payments: int
    late_payments: int
    on_time_rate: float
    tradeline_types: int
    factors: list[Factor] = field(default_factory=list)
    trajectory: list[TrajectoryPointData] = field(default_factory=list)


# --------------------------------------------------------------------------- month helpers
def month_index(period: str) -> int:
    year, month = period.split("-")
    return int(year) * 12 + int(month) - 1


def month_str(idx: int) -> str:
    return f"{idx // 12:04d}-{idx % 12 + 1:02d}"


def today_month(today: date) -> int:
    return today.year * 12 + today.month - 1


# --------------------------------------------------------------------------- core
@dataclass(frozen=True)
class _Snapshot:
    tier: ReadinessTier
    score_range: tuple[int, int] | None
    streak: int
    reported_months: int
    on_time_months: int
    total: int
    on_time: int
    late: int
    rate: float
    types: int
    first_month: int | None
    late_last_6: bool


def _round5(x: float) -> int:
    return int(5 * round(x / 5))


def _score(months: int, streak: int, types: int, lates_12: int) -> tuple[int, int]:
    m, s = min(months, 12), min(streak, 12)
    mid = 580 + 10 * m + 5 * s + 20 * max(types - 1, 0) - 50 * lates_12
    half = max(25, 80 - 7 * m) + 15 * lates_12
    low = max(SCORE_MIN, min(SCORE_MAX, _round5(mid - half)))
    high = max(SCORE_MIN, min(SCORE_MAX, _round5(mid + half)))
    # Keep a visible band at the scale edges instead of collapsing to a single number.
    if high - low < _MIN_BAND:
        if low == SCORE_MIN:
            high = SCORE_MIN + _MIN_BAND
        else:
            low = SCORE_MAX - _MIN_BAND
    return low, high


def _evaluate(records: Sequence[PaymentRecord], now: int) -> _Snapshot:
    reported = [
        (month_index(r.period_month), PaymentStatus(r.status), CreditAccountType(r.account_type))
        for r in records
        if PaymentStatus(r.status) in _REPORTED and month_index(r.period_month) <= now
    ]
    months: dict[int, bool] = {}  # month -> on time?
    for idx, status, _ in reported:
        months[idx] = months.get(idx, True) and status == PaymentStatus.ON_TIME
    total = len(reported)
    on_time = sum(1 for _, s, _ in reported if s == PaymentStatus.ON_TIME)
    late = total - on_time
    rate = round(on_time / total, 4) if total else 0.0
    types = len({t for _, _, t in reported})

    streak = 0
    if months:
        cursor = max(months)
        while months.get(cursor) is True:
            streak += 1
            cursor -= 1

    late_months = [m for m, ok in months.items() if not ok]
    late_last_6 = any(now - m < 6 for m in late_months)
    lates_12 = sum(1 for m in late_months if now - m < 12)
    n = len(months)

    if n == 0:
        tier = ReadinessTier.NO_FILE
    elif n <= 2:
        tier = ReadinessTier.THIN_FILE
    elif n >= 6 and rate >= 0.95 and not late_last_6 and (types >= 2 or streak >= 6):
        tier = ReadinessTier.CREDIT_READY
    else:
        tier = ReadinessTier.BUILDING

    return _Snapshot(
        tier=tier,
        score_range=None if n == 0 else _score(n, streak, types, lates_12),
        streak=streak,
        reported_months=n,
        on_time_months=sum(1 for ok in months.values() if ok),
        total=total,
        on_time=on_time,
        late=late,
        rate=rate,
        types=types,
        first_month=min(months) if months else None,
        late_last_6=late_last_6,
    )


def _factors(snap: _Snapshot, active: set[CreditAccountType], now: int) -> list[Factor]:
    def f(key: str, impact: Impact, value: str) -> Factor:
        return Factor(key=key, label_key=f"credit.factors.{key}", impact=impact, value=value)

    if snap.streak >= 3:
        streak_impact: Impact = "positive"
    elif snap.streak >= 1 or snap.reported_months == 0:
        streak_impact = "neutral"
    else:
        streak_impact = "negative"

    tradeline_impact: Impact = (
        "positive" if snap.types >= 2 else "neutral" if snap.types == 1 else "negative"
    )

    if snap.late_last_6:
        util_impact: Impact = "negative"
        util_value = "Recent late payment"
    elif CreditAccountType.SECURED_LINE in active:
        util_impact, util_value = "positive", "Secured line in good standing"
    else:
        util_impact, util_value = "neutral", "No revolving credit line"

    age = 0 if snap.first_month is None else now - snap.first_month + 1
    age_impact: Impact = "positive" if age >= 6 else "neutral" if age >= 3 else "negative"

    return [
        f("on_time_streak", streak_impact, f"{snap.streak} months"),
        f("reported_tradelines", tradeline_impact, str(snap.types)),
        f("utilization_health", util_impact, util_value),
        f("file_age", age_impact, f"{age} months"),
    ]


def _trajectory(
    records: Sequence[PaymentRecord], active: set[CreditAccountType], now: int, first: int | None
) -> list[TrajectoryPointData]:
    start = now if first is None else first
    points: list[TrajectoryPointData] = []
    for idx in range(start, now + 1):
        snap = _evaluate(records, idx)
        points.append(TrajectoryPointData(idx - start, month_str(idx), snap.tier,
                                          snap.score_range, projected=False))

    reported_months = {
        month_index(r.period_month) for r in records if PaymentStatus(r.status) in _REPORTED
    }
    proj_types = sorted(active) or [CreditAccountType.PHONE_BILL]
    synthetic: list[PaymentRecord] = []
    if now not in reported_months:
        synthetic += [PaymentRecord(month_str(now), PaymentStatus.ON_TIME, t) for t in proj_types]
    for idx in range(now + 1, start + TRAJECTORY_HORIZON + 1):
        synthetic += [PaymentRecord(month_str(idx), PaymentStatus.ON_TIME, t) for t in proj_types]
        snap = _evaluate([*records, *synthetic], idx)
        points.append(TrajectoryPointData(idx - start, month_str(idx), snap.tier,
                                          snap.score_range, projected=True))
    return points


def compute_readiness(
    payments: Iterable[PaymentRecord],
    active_account_types: Iterable[CreditAccountType | str],
    today: date,
) -> ReadinessResult:
    """Evaluate a payment history as of ``today``. See the module docstring for rules."""
    records = list(payments)
    active = {CreditAccountType(t) for t in active_account_types}
    now = today_month(today)
    snap = _evaluate(records, now)
    return ReadinessResult(
        tier=snap.tier,
        score_range=snap.score_range,
        on_time_streak_months=snap.streak,
        reported_months=snap.reported_months,
        on_time_months=snap.on_time_months,
        total_payments=snap.total,
        on_time_payments=snap.on_time,
        late_payments=snap.late,
        on_time_rate=snap.rate,
        tradeline_types=snap.types,
        factors=_factors(snap, active, now),
        trajectory=_trajectory(records, active, now, snap.first_month),
    )
