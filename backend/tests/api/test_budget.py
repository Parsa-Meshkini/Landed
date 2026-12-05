import uuid

from httpx import AsyncClient

from app.db.base import utcnow
from tests.conftest import MakeUser

URL = "/api/v1/budget"


async def _add(client: AsyncClient, headers: dict, **body) -> dict:
    payload = {"month": "2026-09", "category": "RENT", "entry_type": "EXPENSE",
               "amount_cents": 100_00, **body}
    r = await client.post(URL, json=payload, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


async def test_budget_requires_auth(client: AsyncClient) -> None:
    assert (await client.get(URL)).status_code == 401
    assert (await client.post(URL, json={})).status_code == 401
    assert (await client.delete(f"{URL}/{uuid.uuid4()}")).status_code == 401


async def test_empty_month_defaults_to_current(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    data = (await client.get(URL, headers=u.headers)).json()
    assert data == {"month": utcnow().strftime("%Y-%m"), "income_cents": 0, "expense_cents": 0,
                    "net_cents": 0, "savings_rate": 0.0, "categories": [], "entries": []}


async def test_monthly_aggregation(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    h = u.headers
    await _add(client, h, category="INCOME", entry_type="INCOME", amount_cents=3000_00,
               label="Part-time job")
    await _add(client, h, category="RENT", amount_cents=1200_00)
    await _add(client, h, category="GROCERIES", amount_cents=300_00)
    await _add(client, h, category="GROCERIES", amount_cents=150_00)
    await _add(client, h, category="SAVINGS", entry_type="EXPENSE", amount_cents=200_00)
    last = await _add(client, h, category="PHONE", amount_cents=45_67)
    await _add(client, h, month="2026-10", category="RENT", amount_cents=999_00)  # other month

    data = (await client.get(URL, params={"month": "2026-09"}, headers=h)).json()
    assert data["month"] == "2026-09"
    assert data["income_cents"] == 3000_00
    assert data["expense_cents"] == 1200_00 + 450_00 + 200_00 + 45_67
    assert data["net_cents"] == 3000_00 - data["expense_cents"]
    assert data["savings_rate"] == round(data["net_cents"] / 3000_00, 4)
    cats = [(c["category"], c["entry_type"], c["total_cents"]) for c in data["categories"]]
    assert cats == [("INCOME", "INCOME", 3000_00), ("RENT", "EXPENSE", 1200_00),
                    ("GROCERIES", "EXPENSE", 450_00), ("SAVINGS", "EXPENSE", 200_00),
                    ("PHONE", "EXPENSE", 45_67)]
    assert len(data["entries"]) == 6
    assert data["entries"][0]["id"] == last["id"]  # newest first
    assert data["entries"][-1]["label"] == "Part-time job"


async def test_negative_net_savings_rate(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    await _add(client, u.headers, category="INCOME", entry_type="INCOME", amount_cents=300_00)
    await _add(client, u.headers, amount_cents=1200_00)
    data = (await client.get(URL, params={"month": "2026-09"}, headers=u.headers)).json()
    assert data["net_cents"] == -900_00 and data["savings_rate"] == -3.0


async def test_savings_income_allowed(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    e = await _add(client, u.headers, category="SAVINGS", entry_type="INCOME")
    assert e["category"] == "SAVINGS" and e["entry_type"] == "INCOME"


async def test_inconsistent_entries_rejected(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    for body in ({"category": "INCOME", "entry_type": "EXPENSE"},
                 {"category": "RENT", "entry_type": "INCOME"}):
        r = await client.post(URL, json={"month": "2026-09", "amount_cents": 100, **body},
                              headers=u.headers)
        assert r.status_code == 422 and r.json()["detail"]["code"] == "INVALID_BUDGET_ENTRY"


async def test_schema_validation(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    bad = [{"month": "2026-13", "category": "RENT", "entry_type": "EXPENSE", "amount_cents": 1},
           {"month": "2026-09", "category": "RENT", "entry_type": "EXPENSE", "amount_cents": 0},
           {"month": "2026-09", "category": "CARS", "entry_type": "EXPENSE", "amount_cents": 1}]
    for body in bad:
        r = await client.post(URL, json=body, headers=u.headers)
        assert r.status_code == 422 and r.json()["detail"]["code"] == "VALIDATION_ERROR"
    r = await client.get(URL, params={"month": "Sept"}, headers=u.headers)
    assert r.status_code == 422


async def test_delete_scoped_to_user(client: AsyncClient, make_user: MakeUser) -> None:
    a, b = await make_user(), await make_user()
    entry = await _add(client, a.headers)
    r = await client.delete(f"{URL}/{entry['id']}", headers=b.headers)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "BUDGET_ENTRY_NOT_FOUND"
    assert (await client.delete(f"{URL}/{entry['id']}", headers=a.headers)).status_code == 204
    data = (await client.get(URL, params={"month": "2026-09"}, headers=a.headers)).json()
    assert data["entries"] == []
    again = await client.delete(f"{URL}/{entry['id']}", headers=a.headers)
    assert again.status_code == 404


async def test_users_do_not_see_each_others_entries(
    client: AsyncClient, make_user: MakeUser
) -> None:
    a, b = await make_user(), await make_user()
    await _add(client, a.headers)
    data = (await client.get(URL, params={"month": "2026-09"}, headers=b.headers)).json()
    assert data["entries"] == [] and data["expense_cents"] == 0
