"""Static seed content. Database rows store i18n *keys*; English source text lives here and is
exported to `contracts/i18n/content.en.json` for the frontend translators.

Never ask for or store a SIN — items only explain how to get one.
"""

from app.models.enums import Milestone, NewcomerStatus, PartnerCategory

S = NewcomerStatus
STUDENT = [S.INTERNATIONAL_STUDENT.value]
WORKERS_FAMILIES = [S.PERMANENT_RESIDENT.value, S.WORK_PERMIT.value, S.NEWCOMER_FAMILY.value]

# --------------------------------------------------------------------------- checklist
# (slug, milestone, est_minutes, linked_lesson_slug, target_statuses, title, desc, why)
CHECKLIST: list[tuple[str, Milestone, int, str | None, list[str], str, str, str | None]] = [
    ("gather-documents", Milestone.PRE_ARRIVAL, 30, None, [],
     "Gather your key documents",
     "Passport, study or work permit, letter of acceptance or job offer, proof of funds, and "
     "certified translations. Keep digital copies in a secure folder.",
     "Every later step — SIN, bank account, lease — asks for these documents first."),
    ("research-transit-housing", Milestone.PRE_ARRIVAL, 45, "renting-in-ontario", [],
     "Research GTA transit and housing",
     "Compare neighbourhoods by commute time on TTC, GO Transit and regional transit, and "
     "typical rent ranges.",
     "Knowing realistic rents protects you from scams and rushed decisions after landing."),
    ("learn-sin-banking-basics", Milestone.PRE_ARRIVAL, 10, "chequing-vs-savings", [],
     "Understand SIN and banking basics",
     "Learn what a Social Insurance Number is, who may ask for it, and how Canadian chequing "
     "and savings accounts work.",
     "You will need both in your first week — learning now saves you fees and stress."),
    ("apply-for-sin", Milestone.WEEK_1, 60, "sin-and-cra-basics", [],
     "Get your SIN at Service Canada",
     "Apply online or in person at a Service Canada Centre with your permit or PR documents. "
     "Landed will never ask for your SIN number.",
     "Employers, banks and the CRA need your SIN — it unlocks almost everything else."),
    ("open-chequing-account", Milestone.WEEK_1, 45, "chequing-vs-savings", [],
     "Open a Canadian chequing account",
     "Compare newcomer packages from several banks and credit unions; look for no monthly fee "
     "for the first year.",
     "Your bank account is where rent, payroll and credit-builder payments flow."),
    ("get-phone-plan", Milestone.WEEK_1, 30, None, [],
     "Get a Canadian phone plan",
     "Choose a postpaid or prepaid plan from a Canadian carrier and set up autopay.",
     "A Canadian number is required for banks, landlords and two-factor login."),
    ("enable-phone-bill-reporting", Milestone.WEEK_1, 10, "credit-scores-101", [],
     "Track your phone bill in the credit builder",
     "Add your phone bill to the Landed Credit Builder so on-time payments can count toward "
     "your credit history.",
     "Your phone bill is the earliest regular payment you can use to start a credit file."),
    ("apply-first-credit-card", Milestone.TERM_START, 30, "credit-scores-101", [],
     "Apply for a first secured or student credit card",
     "Start with a secured card or a newcomer/student card with a low limit and no annual fee.",
     "A credit card is a 'tradeline' — the main thing bureaus use to score you."),
    ("setup-health-coverage", Milestone.TERM_START, 30, None, [],
     "Set up health coverage (OHIP / UHIP)",
     "International students enrol in UHIP through their school; residents apply for OHIP at "
     "ServiceOntario.",
     "Medical bills without coverage can wipe out your savings in a single visit."),
    ("setup-presto", Milestone.TERM_START, 15, None, [],
     "Set up PRESTO and transit",
     "Get a PRESTO card or use contactless payment; students should check for discounted "
     "transit passes.",
     "Transit is often your second-biggest monthly cost after rent — set it up right."),
    ("complete-credit-101", Milestone.TERM_START, 5, "credit-scores-101", [],
     "Complete the Credit 101 lesson",
     "Learn the 300–900 score scale, the five score factors and why utilization under 30% "
     "matters.",
     "Understanding the rules before you use your first card prevents costly mistakes."),
    ("learn-tenant-rights", Milestone.APARTMENT_HUNT, 10, "renting-in-ontario", [],
     "Understand Ontario tenant rights",
     "Learn what landlords can and cannot ask for, the Standard Lease, and legal deposits.",
     "In Ontario a landlord may only ask for first and last month's rent as a deposit."),
    ("build-rental-dossier", Milestone.APARTMENT_HUNT, 40, "avoiding-rental-scams", [],
     "Build your rental dossier",
     "Prepare ID, proof of enrolment or employment, bank statements and references in one PDF.",
     "Arriving with a complete dossier helps you stand out without overpaying upfront."),
    ("generate-landlord-report", Milestone.APARTMENT_HUNT, 5, None, [],
     "Generate your Landlord Credit Progress Report",
     "Create a verifiable report of your on-time payments to share with landlords.",
     "It shows landlords real payment history instead of a blank credit file."),
    ("register-cra-my-account", Milestone.FIRST_TAX, 20, "sin-and-cra-basics", [],
     "Register for CRA My Account",
     "Create your CRA My Account to see benefits, tax slips and notices online.",
     "You will need it to file your return and receive GST/HST credit payments."),
    ("file-first-tax-return", Milestone.FIRST_TAX, 90, "filing-your-first-return", [],
     "File your first tax return",
     "File even with low or $0 income. Students should claim tuition with the T2202 slip.",
     "Filing unlocks GST/HST credits and builds a record that helps future applications."),
    ("learn-tfsa-rrsp", Milestone.FIRST_TAX, 5, "tfsa-rrsp-fhsa", [],
     "Learn TFSA and RRSP basics",
     "Understand tax-free and retirement savings accounts and when each makes sense.",
     "Choosing the right account early lets your savings grow tax-free for years."),
    ("refer-a-friend", Milestone.FIRST_TAX, 2, None, [],
     "Refer a friend to Landed",
     "Share your referral link — you both get a free month of Landed Plus.",
     None),
]

