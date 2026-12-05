from datetime import date

import pytest

from app.models.enums import CreditAccountType as T
from app.models.enums import PaymentStatus as S
from app.models.enums import ReadinessTier as R
from app.services.credit_engine import (
    PaymentRecord,
    compute_readiness,
    month_index,
    month_str,
)

TODAY = date(2026, 12, 4)


def months_back(n: int, end: str = "2026-12") -> list[str]:
    """The `n` months ending at `end`, oldest first."""
    last = month_index(end)
    return [month_str(last - i) for i in range(n - 1, -1, -1)]


def history(n: int, *, kind: T = T.PHONE_BILL, late: set[int] | None = None,
            end: str = "2026-12") -> list[PaymentRecord]:
    late = late or set()
    return [PaymentRecord(m, S.LATE if i in late else S.ON_TIME, kind)
            for i, m in enumerate(months_back(n, end))]


def factor(result, key: str):
    return next(f for f in result.factors if f.key == key)


def test_month_helpers_roundtrip() -> None:
    assert month_str(month_index("2026-01") - 1) == "2025-12"
    assert months_back(3) == ["2026-10", "2026-11", "2026-12"]


def test_no_file() -> None:
    r = compute_readiness([], [], TODAY)
    assert r.tier == R.NO_FILE and r.score_range is None
    assert r.on_time_streak_months == 0 and r.reported_months == 0 and r.on_time_rate == 0.0
    assert {f.key for f in r.factors} == {
        "on_time_streak", "reported_tradelines", "utilization_health", "file_age"}
    assert factor(r, "on_time_streak").impact == "neutral"
    assert factor(r, "reported_tradelines").impact == "negative"
    # Trajectory: today (actual) + 12 projected months.
    assert len(r.trajectory) == 13
    assert r.trajectory[0].projected is False and r.trajectory[0].tier == R.NO_FILE
    assert r.trajectory[0].period_month == "2026-12"
    assert all(p.projected for p in r.trajectory[1:])
    assert r.trajectory[-1].month_index == 12 and r.trajectory[-1].period_month == "2027-12"


@pytest.mark.parametrize(("months", "tier"), [
    (0, R.NO_FILE), (1, R.THIN_FILE), (2, R.THIN_FILE), (3, R.BUILDING), (4, R.BUILDING),
    (5, R.BUILDING), (6, R.CREDIT_READY), (7, R.CREDIT_READY), (9, R.CREDIT_READY),
    (12, R.CREDIT_READY),
])
def test_tier_by_months_0_to_12(months: int, tier: R) -> None:
    r = compute_readiness(history(months), [T.PHONE_BILL], TODAY)
    assert r.tier == tier
    assert r.reported_months == months
    assert r.on_time_streak_months == months
    if months:
        assert r.on_time_rate == 1.0


@pytest.mark.parametrize("months", range(0, 13))
def test_trajectory_shape_0_to_12(months: int) -> None:
    r = compute_readiness(history(months), [T.PHONE_BILL], TODAY)
    traj = r.trajectory
    assert [p.month_index for p in traj] == list(range(len(traj)))
    assert len(traj) == 13
    past = [p for p in traj if not p.projected]
    assert len(past) == max(months, 1)
    assert past[-1].period_month == "2026-12"
    assert past[-1].tier == r.tier and past[-1].score_range == r.score_range
    # Projected points come strictly after past ones and the tier never regresses.
    order = [R.NO_FILE, R.THIN_FILE, R.BUILDING, R.CREDIT_READY]
    ranks = [order.index(p.tier) for p in traj]
    assert ranks == sorted(ranks)
    if months < 12:
        assert traj[-1].tier == R.CREDIT_READY and traj[-1].projected


def test_scores_rise_and_narrow_with_on_time_months() -> None:
    ranges = [compute_readiness(history(n), [T.PHONE_BILL], TODAY).score_range
              for n in range(1, 13)]
    mids = [(lo + hi) / 2 for lo, hi in ranges]
    widths = [hi - lo for lo, hi in ranges]
    assert mids == sorted(mids) and len(set(mids)) == len(mids)
    assert widths == sorted(widths, reverse=True)
    assert all(300 <= lo < hi <= 900 for lo, hi in ranges)


def test_late_breaks_streak_and_lowers_score() -> None:
    clean = compute_readiness(history(6), [T.PHONE_BILL], TODAY)
    # 6 months, the 4th (2026-10) late → streak counts only Nov + Dec.
    late = compute_readiness(history(6, late={3}), [T.PHONE_BILL], TODAY)
    assert late.on_time_streak_months == 2
    assert late.late_payments == 1 and late.on_time_rate == pytest.approx(5 / 6, abs=1e-4)
    assert late.tier == R.BUILDING  # late within last 6 months blocks CREDIT_READY
    assert late.score_range[0] < clean.score_range[0]
    assert (late.score_range[1] - late.score_range[0]) > (
        clean.score_range[1] - clean.score_range[0])
    assert factor(late, "utilization_health").impact == "negative"


def test_latest_month_late_gives_zero_streak() -> None:
    r = compute_readiness(history(4, late={3}), [T.PHONE_BILL], TODAY)
    assert r.on_time_streak_months == 0
    assert factor(r, "on_time_streak").impact == "negative"


