from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import AsyncEngine

from app.db.base import Base

EXPECTED_TABLES = {
    "users", "subscriptions", "campus_codes", "referrals", "checklist_items",
    "user_checklist_progress", "lessons", "user_lesson_progress", "credit_accounts",
    "credit_payments", "landlord_reports", "budget_entries", "partner_offers",
    "partner_clicks", "consent_preferences", "stripe_cancellations",
}


def test_metadata_has_exactly_the_16_planned_tables() -> None:
    assert set(Base.metadata.tables) == EXPECTED_TABLES


def test_no_sin_column_anywhere() -> None:
    """Zero-SIN-storage rule (PIPEDA)."""
    for table in Base.metadata.tables.values():
        for column in table.columns:
            assert "sin" not in column.name.lower().split("_"), f"{table.name}.{column.name}"


async def test_schema_creates_on_database(engine: AsyncEngine) -> None:
    async with engine.connect() as conn:
        names = await conn.run_sync(lambda c: set(inspect(c).get_table_names()))
    assert names >= EXPECTED_TABLES
