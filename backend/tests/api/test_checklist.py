import uuid

from httpx import AsyncClient
from sqlalchemy import select

from app.db import seed_data as D
from app.models import User
from app.models.content import UserChecklistProgress
from app.services.checklist_service import percent
from tests.conftest import MakeUser

MILESTONES = ["PRE_ARRIVAL", "WEEK_1", "TERM_START", "APARTMENT_HUNT", "FIRST_TAX"]
EVERYONE = sum(1 for row in D.CHECKLIST if not row[4])


def _slugs(data: dict) -> set[str]:
    return {i["slug"] for g in data["milestones"] for i in g["items"]}


def _item(data: dict, slug: str) -> dict:
    return next(i for g in data["milestones"] for i in g["items"] if i["slug"] == slug)


def _group(data: dict, milestone: str) -> dict:
    return next(g for g in data["milestones"] if g["milestone"] == milestone)


async def test_checklist_requires_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/checklist")).status_code == 401
    r = await client.patch(f"/api/v1/checklist/{uuid.uuid4()}", json={"completed": True})
    assert r.status_code == 401


async def test_checklist_groups_and_order(
    client: AsyncClient, make_user: MakeUser, seeded
) -> None:
    u = await make_user()
    r = await client.get("/api/v1/checklist", headers=u.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert [g["milestone"] for g in data["milestones"]] == MILESTONES
    assert data["focus_milestone"] == "PRE_ARRIVAL"
    for g in data["milestones"]:
        orders = [i["sort_order"] for i in g["items"]]
        assert orders == sorted(orders) and g["total"] == len(g["items"]) > 0
        assert all(i["milestone"] == g["milestone"] for i in g["items"])
        assert g["completed"] == 0 and g["percent"] == 0
    assert data["total"] == EVERYONE and data["completed"] == 0
    assert data["overall_percent"] == 0
    week1 = [i["slug"] for i in _group(data, "WEEK_1")["items"]]
    assert week1[:2] == ["apply-for-sin", "open-chequing-account"]


async def test_focus_milestone_follows_arrival_stage(
    client: AsyncClient, make_user: MakeUser, seeded
) -> None:
    """Someone already here should not be pointed at Before Arrival (issue #61)."""
    cases = [
        (None, "PRE_ARRIVAL"),
        ("before_arrival", "PRE_ARRIVAL"),
        ("week_1", "WEEK_1"),
        ("month_1_3", "TERM_START"),
        ("month_3_12", "APARTMENT_HUNT"),
        ("year_1_plus", "FIRST_TAX"),
    ]
    for arrival, focus in cases:
        u = await make_user(**({"arrival_stage": arrival} if arrival else {}))
        data = (await client.get("/api/v1/checklist", headers=u.headers)).json()
        assert data["focus_milestone"] == focus, arrival


async def test_personalized_by_status(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    none = await make_user()
    student = await make_user(newcomer_status="international_student")
    family = await make_user(newcomer_status="newcomer_family")
    pre = await make_user(newcomer_status="pre_arrival")

    async def slugs(u) -> set[str]:
        return _slugs((await client.get("/api/v1/checklist", headers=u.headers)).json())

    base = await slugs(none)
    assert "confirm-student-tax-slips" not in base and "canada-child-benefit" not in base
    assert len(base) == EVERYONE
    s = await slugs(student)
    assert s == base | {"confirm-student-tax-slips"}
    f = await slugs(family)
    assert f == base | {"canada-child-benefit"}
    assert await slugs(pre) == base


async def test_toggle_on_and_off_persists(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    item = _item((await client.get("/api/v1/checklist", headers=u.headers)).json(),
                 "get-phone-plan")
    url = f"/api/v1/checklist/{item['id']}"

    r = await client.patch(url, json={"completed": True, "notes": "Freedom, $40"},
                           headers=u.headers)
    assert r.status_code == 200, r.text
    on = r.json()
    assert on["completed"] is True and on["completed_at"] is not None
    assert on["notes"] == "Freedom, $40" and on["slug"] == "get-phone-plan"

    data = (await client.get("/api/v1/checklist", headers=u.headers)).json()
    assert _item(data, "get-phone-plan")["completed"] is True
    assert data["completed"] == 1

    # Un-complete without notes: completed_at cleared, notes kept.
    off = (await client.patch(url, json={"completed": False}, headers=u.headers)).json()
    assert off["completed"] is False and off["completed_at"] is None
    assert off["notes"] == "Freedom, $40"

    rows = (await db.scalars(select(UserChecklistProgress).where(
        UserChecklistProgress.user_id == u.user.id))).all()
    assert len(rows) == 1 and rows[0].completed is False and rows[0].completed_at is None


async def test_toggle_updates_last_active(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    item = _item((await client.get("/api/v1/checklist", headers=u.headers)).json(),
                 "setup-presto")
    before = (await db.get(User, u.user.id)).last_active_at
    await client.patch(f"/api/v1/checklist/{item['id']}", json={"completed": True},
                       headers=u.headers)
    db.expire_all()
    after = (await db.get(User, u.user.id)).last_active_at
    assert after is not None and (before is None or after >= before)


async def test_unknown_or_hidden_item_404(
    client: AsyncClient, make_user: MakeUser, seeded
) -> None:
    student = await make_user(newcomer_status="international_student")
    other = await make_user(newcomer_status="work_permit")
    r = await client.patch(f"/api/v1/checklist/{uuid.uuid4()}", json={"completed": True},
                           headers=student.headers)
    assert r.status_code == 404
    assert r.json()["detail"]["code"] == "CHECKLIST_ITEM_NOT_FOUND"

    hidden = _item((await client.get("/api/v1/checklist", headers=student.headers)).json(),
                   "confirm-student-tax-slips")
    r = await client.patch(f"/api/v1/checklist/{hidden['id']}", json={"completed": True},
                           headers=other.headers)
    assert r.status_code == 404
    assert r.json()["detail"]["code"] == "CHECKLIST_ITEM_NOT_FOUND"


async def test_user_isolation(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    a, b = await make_user(), await make_user()
    item = _item((await client.get("/api/v1/checklist", headers=a.headers)).json(),
                 "gather-documents")
    await client.patch(f"/api/v1/checklist/{item['id']}",
                       json={"completed": True, "notes": "private"}, headers=a.headers)
    data_b = (await client.get("/api/v1/checklist", headers=b.headers)).json()
    b_item = _item(data_b, "gather-documents")
    assert b_item["completed"] is False and b_item["notes"] is None
    assert data_b["completed"] == 0
    data_a = (await client.get("/api/v1/checklist", headers=a.headers)).json()
    assert data_a["completed"] == 1


def test_percent_math() -> None:
    assert percent(0, 0) == 0
    assert percent(0, 4) == 0
    assert percent(1, 3) == 33
    assert percent(2, 3) == 67
    assert percent(1, 8) == 13  # 12.5 rounds half-up
    assert percent(4, 4) == 100


async def test_e2e_week1_journey(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    u = await make_user(newcomer_status="international_student")
    data = (await client.get("/api/v1/checklist", headers=u.headers)).json()
    week1 = _group(data, "WEEK_1")
    total = data["total"]
    assert week1["completed"] == 0

    for slug in ("apply-for-sin", "open-chequing-account"):
        r = await client.patch(f"/api/v1/checklist/{_item(data, slug)['id']}",
                               json={"completed": True}, headers=u.headers)
        assert r.status_code == 200 and r.json()["completed"] is True

    after = (await client.get("/api/v1/checklist", headers=u.headers)).json()
    w1 = _group(after, "WEEK_1")
    assert w1["completed"] == 2
    assert w1["total"] == 4 and w1["percent"] == 50
    assert after["completed"] == 2 and after["total"] == total
    assert after["overall_percent"] == percent(2, total) > 0
    assert _item(after, "apply-for-sin")["completed_at"] is not None
    assert _group(after, "PRE_ARRIVAL")["completed"] == 0
