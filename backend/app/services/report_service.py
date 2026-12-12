"""Landlord Credit Progress Report (K-3.3): frozen snapshots, ReportLab PDF, public verify."""

import io
import secrets
import uuid
from datetime import datetime, timedelta
from xml.sax.saxutils import escape

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.base import utcnow
from app.models import CreditPayment, LandlordReport, User
from app.models.enums import PaymentStatus, ReadinessTier
from app.schemas.reports import (
    LandlordReportOut,
    ReportAccountLine,
    ReportSnapshot,
    ReportStatus,
    ReportVerifyResponse,
)
from app.services import credit_service
from app.services.codes import random_code
from app.services.plans import _aware

TIER_LABELS = {
    ReadinessTier.NO_FILE: "No File",
    ReadinessTier.THIN_FILE: "Thin File",
    ReadinessTier.BUILDING: "Building",
    ReadinessTier.CREDIT_READY: "Credit-Ready",
}


def _not_found() -> AppError:
    return AppError(status.HTTP_404_NOT_FOUND, "REPORT_NOT_FOUND", "Report not found")


def new_verification_id() -> str:
    return f"LND-{random_code(4)}-{random_code(4)}"


def verify_url(token: str) -> str:
    return f"{get_settings().frontend_url.rstrip('/')}/verify/{token}"


def report_status(report: LandlordReport, now: datetime | None = None) -> ReportStatus:
    if report.revoked_at is not None:
        return "REVOKED"
    if _aware(report.expires_at) <= (now or utcnow()):
        return "EXPIRED"
    return "ACTIVE"


def snapshot_of(report: LandlordReport) -> ReportSnapshot:
    return ReportSnapshot.model_validate(report.snapshot_json)


def report_out(report: LandlordReport) -> LandlordReportOut:
    return LandlordReportOut(
        id=report.id,
        verify_token=report.verify_token,
        verify_url=verify_url(report.verify_token),
        status=report_status(report),
        created_at=_aware(report.created_at),
        expires_at=_aware(report.expires_at),
        revoked_at=_aware(report.revoked_at),
        snapshot=snapshot_of(report),
    )


# --------------------------------------------------------------------------- CRUD
async def build_snapshot(db: AsyncSession, user: User, now: datetime) -> ReportSnapshot:
    accounts, payments = await credit_service.load_history(db, user)
    result = credit_service.evaluate(accounts, payments, now.date())
    by_account: dict[uuid.UUID, list[CreditPayment]] = {}
    for p in payments:
        if p.status in (PaymentStatus.ON_TIME, PaymentStatus.LATE):
            by_account.setdefault(p.credit_account_id, []).append(p)
    lines = [
        ReportAccountLine(
            type=a.type,
            provider_name=a.provider_name,
            months_reported=len({p.period_month for p in by_account.get(a.id, [])}),
            months_on_time=len({p.period_month for p in by_account.get(a.id, [])
                                if p.status == PaymentStatus.ON_TIME}),
        )
        for a in accounts
        if a.id in by_account or a.active
    ]
    return ReportSnapshot(
        full_name=user.name,
        generated_at=now,
        verification_id=new_verification_id(),
        readiness_tier=result.tier,
        months_on_time=result.on_time_months,
        total_payments=result.total_payments,
        on_time_rate=result.on_time_rate,
        accounts=lines,
        on_time_streak_months=result.on_time_streak_months,
    )


