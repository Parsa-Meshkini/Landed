from fastapi import APIRouter

from app.api.v1 import health, planned

api_router = APIRouter()
api_router.include_router(health.router)
# Contract stubs (501) — each task replaces its section with a real router.
api_router.include_router(planned.router)
