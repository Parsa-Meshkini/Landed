"""ORM models — importing this package registers all 15 tables on Base.metadata."""

from app.models.billing import CampusCode, Referral, Subscription
from app.models.content import ChecklistItem, Lesson, UserChecklistProgress, UserLessonProgress
from app.models.credit import CreditAccount, CreditPayment, LandlordReport
from app.models.finance import BudgetEntry
from app.models.partners import PartnerClick, PartnerOffer
from app.models.privacy import ConsentPreference
from app.models.user import User

__all__ = [
    "BudgetEntry",
    "CampusCode",
    "ChecklistItem",
    "ConsentPreference",
    "CreditAccount",
    "CreditPayment",
    "LandlordReport",
    "Lesson",
    "PartnerClick",
    "PartnerOffer",
    "Referral",
    "Subscription",
    "User",
    "UserChecklistProgress",
    "UserLessonProgress",
]