def test_gap_breaks_streak() -> None:
    records = [PaymentRecord(m, S.ON_TIME, T.PHONE_BILL)
               for m in ["2026-07", "2026-08", "2026-10", "2026-11", "2026-12"]]
    r = compute_readiness(records, [T.PHONE_BILL], TODAY)
    assert r.reported_months == 5 and r.on_time_streak_months == 3
    assert r.tier == R.BUILDING
    past = [p for p in r.trajectory if not p.projected]
    assert [p.period_month for p in past][:3] == ["2026-07", "2026-08", "2026-09"]
    assert past[2].tier == past[1].tier  # gap month: no change


def test_old_late_outside_six_months_allows_credit_ready() -> None:
    # 12 months, first one late (2026-01): 11/12 = 91.7% < 95% → still BUILDING.
    r = compute_readiness(history(12, late={0}), [T.PHONE_BILL], TODAY)
    assert r.tier == R.BUILDING and r.on_time_streak_months == 11
    # 2 accounts × 12 months, one late 11 months ago: 23/24 = 95.8% → CREDIT_READY.
    two = history(12, late={0}) + history(12, kind=T.SECURED_LINE)
    r2 = compute_readiness(two, [T.PHONE_BILL, T.SECURED_LINE], TODAY)
    assert r2.tier == R.CREDIT_READY
    assert r2.reported_months == 12 and r2.total_payments == 24


def test_multiple_accounts_same_month_count_once() -> None:
    records = history(3) + history(3, kind=T.SECURED_LINE)
    r = compute_readiness(records, [T.PHONE_BILL, T.SECURED_LINE], TODAY)
    assert r.reported_months == 3 and r.total_payments == 6 and r.tradeline_types == 2
    assert r.on_time_streak_months == 3
    assert factor(r, "reported_tradelines").impact == "positive"
    assert factor(r, "utilization_health").impact == "positive"
    single = compute_readiness(history(3), [T.PHONE_BILL], TODAY)
    assert r.score_range[0] > single.score_range[0]


def test_late_on_one_account_marks_whole_month_late() -> None:
    records = history(3) + [PaymentRecord("2026-12", S.LATE, T.SECURED_LINE)]
    r = compute_readiness(records, [T.PHONE_BILL, T.SECURED_LINE], TODAY)
    assert r.on_time_streak_months == 0 and r.on_time_months == 2


def test_six_months_single_type_needs_streak() -> None:
    # 6 months on time but one gap → streak < 6 and only one type → BUILDING.
    records = [PaymentRecord(m, S.ON_TIME, T.PHONE_BILL) for m in
               ["2026-05", "2026-06", "2026-08", "2026-09", "2026-10", "2026-11"]]
    r = compute_readiness(records, [T.PHONE_BILL], TODAY)
    assert r.reported_months == 6 and r.on_time_streak_months == 4
    assert r.tier == R.BUILDING
    # Same with a second tradeline type → CREDIT_READY.
    r2 = compute_readiness([*records, PaymentRecord("2026-11", S.ON_TIME, T.SECURED_LINE)],
                           [T.PHONE_BILL, T.SECURED_LINE], TODAY)
    assert r2.tier == R.CREDIT_READY


def test_pending_and_future_records_ignored() -> None:
    records = [*history(2), PaymentRecord("2026-12", S.PENDING, T.SECURED_LINE),
               PaymentRecord("2027-01", S.ON_TIME, T.PHONE_BILL)]
    r = compute_readiness(records, [T.PHONE_BILL], TODAY)
    assert r.reported_months == 2 and r.total_payments == 2 and r.tradeline_types == 1


def test_current_month_unpaid_projects_from_today() -> None:
    r = compute_readiness(history(3, end="2026-11"), [T.PHONE_BILL], TODAY)
    past = [p for p in r.trajectory if not p.projected]
    assert [p.period_month for p in past] == ["2026-09", "2026-10", "2026-11", "2026-12"]
    assert r.on_time_streak_months == 3
    first_proj = next(p for p in r.trajectory if p.projected)
    assert first_proj.period_month == "2027-01" and first_proj.month_index == 4
    assert r.trajectory[-1].month_index == 12


def test_long_history_has_no_projection() -> None:
    r = compute_readiness(history(15), [T.PHONE_BILL], TODAY)
    assert len(r.trajectory) == 15 and not any(p.projected for p in r.trajectory)


def test_file_age_and_score_bounds() -> None:
    r = compute_readiness(history(1, late={0}), [], TODAY)
    lo, hi = r.score_range
    assert 300 <= lo < hi <= 900
    assert factor(r, "file_age").impact == "negative"
    many_lates = history(12, late=set(range(12)))
    r2 = compute_readiness(many_lates, [T.PHONE_BILL], TODAY)
    assert r2.score_range == (300, 350) and r2.tier == R.BUILDING and r2.on_time_rate == 0.0
    assert factor(compute_readiness(history(6), [], TODAY), "file_age").impact == "positive"


def test_deterministic() -> None:
    rec = history(5, late={1}) + history(2, kind=T.SECURED_LINE)
    assert compute_readiness(rec, [T.PHONE_BILL], TODAY) == compute_readiness(
        list(reversed(rec)), [T.PHONE_BILL], TODAY)