# Extra items shown only to some newcomer statuses.
CHECKLIST += [
    ("confirm-student-tax-slips", Milestone.FIRST_TAX, 10, "filing-your-first-return", STUDENT,
     "Download your T2202 tuition slip",
     "Find your T2202 in your school's student portal before you file.",
     "Tuition credits can reduce tax owed now or be carried forward to future years."),
    ("canada-child-benefit", Milestone.FIRST_TAX, 30, "filing-your-first-return",
     [S.NEWCOMER_FAMILY.value, S.PERMANENT_RESIDENT.value],
     "Apply for the Canada Child Benefit (if you have children)",
     "Apply through CRA My Account once you have filed or submitted your residency forms.",
     "The CCB is a tax-free monthly payment that can make a big difference to a family budget."),
]

MILESTONE_ORDER = list(Milestone)


def checklist_keys(slug: str) -> tuple[str, str, str]:
    return (f"checklist.{slug}.title", f"checklist.{slug}.desc", f"checklist.{slug}.why")


# --------------------------------------------------------------------------- lessons
MODULE_TITLES = {
    1: "Canadian Credit Scores",
    2: "Banking & Savings Accounts",
    3: "First Canadian Taxes",
    4: "Renting in Canada (GTA/Ontario)",
}

# Each lesson: slug, module, read_minutes, title, summary, content, quiz
# quiz: list of (prompt, {option_id: label}, answer_id, explanation)
LESSONS: list[dict] = [
    {
        "slug": "credit-scores-101", "module": 1, "read_minutes": 3,
        "title": "Canadian Credit Scores 101",
        "summary": "The 300–900 scale, the two bureaus, and the five things that move your score.",
        "content": (
            "Canadian credit scores range from 300 to 900. Two bureaus — Equifax and TransUnion — "
            "each keep a file on you, so your scores can differ slightly. Five factors drive your "
            "score: payment history (the biggest), credit utilization, length of history, types "
            "of credit, and new applications. Pay every bill on time and keep your balance under "
            "30% of your limit."
        ),
        "quiz": [
            ("What is the range of a Canadian credit score?",
             {"a": "0–100", "b": "300–900", "c": "1–10"}, "b",
             "Canadian scores run from 300 to 900; higher is better."),
            ("Which factor matters most?",
             {"a": "Payment history", "b": "Your income", "c": "Your bank"}, "a",
             "Paying on time is the single largest factor in your score."),
            ("What utilization should you aim for?",
             {"a": "Over 90%", "b": "Exactly 50%", "c": "Under 30%"}, "c",
             "Keeping balances under 30% of your limit shows you are not over-reliant on credit."),
        ],
    },
    {
        "slug": "credit-utilization", "module": 1, "read_minutes": 2,
        "title": "Credit Utilization in 30 Seconds",
        "summary": "Why a $300 balance on a $500 card can hurt — and how to fix it fast.",
        "content": (
            "Utilization is your balance divided by your limit. A $300 balance on a $500 limit is "
            "60% — too high. Paying the card down before the statement date, or asking for a "
            "higher limit after a few months of on-time payments, lowers utilization and can lift "
            "your score within a month."
        ),
        "quiz": [
            ("A $200 balance on a $1,000 limit is what utilization?",
             {"a": "20%", "b": "50%", "c": "200%"}, "a", "200 ÷ 1,000 = 20%."),
            ("When should you pay to lower reported utilization?",
             {"a": "After the due date", "b": "Before the statement date", "c": "Once a year"},
             "b", "Bureaus usually see the balance on your statement date."),
            ("Does paying in full every month hurt your score?",
             {"a": "Yes", "b": "No"}, "b",
             "Paying in full avoids interest and keeps a perfect payment history."),
        ],
    },
    {
        "slug": "chequing-vs-savings", "module": 2, "read_minutes": 3,
        "title": "Chequing vs. Savings Accounts",
        "summary": "Which account does what, and how to avoid monthly fees.",
        "content": (
            "A chequing account is for everyday spending — debit, e-Transfers and bill payments. "
            "A savings account pays interest and is for money you are not spending. Many banks "
            "waive monthly fees for newcomers or students for the first year; compare packages "
            "and set a reminder before the free period ends."
        ),
        "quiz": [
            ("Which account is best for paying rent by e-Transfer?",
             {"a": "Chequing", "b": "Savings", "c": "RRSP"}, "a",
             "Chequing accounts are built for everyday payments."),
            ("What should you check before a newcomer package ends?",
             {"a": "Nothing", "b": "Whether monthly fees start", "c": "Your SIN"}, "b",
             "Free periods often end after 12 months and fees begin automatically."),
            ("A savings account usually…",
             {"a": "Pays interest", "b": "Builds credit", "c": "Requires a SIN for every deposit"},
             "a", "Savings accounts pay interest; they do not build credit."),
        ],
    },
    {
        "slug": "tfsa-rrsp-fhsa", "module": 2, "read_minutes": 3,
        "title": "TFSA, RRSP and FHSA Explained Simply",
        "summary": "Three registered accounts that help your money grow with tax advantages.",
        "content": (
            "A TFSA lets investments grow tax-free and you can withdraw anytime. An RRSP lowers "
            "the tax you pay today and is meant for retirement. An FHSA combines both for saving "
            "toward a first home. Contribution room depends on residency and income, so check CRA "
            "My Account before contributing."
        ),
        "quiz": [
            ("Which account allows tax-free withdrawals anytime?",
             {"a": "TFSA", "b": "RRSP", "c": "Chequing"}, "a",
             "TFSA withdrawals are tax-free and the room comes back next year."),
            ("An RRSP contribution…",
             {"a": "Lowers taxable income", "b": "Builds credit", "c": "Is always tax-free"},
             "a", "RRSP contributions are deductible from taxable income."),
            ("Where can you check your contribution room?",
             {"a": "Your landlord", "b": "CRA My Account", "c": "Your phone carrier"}, "b",
             "CRA My Account shows your TFSA and RRSP room."),
        ],
    },
    {
        "slug": "sin-and-cra-basics", "module": 3, "read_minutes": 3,
        "title": "SIN Privacy and CRA My Account",
        "summary": "Who may ask for your SIN, and how to set up CRA My Account.",
        "content": (
            "Your Social Insurance Number is needed for work, taxes and some bank products. "
            "Landlords, phone carriers and apps generally do not need it — never share it by "
            "email or text. CRA My Account lets you see tax slips, benefits and notices; register "
            "online with your SIN and a recent tax return or a mailed security code."
        ),
        "quiz": [
            ("Does a landlord need your SIN to rent to you?",
             {"a": "Yes, always", "b": "No"}, "b",
             "Landlords may ask, but you are not required to provide it."),
            ("Which of these needs your SIN?",
             {"a": "Your employer", "b": "A pizza app", "c": "A gym"}, "a",
             "Employers need your SIN for payroll and tax slips."),
            ("What is CRA My Account for?",
             {"a": "Streaming", "b": "Tax slips, benefits and notices", "c": "Credit cards"}, "b",
             "It is the CRA's secure online portal."),
        ],
    },
    {
        "slug": "filing-your-first-return", "module": 3, "read_minutes": 3,
        "title": "Filing Your First Return (Even with $0 Income)",
        "summary": "Why filing unlocks GST/HST credits and how students use the T2202.",
        "content": (
            "File a tax return every year, even with little or no income — it is how you receive "
            "the GST/HST credit and provincial benefits. Students get a T2202 slip from their "
            "school to claim tuition credits, which can be carried forward if you do not need "
            "them this year. Free certified software and volunteer clinics can help."
        ),
        "quiz": [
            ("Should you file with $0 income?",
             {"a": "Yes — to get credits and benefits", "b": "No, it is pointless"}, "a",
             "Filing is how you qualify for the GST/HST credit."),
            ("What slip shows eligible tuition?",
             {"a": "T4", "b": "T2202", "c": "RC66"}, "b", "Your school issues the T2202."),
            ("Unused tuition credits…",
             {"a": "Expire immediately", "b": "Can be carried forward"}, "b",
             "You can carry unused tuition credits forward to future years."),
        ],
    },
    {
        "slug": "renting-in-ontario", "module": 4, "read_minutes": 3,
        "title": "Renting in Ontario: Credit Checks and Deposits",
        "summary": "What landlords can ask for, and the legal deposit rules.",
        "content": (
            "Ontario landlords commonly run a credit check, which newcomers often fail simply "
            "because they have no file. By law, a landlord may only collect a rent deposit of up "
            "to one month (used as last month's rent) — they cannot require several months "
            "upfront. A Landed Credit Progress Report and references can replace a missing score."
        ),
        "quiz": [
            ("What is the maximum legal rent deposit in Ontario?",
             {"a": "6 months", "b": "First and last month", "c": "Whatever the landlord wants"},
             "b", "Only first and last month's rent may be collected."),
            ("Why do newcomers often fail credit checks?",
             {"a": "Bad behaviour", "b": "No credit file yet", "c": "Wrong bank"}, "b",
             "A missing file is not the same as bad credit."),
            ("What can help without a score?",
             {"a": "A payment-history report and references", "b": "Paying a year upfront"}, "a",
             "Verified payment history shows reliability."),
        ],
    },
    {
        "slug": "avoiding-rental-scams", "module": 4, "read_minutes": 2,
        "title": "Avoiding Rental Scams",
        "summary": "Red flags to spot before you send any money.",
        "content": (
            "Common scams include listings far below market rent, landlords who are 'abroad' and "
            "cannot show the unit, and requests for deposits by gift card, crypto or wire before "
            "a viewing. Always see the unit (in person or by live video), sign the Ontario "
            "Standard Lease, and pay only through traceable methods."
        ),
        "quiz": [
            ("A landlord asks for a deposit in gift cards before a viewing. This is…",
             {"a": "Normal", "b": "A red flag"}, "b", "Legitimate landlords never ask for this."),
            ("Which lease should Ontario landlords use?",
             {"a": "Any handwritten note", "b": "The Ontario Standard Lease"}, "b",
             "Most residential tenancies must use the Standard Lease."),
            ("Rent far below market usually means…",
             {"a": "A lucky deal", "b": "A possible scam"}, "b",
             "Unrealistically low rent is the most common scam signal."),
        ],
    },
]


