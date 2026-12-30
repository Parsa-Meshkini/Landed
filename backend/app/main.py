"""Landed FastAPI application entrypoint: `uvicorn app.main:app`."""

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.routing import APIRoute

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging, install_request_context
from app.db.session import SessionLocal
from app.services import cancellation_service


def _operation_id(route: APIRoute) -> str:
    """Stable, readable operationIds for frontend codegen, e.g. `auth_login`."""
    return f"{route.tags[0]}_{route.name}" if route.tags else route.name


def _install_openapi(app: FastAPI) -> None:
    """Document our real 422 body (see app.core.errors) instead of FastAPI's default."""

    def custom_openapi() -> dict[str, Any]:
        if app.openapi_schema:
            return app.openapi_schema
        schema = get_openapi(
            title=app.title, version=app.version, description=app.description, routes=app.routes
        )
        comps = schema.get("components", {}).get("schemas", {})
        if "HTTPValidationError" in comps:
            comps["ValidationError"] = {
                "title": "ValidationError",
                "type": "object",
                "required": ["loc", "msg", "type"],
                "properties": {
                    "loc": {"type": "array", "items": {"anyOf": [{"type": "string"},
                                                                 {"type": "integer"}]}},
                    "msg": {"type": "string"},
                    "type": {"type": "string"},
                },
            }
            comps["HTTPValidationError"] = {
                "title": "HTTPValidationError",
                "type": "object",
                "required": ["detail"],
                "properties": {
                    "detail": {
                        "type": "object",
                        "required": ["code", "message", "errors"],
                        "properties": {
                            "code": {"type": "string", "const": "VALIDATION_ERROR"},
                            "message": {"type": "string"},
                            "errors": {"type": "array",
                                       "items": {"$ref": "#/components/schemas/ValidationError"}},
                        },
                    }
                },
            }
        app.openapi_schema = schema
        return schema

    app.openapi = custom_openapi  # type: ignore[method-assign]


def _install_security_headers(app: FastAPI, hsts: bool) -> None:
    @app.middleware("http")
    async def _headers(request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        if hsts:
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=63072000; includeSubDomains"
            )
        return response


@asynccontextmanager
async def _lifespan(_: FastAPI) -> AsyncIterator[None]:
    retries = asyncio.create_task(cancellation_service.run_retries(SessionLocal))
    yield
    retries.cancel()
    with suppress(asyncio.CancelledError):
        await retries


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings)
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Land, then build credit. Money & credit starter API for newcomers to Canada.",
        openapi_url=f"{settings.api_v1_prefix}/openapi.json",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        generate_unique_id_function=_operation_id,
        lifespan=_lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    _install_security_headers(app, hsts=settings.is_production)
    install_request_context(app)  # outermost: request id covers everything below
    register_error_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)
    _install_openapi(app)
    return app


app = create_app()
