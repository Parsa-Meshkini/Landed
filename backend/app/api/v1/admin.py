"""Admin KPI analytics (K-5.2)."""

from fastapi import APIRouter

from app.api.deps import DB, AdminUser
from app.api.responses import ADMIN_ONLY
from app.schemas.admin import AdminKpis
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/kpis", response_model=AdminKpis, responses=ADMIN_ONLY)
async def admin_kpis(user: AdminUser, db: DB) -> AdminKpis:
    """Group 9 Year-1 SMART KPIs (ADMIN only, `FORBIDDEN` 403 otherwise)."""
    return await admin_service.compute_kpis(db)
