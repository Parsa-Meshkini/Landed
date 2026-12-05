"""Landed FastAPI application entrypoint: `uvicorn app.main:app`."""

from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.routing import APIRoute

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import register_error_handlers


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


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Land, then build credit. Money & credit starter API for newcomers to Canada.",
        openapi_url=f"{settings.api_v1_prefix}/openapi.json",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        generate_unique_id_function=_operation_id,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    register_error_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)
    _install_openapi(app)
    return app


app = create_app()
