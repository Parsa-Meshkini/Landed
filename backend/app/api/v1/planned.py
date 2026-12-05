"""Contract-first stubs for endpoints not built yet.

Every route here has its final path, method, request body and response model so that
`contracts/openapi.json` is complete and the frontend can generate types today. Each
returns 501 NOT_IMPLEMENTED until its task lands; the implementing task deletes the stub
from this file and registers the real router in `router.py`.
"""

import uuid

from fastapi import APIRouter, Depends, Path, Query, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.core.errors import AppError
from app.schemas.admin import AdminKpis
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserPublic
from app.schemas.billing import (
    CampusPassRedeemRequest,
    CampusPassRedeemResponse,
    CheckoutResponse,
    PortalResponse,
    WebhookAck,
)
from app.schemas.budget import BudgetEntryCreate, BudgetEntryOut, BudgetSummary
from app.schemas.checklist import ChecklistItemOut, ChecklistItemUpdate, ChecklistResponse
from app.schemas.common import ErrorResponse, YearMonth
from app.schemas.credit import (
    CreditAccountCreate,
    CreditAccountOut,
    CreditAccountUpdate,
    CreditOverview,
    CreditPaymentCreate,
    CreditPaymentOut,
)
from app.schemas.lessons import LessonDetail, LessonListResponse, QuizResult, QuizSubmitRequest
from app.schemas.partners import PartnerClickResponse, PartnerListResponse
from app.schemas.privacy import ConsentOut, ConsentUpdate, PrivacyExport
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.schemas.referrals import ReferralSummary
from app.schemas.reports import (
    LandlordReportCreate,
    LandlordReportList,
    LandlordReportOut,
    ReportVerifyResponse,
)

Auth = HTTPAuthorizationCredentials | None

_ERR = {"model": ErrorResponse}
AUTHED = {401: _ERR, 501: _ERR}
PUBLIC = {501: _ERR}


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )


router = APIRouter()

# ---------------------------------------------------------------- Auth (K-1.1)
auth = APIRouter(prefix="/auth", tags=["auth"])


@auth.post("/register", response_model=TokenResponse, status_code=201,
           responses={409: _ERR, 429: _ERR, **PUBLIC})
async def register(body: RegisterRequest, response: Response) -> TokenResponse:
    raise _todo("K-1.1")


@auth.post("/login", response_model=TokenResponse, responses={401: _ERR, 429: _ERR, **PUBLIC})
async def login(body: LoginRequest, response: Response) -> TokenResponse:
    raise _todo("K-1.1")


@auth.post("/refresh", response_model=TokenResponse, responses={401: _ERR, **PUBLIC},
           description="Uses the HttpOnly `refresh_token` cookie; rotates it.")
async def refresh(request: Request, response: Response) -> TokenResponse:
    raise _todo("K-1.1")


@auth.post("/logout", status_code=204, responses=PUBLIC)
async def logout(response: Response) -> None:
    raise _todo("K-1.1")


@auth.get("/me", response_model=UserPublic, responses=AUTHED)
async def me(_: Auth = Depends(bearer_scheme)) -> UserPublic:
    raise _todo("K-1.1")


# ---------------------------------------------------------------- Profile (K-1.2)
profile = APIRouter(prefix="/profile", tags=["profile"])


@profile.get("", response_model=ProfileResponse, responses=AUTHED)
async def get_profile(_: Auth = Depends(bearer_scheme)) -> ProfileResponse:
    raise _todo("K-1.2")


@profile.patch("", response_model=ProfileResponse, responses={404: _ERR, 409: _ERR, **AUTHED})
async def update_profile(body: ProfileUpdate, _: Auth = Depends(bearer_scheme)) -> ProfileResponse:
    raise _todo("K-1.2")


# ---------------------------------------------------------------- Checklist (K-2.1)
checklist = APIRouter(prefix="/checklist", tags=["checklist"])


@checklist.get("", response_model=ChecklistResponse, responses=AUTHED)
async def get_checklist(_: Auth = Depends(bearer_scheme)) -> ChecklistResponse:
    raise _todo("K-2.1")


