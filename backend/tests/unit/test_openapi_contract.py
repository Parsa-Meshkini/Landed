import json

from app.scripts.export_openapi import CONTRACT_PATH, render

PLANNED = {
    ("get", "/api/v1/health"),
    ("post", "/api/v1/auth/register"), ("post", "/api/v1/auth/login"),
    ("post", "/api/v1/auth/refresh"), ("post", "/api/v1/auth/logout"),
    ("get", "/api/v1/auth/me"), ("post", "/api/v1/auth/change-password"),
    ("post", "/api/v1/auth/change-email"), ("post", "/api/v1/auth/email/confirm"),
    ("post", "/api/v1/auth/password/forgot"), ("post", "/api/v1/auth/password/reset"),
    ("get", "/api/v1/profile"), ("patch", "/api/v1/profile"),
    ("get", "/api/v1/checklist"), ("patch", "/api/v1/checklist/{item_id}"),
    ("get", "/api/v1/lessons"), ("get", "/api/v1/lessons/{slug}"),
    ("post", "/api/v1/lessons/{slug}/quiz"),
    ("get", "/api/v1/credit/overview"), ("post", "/api/v1/credit/accounts"),
    ("patch", "/api/v1/credit/accounts/{account_id}"), ("post", "/api/v1/credit/payments"),
    ("get", "/api/v1/reports/landlord"), ("post", "/api/v1/reports/landlord"),
    ("get", "/api/v1/reports/landlord/{report_id}/pdf"),
    ("delete", "/api/v1/reports/landlord/{report_id}"),
    ("get", "/api/v1/reports/verify/{token}"),
    ("get", "/api/v1/budget"), ("post", "/api/v1/budget"),
    ("delete", "/api/v1/budget/{entry_id}"),
    ("post", "/api/v1/billing/checkout"), ("post", "/api/v1/billing/portal"),
    ("post", "/api/v1/billing/webhook"), ("post", "/api/v1/billing/campus-pass"),
    ("get", "/api/v1/referrals"),
    ("get", "/api/v1/partners"), ("post", "/api/v1/partners/{offer_id}/click"),
    ("get", "/api/v1/privacy/consents"), ("patch", "/api/v1/privacy/consents"),
    ("get", "/api/v1/privacy/export"), ("delete", "/api/v1/privacy/account"),
    ("get", "/api/v1/admin/kpis"),
}


def test_contract_covers_every_planned_endpoint() -> None:
    spec = json.loads(render())
    actual = {(m, p) for p, ops in spec["paths"].items() for m in ops}
    assert actual == PLANNED


def test_operation_ids_unique() -> None:
    spec = json.loads(render())
    ids = [op["operationId"] for ops in spec["paths"].values() for op in ops.values()]
    assert len(ids) == len(set(ids))


def test_committed_contract_is_up_to_date() -> None:
    assert CONTRACT_PATH.read_text(encoding="utf-8") == render(), (
        "Run: python -m app.scripts.export_openapi"
    )
