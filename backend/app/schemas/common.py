"""Shared schema primitives."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

# Calendar month, e.g. "2026-09".
YearMonth = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", examples=["2026-09"])]


class APIModel(BaseModel):
    """Base for all DTOs: reads from ORM objects."""

    model_config = ConfigDict(from_attributes=True)


class ErrorDetail(BaseModel):
    code: str = Field(examples=["NOT_FOUND"])
    message: str = Field(examples=["Resource not found"])


class ErrorResponse(BaseModel):
    """Standard error shape returned by every endpoint."""

    detail: ErrorDetail
