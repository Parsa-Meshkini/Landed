"""Domain enums shared by ORM models and Pydantic schemas."""

from enum import StrEnum


class Role(StrEnum):
    USER = "USER"
    ADMIN = "ADMIN"


class Locale(StrEnum):
    EN = "en"
    FA = "fa"
    FR = "fr"
    ZH = "zh"
    HI = "hi"
    ES = "es"


class NewcomerStatus(StrEnum):
    INTERNATIONAL_STUDENT = "international_student"
    PERMANENT_RESIDENT = "permanent_resident"
    WORK_PERMIT = "work_permit"
    NEWCOMER_FAMILY = "newcomer_family"
    PRE_ARRIVAL = "pre_arrival"


class ArrivalStage(StrEnum):
    BEFORE_ARRIVAL = "before_arrival"
    WEEK_1 = "week_1"
    MONTH_1_3 = "month_1_3"
    MONTH_3_12 = "month_3_12"
    YEAR_1_PLUS = "year_1_plus"


class SubscriptionTier(StrEnum):
    FREE = "FREE"
    PLUS = "PLUS"
    CAMPUS_PASS = "CAMPUS_PASS"


class SubscriptionStatus(StrEnum):
    ACTIVE = "ACTIVE"
    TRIALING = "TRIALING"
    CANCELED = "CANCELED"
    PAST_DUE = "PAST_DUE"


class ReferralStatus(StrEnum):
    PENDING = "PENDING"
    QUALIFIED = "QUALIFIED"
    REWARDED = "REWARDED"


class Milestone(StrEnum):
    PRE_ARRIVAL = "PRE_ARRIVAL"
    WEEK_1 = "WEEK_1"
    TERM_START = "TERM_START"
    APARTMENT_HUNT = "APARTMENT_HUNT"
    FIRST_TAX = "FIRST_TAX"


class CreditAccountType(StrEnum):
    PHONE_BILL = "PHONE_BILL"
    SECURED_LINE = "SECURED_LINE"


class PaymentStatus(StrEnum):
    ON_TIME = "ON_TIME"
    LATE = "LATE"
    PENDING = "PENDING"


class BudgetEntryType(StrEnum):
    INCOME = "INCOME"
    EXPENSE = "EXPENSE"


class PartnerCategory(StrEnum):
    BANK = "BANK"
    TELECOM = "TELECOM"
    LANDLORD = "LANDLORD"


class ReadinessTier(StrEnum):
    NO_FILE = "NO_FILE"
    THIN_FILE = "THIN_FILE"
    BUILDING = "BUILDING"
    CREDIT_READY = "CREDIT_READY"