def lesson_keys(slug: str) -> dict[str, str]:
    base = f"lesson.{slug}"
    return {
        "title_key": f"{base}.title",
        "summary_key": f"{base}.summary",
        "content_key": f"{base}.content",
    }


def build_quiz_json(slug: str, quiz: list) -> list[dict]:
    out = []
    for i, (_prompt, options, answer, _explanation) in enumerate(quiz, start=1):
        qid = f"q{i}"
        base = f"lesson.{slug}.quiz.{qid}"
        out.append({
            "id": qid,
            "prompt_key": f"{base}.prompt",
            "options": [{"id": oid, "label_key": f"{base}.opt.{oid}"} for oid in options],
            "answer": answer,
            "explanation_key": f"{base}.explanation",
        })
    return out


# --------------------------------------------------------------------------- billing
# Organization codes are long and non-sequential so they can't be guessed from a school
# name and a year. Each one gives the organization's members 90 days of Plus.
CAMPUS_CODES = [
    ("YORKU-K7QM-P4XD", "York University", 90, None),
    ("TMU-9RHT-B3WN", "Toronto Metropolitan University", 90, None),
    ("SENECA-5JZC-V8EK", "Seneca Polytechnic", 90, None),
]
# Earlier guessable demo codes: deactivated by the seed on databases that still have them.
RETIRED_CAMPUS_CODES = ["YORK2026", "TMU2026", "SENECA2026"]

