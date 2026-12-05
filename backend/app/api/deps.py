"""Shared API dependencies."""

from fastapi.security import HTTPBearer

# Declares the bearer scheme in OpenAPI. Real `get_current_user` arrives in K-1.1.
bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token")
