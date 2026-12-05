from fastapi import APIRouter

from app.api.v1 import (
    admin,
    auth,
    billing,
    budget,
    checklist,
    credit,
    health,
    lessons,
    partners,
    privacy,
    profile,
    referrals,
    reports,
)

api_router = APIRouter()
for module in (health, auth, profile, checklist, lessons, credit, reports, budget, billing,
               referrals, partners, privacy, admin):
    api_router.include_router(module.router)