async def create_report(db: AsyncSession, user: User, expires_in_days: int) -> LandlordReportOut:
    now = utcnow()
    snapshot = await build_snapshot(db, user, now)
    report = LandlordReport(
        user_id=user.id,
        verify_token=secrets.token_urlsafe(32),
        snapshot_json=snapshot.model_dump(mode="json"),
        expires_at=now + timedelta(days=expires_in_days),
        created_at=now,
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return report_out(report)


async def list_reports(db: AsyncSession, user: User) -> list[LandlordReportOut]:
    rows = await db.scalars(
        select(LandlordReport).where(LandlordReport.user_id == user.id)
        .order_by(LandlordReport.created_at.desc())
    )
    return [report_out(r) for r in rows]


async def get_report(db: AsyncSession, user: User, report_id: uuid.UUID) -> LandlordReport:
    report = await db.get(LandlordReport, report_id)
    if report is None or report.user_id != user.id:
        raise _not_found()
    return report


async def revoke_report(db: AsyncSession, user: User, report_id: uuid.UUID) -> None:
    report = await get_report(db, user, report_id)
    if report.revoked_at is None:  # idempotent: keep the first revocation time
        report.revoked_at = utcnow()
        await db.commit()


async def verify(db: AsyncSession, token: str) -> ReportVerifyResponse:
    report = await db.scalar(select(LandlordReport).where(LandlordReport.verify_token == token))
    if report is None:
        raise _not_found()
    snapshot = snapshot_of(report)
    state = report_status(report)
    return ReportVerifyResponse(
        status="VALID" if state == "ACTIVE" else state,
        verification_id=snapshot.verification_id,
        expires_at=_aware(report.expires_at),
        snapshot=snapshot if state == "ACTIVE" else None,
    )


# --------------------------------------------------------------------------- PDF
def pdf_filename(report: LandlordReport) -> str:
    return f"landed-landlord-report-{snapshot_of(report).verification_id}.pdf"


def render_pdf(report: LandlordReport) -> bytes:
    """Render the frozen snapshot as a one-page Letter PDF with ReportLab."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import inch
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    snap = snapshot_of(report)
    url = verify_url(report.verify_token)
    brand = colors.HexColor("#0F766E")

    styles = getSampleStyleSheet()
    title = ParagraphStyle("LandedTitle", parent=styles["Title"], textColor=brand, fontSize=20)
    body = styles["BodyText"]
    small = ParagraphStyle("Small", parent=body, fontSize=8, textColor=colors.HexColor("#555555"))
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=brand)

    def fmt(dt: datetime) -> str:
        return (_aware(dt) or dt).strftime("%B %d, %Y %H:%M UTC")

    badge = Table(
        [[Paragraph(f"<b>Landed Readiness: {escape(TIER_LABELS[snap.readiness_tier])}</b>",
                    ParagraphStyle("Badge", parent=body, textColor=colors.white, fontSize=12))]],
        colWidths=[3.2 * inch],
    )
    badge.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), brand),
        ("BOX", (0, 0), (-1, -1), 0, brand),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    summary = Table(
        [
            ["Months of on-time payments", str(snap.months_on_time)],
            ["Current on-time streak", f"{snap.on_time_streak_months} months"],
            ["Total payments logged", str(snap.total_payments)],
            ["Payment reliability", f"{snap.on_time_rate * 100:.0f}% on time"],
        ],
        colWidths=[3.2 * inch, 2.8 * inch],
    )
    grid = TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ])
    summary.setStyle(grid)

    account_rows = [["Account", "Provider", "Months logged", "Months on time"]] + [
        [line.type.value.replace("_", " ").title(), line.provider_name,
         str(line.months_reported), str(line.months_on_time)]
        for line in snap.accounts
    ]
    if len(account_rows) == 1:
        account_rows.append(["—", "No accounts tracked", "0", "0"])
    accounts = Table(account_rows, colWidths=[1.6 * inch, 1.8 * inch, 1.3 * inch, 1.3 * inch])
    accounts.setStyle(TableStyle([
        *grid.getCommands(),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (0, -1), "Helvetica"),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E6F4F1")),
    ]))

    story = [
        Paragraph("Landlord Credit Progress Report", title),
        Spacer(1, 6),
        Paragraph(f"<b>Tenant applicant:</b> {escape(snap.full_name)}", body),
        Spacer(1, 10),
        badge,
        Spacer(1, 14),
        Paragraph("Payment summary", h2),
        summary,
        Spacer(1, 12),
        Paragraph("Tracked accounts", h2),
        accounts,
        Spacer(1, 16),
        Paragraph("Verification", h2),
        Paragraph(f"<b>Verification ID:</b> {escape(snap.verification_id)}", body),
        Paragraph(f"<b>Verify online:</b> <link href='{escape(url)}'>{escape(url)}</link>", body),
        Paragraph(f"<b>Generated:</b> {fmt(snap.generated_at)}", body),
        Paragraph(f"<b>Link expires:</b> {fmt(report.expires_at)}", body),
        Spacer(1, 16),
        Paragraph(
            "Payments are logged by the applicant in Landed. They are not verified with the "
            "provider and are not reported to a credit bureau. Figures are an estimate of "
            "credit-building progress, not an official credit report or score.", small),
    ]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=letter, title="Landlord Credit Progress Report",
        author="Landed", subject=f"Verification {snap.verification_id}",
        leftMargin=0.8 * inch, rightMargin=0.8 * inch, topMargin=0.8 * inch,
        bottomMargin=0.8 * inch,
    )
    doc.build(story)
    return buf.getvalue()