# --------------------------------------------------------------------------- partners
# Fictional demo partners — real sponsorships are added only once contracts exist.
PARTNERS = [
    ("northstar-bank", "Northstar Bank (Demo)", PartnerCategory.BANK, True,
     "No-fee newcomer chequing for 12 months plus a starter secured card.",
     "https://example.com/partners/northstar-bank"),
    ("maple-credit-union", "Maple Credit Union (Demo)", PartnerCategory.BANK, False,
     "Member-owned banking with free international student accounts.",
     "https://example.com/partners/maple-credit-union"),
    ("lakeshore-mobile", "Lakeshore Mobile (Demo)", PartnerCategory.TELECOM, True,
     "Student plans from $29/mo with on-time payment reporting ready.",
     "https://example.com/partners/lakeshore-mobile"),
    ("transit-talk", "TransitTalk Wireless (Demo)", PartnerCategory.TELECOM, False,
     "Prepaid plans with no credit check and no contract.",
     "https://example.com/partners/transit-talk"),
    ("gta-student-living", "GTA Student Living (Demo)", PartnerCategory.LANDLORD, True,
     "Furnished rooms near campus that accept the Landed Credit Progress Report.",
     "https://example.com/partners/gta-student-living"),
]


def partner_tagline_key(slug: str) -> str:
    return f"partner.{slug}.tagline"


