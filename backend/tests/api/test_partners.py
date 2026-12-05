import uuid

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ConsentPreference, PartnerClick, PartnerOffer
from app.models.enums import PartnerCategory
from tests.conftest import MakeUser


async def _offers(db: AsyncSession) -> dict[str, PartnerOffer]:
    rows = [
        PartnerOffer(name="Zeta Bank", category=PartnerCategory.BANK, tagline_key="p.zeta",
                     cta_url="https://example.com/zeta", featured=True),
        PartnerOffer(name="Alpha Bank", category=PartnerCategory.BANK, tagline_key="p.alpha",
                     cta_url="https://example.com/alpha"),
        PartnerOffer(name="Beta Mobile", category=PartnerCategory.TELECOM, tagline_key="p.beta",
                     cta_url="https://example.com/beta"),
        PartnerOffer(name="Gone Homes", category=PartnerCategory.LANDLORD, tagline_key="p.gone",
                     cta_url="https://example.com/gone", active=False),
    ]
    db.add_all(rows)
    await db.commit()
    return {o.name: o for o in rows}


async def _set_consent(db: AsyncSession, user_id: uuid.UUID, **fields: bool) -> None:
    consent = await db.scalar(
        select(ConsentPreference).where(ConsentPreference.user_id == user_id)
    )
    for k, v in fields.items():
        setattr(consent, k, v)
    await db.commit()


async def test_partners_require_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/partners")).status_code == 401
    r = await client.post(f"/api/v1/partners/{uuid.uuid4()}/click")
    assert r.status_code == 401


async def test_list_active_featured_first(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    await _offers(db)
    u = await make_user()
    r = await client.get("/api/v1/partners", headers=u.headers)
    assert r.status_code == 200, r.text
    offers = r.json()["offers"]
    assert [o["name"] for o in offers] == ["Zeta Bank", "Alpha Bank", "Beta Mobile"]
    assert all(o["sponsored"] is True for o in offers)
    assert "Gone Homes" not in {o["name"] for o in offers}


async def test_category_filter(client: AsyncClient, make_user: MakeUser, db: AsyncSession) -> None:
    await _offers(db)
    u = await make_user()
    r = await client.get("/api/v1/partners", params={"category": "TELECOM"}, headers=u.headers)
    assert [o["name"] for o in r.json()["offers"]] == ["Beta Mobile"]
    r = await client.get("/api/v1/partners", params={"category": "LANDLORD"}, headers=u.headers)
    assert r.json()["offers"] == []  # only offer is inactive
    bad = await client.get("/api/v1/partners", params={"category": "CRYPTO"}, headers=u.headers)
    assert bad.status_code == 422


async def test_click_unknown_or_inactive_is_404(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    offers = await _offers(db)
    u = await make_user()
    for oid in (uuid.uuid4(), offers["Gone Homes"].id):
        r = await client.post(f"/api/v1/partners/{oid}/click", headers=u.headers)
        assert r.status_code == 404 and r.json()["detail"]["code"] == "PARTNER_NOT_FOUND"
    assert (await db.scalars(select(PartnerClick))).all() == []


async def test_click_without_consent_is_anonymous(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    offers = await _offers(db)
    u = await make_user()  # default consents: all analytics/partner opt-ins false
    r = await client.post(f"/api/v1/partners/{offers['Alpha Bank'].id}/click", headers=u.headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["redirect_url"] == "https://example.com/alpha"
    click = await db.get(PartnerClick, uuid.UUID(body["click_id"]))
    assert click is not None and click.user_id is None
    assert click.offer_id == offers["Alpha Bank"].id


async def test_click_with_consent_is_attributed(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    offers = await _offers(db)
    analytics, partner = await make_user(), await make_user()
    await _set_consent(db, analytics.user.id, analytics_opt_in=True)
    await _set_consent(db, partner.user.id, partner_offers_opt_in=True)
    for u in (analytics, partner):
        r = await client.post(f"/api/v1/partners/{offers['Zeta Bank'].id}/click",
                              headers=u.headers)
        click = await db.get(PartnerClick, uuid.UUID(r.json()["click_id"]))
        assert click.user_id == u.user.id


async def test_click_without_consent_row_is_anonymous(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    offers = await _offers(db)
    u = await make_user()
    consent = await db.scalar(
        select(ConsentPreference).where(ConsentPreference.user_id == u.user.id)
    )
    await db.delete(consent)
    await db.commit()
    r = await client.post(f"/api/v1/partners/{offers['Beta Mobile'].id}/click", headers=u.headers)
    click = await db.get(PartnerClick, uuid.UUID(r.json()["click_id"]))
    assert click.user_id is None