@checklist.patch("/{item_id}", response_model=ChecklistItemOut, responses={404: _ERR, **AUTHED})
async def update_checklist_item(
    item_id: uuid.UUID, body: ChecklistItemUpdate, _: Auth = Depends(bearer_scheme)
) -> ChecklistItemOut:
    raise _todo("K-2.1")


# ---------------------------------------------------------------- Lessons (K-2.2)
lessons = APIRouter(prefix="/lessons", tags=["lessons"])


@lessons.get("", response_model=LessonListResponse, responses=AUTHED)
async def list_lessons(_: Auth = Depends(bearer_scheme)) -> LessonListResponse:
    raise _todo("K-2.2")


@lessons.get("/{slug}", response_model=LessonDetail, responses={404: _ERR, **AUTHED})
async def get_lesson(slug: str, _: Auth = Depends(bearer_scheme)) -> LessonDetail:
    raise _todo("K-2.2")


@lessons.post("/{slug}/quiz", response_model=QuizResult, responses={404: _ERR, **AUTHED})
async def submit_quiz(
    slug: str, body: QuizSubmitRequest, _: Auth = Depends(bearer_scheme)
) -> QuizResult:
    raise _todo("K-2.2")


# ---------------------------------------------------------------- Credit (K-3.2)
credit = APIRouter(prefix="/credit", tags=["credit"])
PLUS_ONLY = {403: _ERR, **AUTHED}


@credit.get("/overview", response_model=CreditOverview, responses=AUTHED,
            description="Free users receive `preview: true` with sample data.")
async def credit_overview(_: Auth = Depends(bearer_scheme)) -> CreditOverview:
    raise _todo("K-3.2")


@credit.post("/accounts", response_model=CreditAccountOut, status_code=201, responses=PLUS_ONLY)
async def create_credit_account(
    body: CreditAccountCreate, _: Auth = Depends(bearer_scheme)
) -> CreditAccountOut:
    raise _todo("K-3.2")


@credit.patch("/accounts/{account_id}", response_model=CreditAccountOut,
              responses={404: _ERR, **PLUS_ONLY})
async def update_credit_account(
    account_id: uuid.UUID, body: CreditAccountUpdate, _: Auth = Depends(bearer_scheme)
) -> CreditAccountOut:
    raise _todo("K-3.2")


@credit.post("/payments", response_model=CreditPaymentOut, status_code=201,
             responses={404: _ERR, 409: _ERR, **PLUS_ONLY})
async def log_credit_payment(
    body: CreditPaymentCreate, _: Auth = Depends(bearer_scheme)
) -> CreditPaymentOut:
    raise _todo("K-3.2")


# ---------------------------------------------------------------- Reports (K-3.3)
reports = APIRouter(prefix="/reports", tags=["reports"])


@reports.get("/landlord", response_model=LandlordReportList, responses=PLUS_ONLY)
async def list_reports(_: Auth = Depends(bearer_scheme)) -> LandlordReportList:
    raise _todo("K-3.3")


@reports.post("/landlord", response_model=LandlordReportOut, status_code=201,
              responses=PLUS_ONLY)
async def create_report(
    body: LandlordReportCreate, _: Auth = Depends(bearer_scheme)
) -> LandlordReportOut:
    raise _todo("K-3.3")


@reports.get("/landlord/{report_id}/pdf", response_class=Response,
             responses={200: {"content": {"application/pdf": {}}}, 404: _ERR, **PLUS_ONLY})