# --------------------------------------------------------------------------- i18n catalog
def english_catalog() -> dict[str, str]:
    """Every content key referenced by seeded rows, with its English source text."""
    cat: dict[str, str] = {}
    for m in MILESTONE_ORDER:
        cat[f"checklist.milestone.{m.value}"] = {
            Milestone.PRE_ARRIVAL: "Before Arrival — Plan",
            Milestone.WEEK_1: "Week 1 — Land",
            Milestone.TERM_START: "Term Start / Month 1 — Learn",
            Milestone.APARTMENT_HUNT: "Apartment Hunt / Month 2 — Rent",
            Milestone.FIRST_TAX: "First Tax Season / Month 3+ — Grow",
        }[m]
    for slug, _m, _e, _l, _t, title, desc, why in CHECKLIST:
        tk, dk, wk = checklist_keys(slug)
        cat[tk], cat[dk] = title, desc
        if why:
            cat[wk] = why
    for n, title in MODULE_TITLES.items():
        cat[f"lessons.module.{n}.title"] = title
    for lesson in LESSONS:
        keys = lesson_keys(lesson["slug"])
        cat[keys["title_key"]] = lesson["title"]
        cat[keys["summary_key"]] = lesson["summary"]
        cat[keys["content_key"]] = lesson["content"]
        for i, (prompt, options, _a, explanation) in enumerate(lesson["quiz"], start=1):
            base = f"lesson.{lesson['slug']}.quiz.q{i}"
            cat[f"{base}.prompt"] = prompt
            cat[f"{base}.explanation"] = explanation
            for oid, label in options.items():
                cat[f"{base}.opt.{oid}"] = label
    for slug, *_rest, tagline, _url in PARTNERS:
        cat[partner_tagline_key(slug)] = tagline
    return dict(sorted(cat.items()))
