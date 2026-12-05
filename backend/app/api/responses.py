"""Reusable OpenAPI `responses=` maps for the standard error shape."""

from typing import Any

from app.schemas.common import ErrorResponse

ERR: dict[str, Any] = {"model": ErrorResponse}
PUBLIC: dict[int | str, dict[str, Any]] = {}
AUTHED: dict[int | str, dict[str, Any]] = {401: ERR}
PLUS_ONLY: dict[int | str, dict[str, Any]] = {401: ERR, 403: ERR}
ADMIN_ONLY: dict[int | str, dict[str, Any]] = {401: ERR, 403: ERR}