async def report_pdf(report_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> Response:
    raise _todo("K-3.3")


@reports.delete("/landlord/{report_id}", status_code=204, responses={404: _ERR, **PLUS_ONLY},
                description="Revokes the public verification link.")
async def revoke_report(report_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-3.3")


@reports.get("/verify/{token}", response_model=ReportVerifyResponse,
             responses={404: _ERR, **PUBLIC})
async def verify_report(token: str = Path(max_length=64)) -> ReportVerifyResponse:
    raise _todo("K-3.3")


# ---------------------------------------------------------------- Budget (K-4.1)
budget = APIRouter(prefix="/budget", tags=["budget"])


@budget.get("", response_model=BudgetSummary, responses=AUTHED)
async def get_budget(
    month: YearMonth | None = Query(None, description="Defaults to the current month"),
    _: Auth = Depends(bearer_scheme),
) -> BudgetSummary:
    raise _todo("K-4.1")


@budget.post("", response_model=BudgetEntryOut, status_code=201, responses=AUTHED)
async def add_budget_entry(
    body: BudgetEntryCreate, _: Auth = Depends(bearer_scheme)
) -> BudgetEntryOut:
    raise _todo("K-4.1")


@budget.delete("/{entry_id}", status_code=204, responses={404: _ERR, **AUTHED})
async def delete_budget_entry(entry_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-4.1")


# ---------------------------------------------------------------- Billing (K-4.2 / K-4.3)
billing = APIRouter(prefix="/billing", tags=["billing"])


@billing.post("/checkout", response_model=CheckoutResponse, responses={409: _ERR, **AUTHED})
async def checkout(_: Auth = Depends(bearer_scheme)) -> CheckoutResponse:
    raise _todo("K-4.2")


@billing.post("/portal", response_model=PortalResponse, responses={404: _ERR, **AUTHED})
async def portal(_: Auth = Depends(bearer_scheme)) -> PortalResponse:
    raise _todo("K-4.2")


@billing.post("/webhook", response_model=WebhookAck, responses={400: _ERR, **PUBLIC},
              description="Stripe webhook; verified via the `stripe-signature` header.")
async def webhook(request: Request) -> WebhookAck:
    raise _todo("K-4.2")


@billing.post("/campus-pass", response_model=CampusPassRedeemResponse,
              responses={404: _ERR, 409: _ERR, 429: _ERR, **AUTHED})
async def redeem_campus_pass(
    body: CampusPassRedeemRequest, _: Auth = Depends(bearer_scheme)
) -> CampusPassRedeemResponse:
    raise _todo("K-4.3")


# ---------------------------------------------------------------- Referrals (K-4.3)
referrals = APIRouter(prefix="/referrals", tags=["referrals"])


@referrals.get("", response_model=ReferralSummary, responses=AUTHED)
async def get_referrals(_: Auth = Depends(bearer_scheme)) -> ReferralSummary:
    raise _todo("K-4.3")


# ---------------------------------------------------------------- Partners (K-5.1)
partners = APIRouter(prefix="/partners", tags=["partners"])


@partners.get("", response_model=PartnerListResponse, responses=AUTHED)
async def list_partners(_: Auth = Depends(bearer_scheme)) -> PartnerListResponse:
    raise _todo("K-5.1")


@partners.post("/{offer_id}/click", response_model=PartnerClickResponse,
               responses={404: _ERR, **AUTHED})
async def partner_click(
    offer_id: uuid.UUID, _: Auth = Depends(bearer_scheme)
) -> PartnerClickResponse:
    raise _todo("K-5.1")


# ---------------------------------------------------------------- Privacy (K-5.3)
privacy = APIRouter(prefix="/privacy", tags=["privacy"])


@privacy.get("/consents", response_model=ConsentOut, responses=AUTHED)
async def get_consents(_: Auth = Depends(bearer_scheme)) -> ConsentOut:
    raise _todo("K-5.3")


@privacy.patch("/consents", response_model=ConsentOut, responses=AUTHED)
async def update_consents(body: ConsentUpdate, _: Auth = Depends(bearer_scheme)) -> ConsentOut:
    raise _todo("K-5.3")


@privacy.get("/export", response_model=PrivacyExport, responses=AUTHED)
async def export_data(_: Auth = Depends(bearer_scheme)) -> PrivacyExport:
    raise _todo("K-5.3")


@privacy.delete("/account", status_code=204, responses=AUTHED,
                description="Deletes/anonymizes all PII and clears the refresh cookie.")
async def delete_account(response: Response, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-5.3")


# ---------------------------------------------------------------- Admin (K-5.2)
admin = APIRouter(prefix="/admin", tags=["admin"])


@admin.get("/kpis", response_model=AdminKpis, responses={403: _ERR, **AUTHED})
async def admin_kpis(_: Auth = Depends(bearer_scheme)) -> AdminKpis:
    raise _todo("K-5.2")


for _r in (auth, profile, checklist, lessons, credit, reports, budget, billing, referrals,
           partners, privacy, admin):
    router.include_router(_r)
