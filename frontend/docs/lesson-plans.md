# Landed Lesson Development Plan

Purpose: a plan the owner gives to ChatGPT to WRITE full lessons. This file is the plan, not the lessons.
Branch: `parsa/lesson-plans`. Written: 2026-12-04. Source of current content: `frontend/src/locales/en/content.json`, `docs/01-PRODUCT-SPEC.md` (Features B and C), `frontend/src/lib/mock/lessons.ts` and `checklist.ts`.

## Table of contents
1. Product constraints for all lessons
2. Recommended lesson format (template)
3. Module and lesson map (18 lessons) and checklist coverage table
4. Lesson plans and ChatGPT prompts (one section per lesson)
5. Master system prompt
6. Review checklist (owner QA)
7. Translation plan
8. Build order, effort and priority
9. Source verification status and open questions

---

## 1. Product constraints for all lessons

- **Audience:** newcomers to Canada: international students, work-permit holders, permanent residents (PRs), and families. Ontario/GTA first. Keep the lesson STRUCTURE province-agnostic: put province-specific facts in clearly labelled "In Ontario" blocks so other provinces can be swapped in later.
- **Language:** plain English, about grade 8 reading level. Short sentences (under 20 words). One idea per paragraph. No idioms, sports or slang metaphors ("ballpark", "red tape", "get the ball rolling"), because lessons are translated into fa, fr, zh, hi, es. Spell out acronyms on first use. Use "you".
- **Bank-agnostic and no sponsored content.** Never recommend a named bank, card, carrier, app or provider. Describe types and criteria. (Partner offers in the app are separate and labelled.)
- **SIN safety:** never ask the learner to enter, upload or store a SIN. Lessons teach who may ask for it. Landed does not store SINs. Examples must never contain a real-looking SIN.
- **No advice wording:** lessons are general education, not financial, tax, immigration or legal advice. Use one standard footer line (see master prompt). Do not say "you should invest in X". Use "many newcomers choose... because...".
- **Every factual claim needs an official source URL and a "last verified" date.** Allowed sources: canada.ca, ontario.ca, cra-arc.gc.ca / canada.ca/revenue-agency, fcac-acfc.gc.ca / canada.ca financial-consumer-agency, equifax.ca, transunion.ca, cdic.ca, dico.com, tribunalsontario.ca, crtc.gc.ca, bank sites (only for product facts, never ranking). Numbers that change yearly (limits, rates, fees, dates) must be marked `[VERIFY: ...]` unless confirmed from the source the same week and dated.
- **App compatibility:** each lesson = `title`, `summary`, `content` made of sections, `quiz` of questions with 4 options, one correct option, and an explanation per question. NOTE: the current app has 3 questions with 2-3 options (a, b, c) and a single `content` string; the app must be extended to the new JSON shape (sections array, 4 options, 5 questions, `correctIndex`) before the new content is imported. Keep the `lesson.<slug>.*` i18n key pattern.
- **Accessibility:** headings are plain text, no emoji needed, numbers written as digits with units ($, %, days), dates in "Month D, YYYY" form.
- **Tone:** calm, respectful, never alarmist. Acknowledge the learner may be stressed.

---

## 2. Recommended lesson format (template)

**Unit size:** 8-12 minutes (about 1,000-1,600 words total). Target: 5-7 sections, 150-250 words each. Reading speed assumption: 130 words/minute in a second language, so 1,300 words is about 10 minutes.

| Part | Spec |
|---|---|
| `title` | 4-9 words, plain, no wordplay |
| `summary` | 1 sentence, under 25 words, shown on the lesson card |
| `readMinutes` | 8-12 (6-8 allowed for focused lessons) |
| Learning objectives | 3-4, start with a verb; shown at the top (can be stored in `sections[0]` or a separate `objectives` field if the app adds one) |
| `sections[]` | 5-7 items `{heading, body, doThis}`. `heading` is a question or a plain noun phrase. `body` 150-250 words, short paragraphs, maximum one bulleted list. `doThis` = one imperative sentence the learner can do today ("Open CRA My Account and find your TFSA room.") |
| Key terms strip (`keyTerms[]`) | 4-8 items `{term, definition}`; definition under 20 words; terms that stay in English are marked `keepEnglish: true` |
| Common mistakes / scams box (`mistakes[]`) | 3-4 bullet items, placed after the section where the risk appears (render as a highlighted box before the quiz if the app cannot place it inline). Each item: "Mistake -> why it hurts -> what to do." |
| Worked example (`example`) | One named fictional learner, Canadian dollars, realistic numbers, calculations shown step by step. Label "Example (numbers are illustrative)" unless taken from an official source. |
| Sources (`sources[]`) | `{title,url,lastVerified}` ; at least 3 per lesson, mostly official |
| Check yourself (`quiz[]`) | 5 questions: 2 recall, 2 scenario, 1 mistake-spotting. 4 options each; `correctIndex` 0-3; shuffle correct position across lessons (not always the first). Distractors plausible, similar length, no "all of the above", no jokes. Explanation 1-2 sentences naming the section ("See section 3."). Never trick with wording or negatives. |
| Footer | "General information only, not financial, tax or legal advice. Last verified: {date}." |

**Links to app features** (each lesson declares them in the plan; the UI can show chips):
- Checklist step: the lesson is the `linked_lesson_slug` of one or more steps.
- Map guide / documents guide (data agent's work): lessons link to "Where and what to bring" for the step; lessons do not repeat addresses or document lists beyond a short mention.
- Budget calculator: lessons on banking, phone, transit, renting, remittance.
- Credit builder / Landlord Credit Progress Report: credit lessons and rental lessons.

**Question-bank guideline:** write 8 questions per lesson in the bank, serve 5 at random (cover all 5 types). Keep one question per learning objective. Avoid questions that rely on a number that may change (use "which agency", "which document", "which action").

---

## 3. Module and lesson map and checklist coverage

Modules 1-4 exist; modules 5 and 6 are new. Display order follows the newcomer journey: 5 first for arrival needs may be considered (see section 8); keep module numbers stable for the data model.

**Module 1: Canadian Credit Scores**

- `credit-scores-101`: Canadian Credit Scores 101 (EXISTING (expand), about 10 min)
- `credit-utilization`: Credit Utilization: Use Credit Without Hurting Your Score (EXISTING (expand), about 8 min)
- `building-credit-from-zero`: Build Credit From Zero: First Card, Secured Cards and Phone Bills (NEW, about 11 min)

**Module 2: Banking & Savings Accounts**

- `chequing-vs-savings`: Chequing vs. Savings Accounts and the Fees That Matter (EXISTING (expand), about 10 min)
- `choosing-a-canadian-bank`: Choosing a Canadian Bank: Big Banks, Credit Unions and Online Banks (NEW, about 11 min)
- `opening-your-first-account`: Opening Your First Canadian Bank Account, Step by Step (NEW, about 9 min)
- `tfsa-rrsp-fhsa`: TFSA, RRSP and FHSA Explained Simply (EXISTING (expand), about 12 min)
- `sending-money-home`: Sending Money Home: Fees, Exchange Rates and Safety (NEW, about 8 min)

**Module 3: First Canadian Taxes (and SIN)**

- `sin-and-cra-basics`: Your SIN and CRA My Account: Get Them, Use Them, Protect Them (EXISTING (expand, absorbs "get your SIN"), about 12 min)
- `filing-your-first-return`: Filing Your First Canadian Tax Return (Even With $0 Income) (EXISTING (expand), about 12 min)
- `newcomer-benefits-and-credits`: Benefits and Credits for Newcomers: GST/HST Credit, Canada Child Benefit and More (NEW, about 10 min)

**Module 4: Renting in Canada (GTA/Ontario)**

- `renting-in-ontario`: Renting in Ontario: Your Rights, Deposits and Credit Checks (EXISTING (expand), about 12 min)
- `avoiding-rental-scams`: Avoiding Rental Scams (EXISTING (expand), about 9 min)
- `rental-applications-and-dossier`: Build Your Rental Application: Documents, References and Credit Alternatives (NEW, about 9 min)

**Module 5: Settling In: Health, Phone & Transit (NEW module)**

- `health-coverage-ohip-uhip`: Health Coverage in Ontario: OHIP, UHIP and Private Insurance (NEW, about 9 min)
- `phone-and-transit-setup`: Phone Plans and GTA Transit: Contracts, PRESTO and Student Passes (NEW, about 11 min)

**Module 6: Money Safety & Budgeting (NEW module)**

- `building-your-first-budget`: Build Your First Canadian Budget (NEW, about 10 min)
- `fraud-and-scam-awareness`: Protect Yourself: Fraud and Scam Awareness for Newcomers (NEW, about 9 min)

Out-of-scope decisions: **car insurance and driving** (out of scope for v1: not a day-1 need for most newcomers, province-specific and heavily regulated; revisit after launch as `driving-and-car-insurance-basics`). **Student loans / OSAP** (deferred: most international students are not eligible and PR/Canadian-student rules are complex; add `osap-basics` only if the audience skews to PR students).

### Checklist coverage table (all 20 slugs)

| Checklist slug | Milestone | Covered by lesson(s) | Guide-only? | Note |
|---|---|---|---|---|
| gather-documents | Pre-arrival | (none) | Guide-only, no lesson | Documents guide; lesson `opening-your-first-account` mentions the bank subset |
| research-transit-housing | Pre-arrival | `phone-and-transit-setup` (transit), `renting-in-ontario` | Map guide for neighbourhoods | Change current link from `renting-in-ontario` to `phone-and-transit-setup` |
| learn-sin-banking-basics | Pre-arrival | `sin-and-cra-basics` + `chequing-vs-savings` | no | Current link only chequing |
| apply-for-sin | Week 1 | `sin-and-cra-basics` | Service Canada map guide | |
| open-chequing-account | Week 1 | `opening-your-first-account`, `choosing-a-canadian-bank`, `chequing-vs-savings` | Bank comparison guide | Primary link: `opening-your-first-account` |
| get-phone-plan | Week 1 | `phone-and-transit-setup` | no | |
| enable-phone-bill-reporting | Week 1 | `building-credit-from-zero` | Feature D tracker | Currently links `credit-scores-101` |
| apply-first-credit-card | Term start | `building-credit-from-zero` | no | Currently links `credit-scores-101` |
| setup-health-coverage | Term start | `health-coverage-ohip-uhip` | Health guide | |
| setup-presto | Term start | `phone-and-transit-setup` | PRESTO guide | |
| complete-credit-101 | Term start | `credit-scores-101` (+ `credit-utilization` recommended) | no | Mark complete when both lessons pass (product decision) |
| learn-tenant-rights | Apartment hunt | `renting-in-ontario` | no | |
| build-rental-dossier | Apartment hunt | `rental-applications-and-dossier`, `avoiding-rental-scams` | no | Primary link changes from scams lesson |
| generate-landlord-report | Apartment hunt | (none) | Guide-only (feature action); mentioned in `rental-applications-and-dossier` | |
| register-cra-my-account | First tax | `sin-and-cra-basics` | no | |
| file-first-tax-return | First tax | `filing-your-first-return` | Free tax clinic guide | |
| learn-tfsa-rrsp | First tax | `tfsa-rrsp-fhsa` | no | |
| refer-a-friend | First tax | (none) | Guide-only / no lesson | Pure app action |
| confirm-student-tax-slips | First tax | `filing-your-first-return` | no | Student persona |
| canada-child-benefit | First tax | `newcomer-benefits-and-credits` | no | Family/PR persona; currently links filing lesson |

Not tied to a checklist step but valuable: `sending-money-home`, `building-your-first-budget`, `fraud-and-scam-awareness`, `credit-utilization`. Suggest adding optional checklist steps later (for example "Compare ways to send money home").

---

## 4. Lesson plans and ChatGPT prompts

### 4.1 `credit-scores-101`: Canadian Credit Scores 101

- **Module:** 1 Canadian Credit Scores  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 10 min
- **Summary (1 sentence):** What a credit score and credit report are, who sees them, and the five things that move your score.
- **Learning objectives:**
  - Explain what a credit report and a credit score are and how they differ
  - Name the two bureaus and the 300-900 range
  - List the five score factors and rank payment history first
  - Check your own report for free without hurting your score

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why credit matters in Canada | Credit history does not move with you from another country. Landlords, phone carriers, lenders and (with consent) some employers check it. "No file" is not "bad score". |
| 2 | Report vs score | Report = list of accounts and payment history. Score = number computed from it. Equifax Canada and TransUnion Canada each hold a file; scores can differ slightly. Range 300-900; give score bands only after verifying the bureau labels. |
| 3 | The five factors | Payment history (largest), utilization, length of history, credit mix, new applications/hard inquiries. One concrete example each. State that income, age, bank balance and nationality are NOT factors. |
| 4 | What starts a file | Credit cards, lines of credit, loans and some reported accounts. Debit cards and chequing accounts do not build credit. A file usually appears after the first reported account (verify typical timing). |
| 5 | Hard vs soft inquiries | Checking your own score = soft, no harm. Applying for credit = hard inquiry, stays on file for a limited time (verify years). |
| 6 | Check your report | Free report from each bureau (online or mail); free score in many bank apps. Look for wrong names, addresses, accounts that are not yours. How to dispute (steps from the bureau sites). |
| 7 | Your first 12 months | Short roadmap: month 1 open account, month 1-2 starter card, autopay, month 6 review. Link to building-credit-from-zero. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Score range 300-900 and score factors | https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html |
| Two national bureaus: Equifax Canada, TransUnion Canada | https://www.consumer.equifax.ca |
| How long late payments and inquiries stay on a report | https://www.transunion.ca |
| How to order free credit reports | https://www.consumer.equifax.ca |
| Score band labels | https://www.transunion.ca |

**Common mistakes and scams box:**
- Believing a high bank balance or income raises your score
- Closing your oldest card
- Missing a payment because "the amount is small"
- Paying a company to "fix" credit (credit repair scams)

**Worked example:** Amir arrives in September with no file. He opens a secured card with a $500 deposit, charges $60/month and pays in full. After a few months a file and score appear (do not promise a number or date).

**Linked app features:** Checklist: complete-credit-101, apply-first-credit-card, enable-phone-bill-reporting. Credit Builder tracker. Leads to credit-utilization.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | What is the range of a Canadian credit score? | 300 to 900 | 0 to 100; 100 to 1000; 500 to 850 only |
| 2 | recall | Which factor has the biggest effect on your score? | Payment history | Your income; Your age; The bank you use |
| 3 | scenario | Sara just arrived and has never had a credit card. What does her credit report most likely show? | No file or a very thin file | A score of 300 because she is new; Her home-country score; A perfect 900 |
| 4 | scenario | You check your own score in your bank app. What happens to the score? | Nothing: this is a soft check | It drops 50 points; It drops until next month; The bureau reports you to lenders |
| 5 | mistake | A friend says: "Close your oldest card, it is not useful." What is wrong? | It shortens credit history length and can lower your score | Closed cards erase all debt; Old cards are not reported; Nothing is wrong |

**Localization notes:** Keep "Equifax", "TransUnion", "credit score", "credit report" in English in brackets after the translation. Farsi/Hindi/Chinese readers: many come from systems with no personal credit score (or a state/platform score); say plainly that Canadian history starts at zero.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Canadian Credit Scores 101 (slug: credit-scores-101)
GOAL: What a credit score and credit report are, who sees them, and the five things that move your score.
READ TIME: about 10 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain what a credit report and a credit score are and how they differ
- Name the two bureaus and the 300-900 range
- List the five score factors and rank payment history first
- Check your own report for free without hurting your score

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why credit matters in Canada: Credit history does not move with you from another country. Landlords, phone carriers, lenders and (with consent) some employers check it. "No file" is not "bad score".
2. Report vs score: Report = list of accounts and payment history. Score = number computed from it. Equifax Canada and TransUnion Canada each hold a file; scores can differ slightly. Range 300-900; give score bands only after verifying the bureau labels.
3. The five factors: Payment history (largest), utilization, length of history, credit mix, new applications/hard inquiries. One concrete example each. State that income, age, bank balance and nationality are NOT factors.
4. What starts a file: Credit cards, lines of credit, loans and some reported accounts. Debit cards and chequing accounts do not build credit. A file usually appears after the first reported account (verify typical timing).
5. Hard vs soft inquiries: Checking your own score = soft, no harm. Applying for credit = hard inquiry, stays on file for a limited time (verify years).
6. Check your report: Free report from each bureau (online or mail); free score in many bank apps. Look for wrong names, addresses, accounts that are not yours. How to dispute (steps from the bureau sites).
7. Your first 12 months: Short roadmap: month 1 open account, month 1-2 starter card, autopay, month 6 review. Link to building-credit-from-zero.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Score range 300-900 and score factors (source: https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html)
- Two national bureaus: Equifax Canada, TransUnion Canada (source: https://www.consumer.equifax.ca)
- How long late payments and inquiries stay on a report (source: https://www.transunion.ca)
- How to order free credit reports (source: https://www.consumer.equifax.ca)
- Score band labels (source: https://www.transunion.ca)

COMMON MISTAKES / SCAMS to cover (3-4 items): Believing a high bank balance or income raises your score; Closing your oldest card; Missing a payment because "the amount is small"; Paying a company to "fix" credit (credit repair scams)

WORKED EXAMPLE: Amir arrives in September with no file. He opens a secured card with a $500 deposit, charges $60/month and pays in full. After a few months a file and score appear (do not promise a number or date). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] What is the range of a Canadian credit score? | CORRECT: 300 to 900 | DISTRACTORS: 0 to 100; 100 to 1000; 500 to 850 only
2. [recall] Which factor has the biggest effect on your score? | CORRECT: Payment history | DISTRACTORS: Your income; Your age; The bank you use
3. [scenario] Sara just arrived and has never had a credit card. What does her credit report most likely show? | CORRECT: No file or a very thin file | DISTRACTORS: A score of 300 because she is new; Her home-country score; A perfect 900
4. [scenario] You check your own score in your bank app. What happens to the score? | CORRECT: Nothing: this is a soft check | DISTRACTORS: It drops 50 points; It drops until next month; The bureau reports you to lenders
5. [mistake] A friend says: "Close your oldest card, it is not useful." What is wrong? | CORRECT: It shortens credit history length and can lower your score | DISTRACTORS: Closed cards erase all debt; Old cards are not reported; Nothing is wrong

LOCALIZATION: Keep "Equifax", "TransUnion", "credit score", "credit report" in English in brackets after the translation. Farsi/Hindi/Chinese readers: many come from systems with no personal credit score (or a state/platform score); say plainly that Canadian history starts at zero.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.2 `credit-utilization`: Credit Utilization: Use Credit Without Hurting Your Score

- **Module:** 1 Canadian Credit Scores  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 8 min
- **Summary (1 sentence):** How balance-to-limit ratio works, statement date vs due date, and quick ways to lower it.
- **Learning objectives:**
  - Calculate utilization for one card and across cards
  - Explain statement date vs payment due date
  - Use three tactics to lower utilization
  - Avoid common myths about carrying a balance

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Utilization in one formula | Balance / limit x 100. Worked: $300 / $500 = 60%. Guidance: keep under 30%, lower is often better (verify wording on official pages). |
| 2 | Which balance gets reported | Usually the balance on your statement date, not the due date (verify). Pay before statement date to show a low number; still pay by the due date. |
| 3 | Statement date vs due date | Timeline in words: statement closes, due date about 3 weeks later (verify grace period rules). Interest-free grace period usually applies only if you pay the full statement balance. |
| 4 | Three ways to lower it | Pay mid-month; ask for a limit increase after on-time months; spread spending over two cards. Warn: do not overspend for a higher limit. |
| 5 | Myths | "Carry a small balance to build credit" is false: paying in full is best. Purchase interest is often around 20% (verify). Utilization has no long memory: it updates monthly. |
| 6 | Secured-card note | Secured limit equals your deposit, so limits are small and utilization jumps fast. Strategy for a $500 limit. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Utilization guidance | https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html |
| Grace period rules for credit cards | https://www.canada.ca/en/financial-consumer-agency.html |
| Typical purchase interest rates | https://www.canada.ca/en/financial-consumer-agency.html |

**Common mistakes and scams box:**
- Maxing the card, then paying on due date
- Applying for several cards to raise total limit
- Paying only after statement close and wondering why score is low

**Worked example:** Card limit $1,000. Spend $700 on groceries and transit. Statement date the 5th, due the 28th. Paying $500 on the 3rd leaves $200 = 20% reported; waiting leaves 70%.

**Linked app features:** Checklist: complete-credit-101. Budget calculator. Credit Builder streak.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Utilization is calculated as: | Balance divided by credit limit | Income divided by balance; Limit divided by years of history; Payments divided by purchases |
| 2 | scenario | A $200 balance on a $1,000 limit is what utilization? | 20% | 2%; 200%; 80% |
| 3 | scenario | Which payment timing most helps your reported utilization? | Paying before the statement date | Paying 1 day after the due date; Paying only the minimum; Not paying until collections calls |
| 4 | recall | To avoid interest on purchases you normally should: | Pay the full statement balance by the due date | Pay the minimum; Pay any amount before month end; Pay only when asked |
| 5 | mistake | "Keep a small balance every month to build credit." Is this right? | No, paying in full builds credit just as well without interest | Yes, bureaus require interest; Yes, otherwise the card closes; Only for secured cards |

**Localization notes:** Avoid the idiom "carry a balance": translate as "not paying the full amount".

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Credit Utilization: Use Credit Without Hurting Your Score (slug: credit-utilization)
GOAL: How balance-to-limit ratio works, statement date vs due date, and quick ways to lower it.
READ TIME: about 8 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Calculate utilization for one card and across cards
- Explain statement date vs payment due date
- Use three tactics to lower utilization
- Avoid common myths about carrying a balance

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Utilization in one formula: Balance / limit x 100. Worked: $300 / $500 = 60%. Guidance: keep under 30%, lower is often better (verify wording on official pages).
2. Which balance gets reported: Usually the balance on your statement date, not the due date (verify). Pay before statement date to show a low number; still pay by the due date.
3. Statement date vs due date: Timeline in words: statement closes, due date about 3 weeks later (verify grace period rules). Interest-free grace period usually applies only if you pay the full statement balance.
4. Three ways to lower it: Pay mid-month; ask for a limit increase after on-time months; spread spending over two cards. Warn: do not overspend for a higher limit.
5. Myths: "Carry a small balance to build credit" is false: paying in full is best. Purchase interest is often around 20% (verify). Utilization has no long memory: it updates monthly.
6. Secured-card note: Secured limit equals your deposit, so limits are small and utilization jumps fast. Strategy for a $500 limit.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Utilization guidance (source: https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html)
- Grace period rules for credit cards (source: https://www.canada.ca/en/financial-consumer-agency.html)
- Typical purchase interest rates (source: https://www.canada.ca/en/financial-consumer-agency.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Maxing the card, then paying on due date; Applying for several cards to raise total limit; Paying only after statement close and wondering why score is low

WORKED EXAMPLE: Card limit $1,000. Spend $700 on groceries and transit. Statement date the 5th, due the 28th. Paying $500 on the 3rd leaves $200 = 20% reported; waiting leaves 70%. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Utilization is calculated as: | CORRECT: Balance divided by credit limit | DISTRACTORS: Income divided by balance; Limit divided by years of history; Payments divided by purchases
2. [scenario] A $200 balance on a $1,000 limit is what utilization? | CORRECT: 20% | DISTRACTORS: 2%; 200%; 80%
3. [scenario] Which payment timing most helps your reported utilization? | CORRECT: Paying before the statement date | DISTRACTORS: Paying 1 day after the due date; Paying only the minimum; Not paying until collections calls
4. [recall] To avoid interest on purchases you normally should: | CORRECT: Pay the full statement balance by the due date | DISTRACTORS: Pay the minimum; Pay any amount before month end; Pay only when asked
5. [mistake] "Keep a small balance every month to build credit." Is this right? | CORRECT: No, paying in full builds credit just as well without interest | DISTRACTORS: Yes, bureaus require interest; Yes, otherwise the card closes; Only for secured cards

LOCALIZATION: Avoid the idiom "carry a balance": translate as "not paying the full amount".

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.3 `building-credit-from-zero`: Build Credit From Zero: First Card, Secured Cards and Phone Bills

- **Module:** 1 Canadian Credit Scores  |  **Status:** NEW  |  **Estimated read time:** 11 min
- **Summary (1 sentence):** Practical options for starting a Canadian credit history as a newcomer and what each costs.
- **Learning objectives:**
  - Compare student, newcomer, secured and prepaid options
  - Explain how a secured card works
  - Understand what phone bill reporting can and cannot do
  - Choose and monitor one starter product safely

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Start with a goal | The goal is a reported on-time record, not rewards or big limits. Timeline varies (verify). |
| 2 | Newcomer and student cards | Several banks offer newcomer or student cards with low or no annual fee and low limits, sometimes without Canadian history (bank-neutral: "check each bank"). |
| 3 | Secured cards | Deposit (often a few hundred dollars up to $1,000+) equals limit; refundable when closed in good standing. Ask: reports to BOTH bureaus? Annual fee? Interest rate? Where is the deposit held? |
| 4 | Credit-builder loans and other tools | High-level explanation, caution about fees. Prepaid and debit cards do not build credit. |
| 5 | Phone and rent reporting | Some services report phone, utilities or rent. Canadian reporting is limited and varies: confirm it reports to Equifax/TransUnion. Landed Credit Builder is a tracker/simulation: say this clearly (see product spec Feature D). |
| 6 | Use it safely | Autopay full statement balance, one small recurring bill, under 30%, never miss. What to do if you miss a payment. |
| 7 | Red flags | Upfront-fee "guaranteed approval" cards, payday-style offers, "credit repair" with advance fees. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Secured card features and reporting | https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html |
| Credit card costs and rules | https://www.canada.ca/en/financial-consumer-agency.html |
| Which bureau a product reports to | https://www.consumer.equifax.ca |
| Cardholder protections | https://www.canada.ca/en/financial-consumer-agency.html |

**Common mistakes and scams box:**
- Applying for 4 cards in one month
- Using a secured card that does not report
- Paying advance fees for guaranteed credit
- Missing the first payment

**Worked example:** Mei deposits $500 on a secured card (limit $500), puts her $55 phone bill on it, autopays in full, utilization about 11%.

**Linked app features:** Checklist: apply-first-credit-card, enable-phone-bill-reporting. Credit Builder. Credit Readiness chart.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | On a secured card, the limit is usually equal to: | Your refundable security deposit | Your annual income; Your bank balance at another bank; A fixed $10,000 |
| 2 | recall | Does a debit card build credit history? | No | Yes, after 3 months; Yes, if used daily; Only for students |
| 3 | scenario | A company asks $150 up front to "guarantee" a credit card. You should: | Walk away: it is a red flag | Pay, it is normal; Pay half; Send your SIN first |
| 4 | scenario | Before getting a secured card, the most important question is: | Does it report to Equifax and TransUnion? | Does it have a metal design?; Does it give airline points?; Is the app blue? |
| 5 | mistake | Dev applies for five cards in two weeks to "get the best". Why is this a problem? | Many hard inquiries and new accounts can lower the score | It is free and risk-free; Cards cancel each other; It raises limits automatically |

**Localization notes:** Do not name banks. Farsi/Hindi: explain "secured" as "backed by your own deposit". Chinese readers: clarify this is not a platform score or central-bank credit report.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Build Credit From Zero: First Card, Secured Cards and Phone Bills (slug: building-credit-from-zero)
GOAL: Practical options for starting a Canadian credit history as a newcomer and what each costs.
READ TIME: about 11 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Compare student, newcomer, secured and prepaid options
- Explain how a secured card works
- Understand what phone bill reporting can and cannot do
- Choose and monitor one starter product safely

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Start with a goal: The goal is a reported on-time record, not rewards or big limits. Timeline varies (verify).
2. Newcomer and student cards: Several banks offer newcomer or student cards with low or no annual fee and low limits, sometimes without Canadian history (bank-neutral: "check each bank").
3. Secured cards: Deposit (often a few hundred dollars up to $1,000+) equals limit; refundable when closed in good standing. Ask: reports to BOTH bureaus? Annual fee? Interest rate? Where is the deposit held?
4. Credit-builder loans and other tools: High-level explanation, caution about fees. Prepaid and debit cards do not build credit.
5. Phone and rent reporting: Some services report phone, utilities or rent. Canadian reporting is limited and varies: confirm it reports to Equifax/TransUnion. Landed Credit Builder is a tracker/simulation: say this clearly (see product spec Feature D).
6. Use it safely: Autopay full statement balance, one small recurring bill, under 30%, never miss. What to do if you miss a payment.
7. Red flags: Upfront-fee "guaranteed approval" cards, payday-style offers, "credit repair" with advance fees.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Secured card features and reporting (source: https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score.html)
- Credit card costs and rules (source: https://www.canada.ca/en/financial-consumer-agency.html)
- Which bureau a product reports to (source: https://www.consumer.equifax.ca)
- Cardholder protections (source: https://www.canada.ca/en/financial-consumer-agency.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Applying for 4 cards in one month; Using a secured card that does not report; Paying advance fees for guaranteed credit; Missing the first payment

WORKED EXAMPLE: Mei deposits $500 on a secured card (limit $500), puts her $55 phone bill on it, autopays in full, utilization about 11%. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] On a secured card, the limit is usually equal to: | CORRECT: Your refundable security deposit | DISTRACTORS: Your annual income; Your bank balance at another bank; A fixed $10,000
2. [recall] Does a debit card build credit history? | CORRECT: No | DISTRACTORS: Yes, after 3 months; Yes, if used daily; Only for students
3. [scenario] A company asks $150 up front to "guarantee" a credit card. You should: | CORRECT: Walk away: it is a red flag | DISTRACTORS: Pay, it is normal; Pay half; Send your SIN first
4. [scenario] Before getting a secured card, the most important question is: | CORRECT: Does it report to Equifax and TransUnion? | DISTRACTORS: Does it have a metal design?; Does it give airline points?; Is the app blue?
5. [mistake] Dev applies for five cards in two weeks to "get the best". Why is this a problem? | CORRECT: Many hard inquiries and new accounts can lower the score | DISTRACTORS: It is free and risk-free; Cards cancel each other; It raises limits automatically

LOCALIZATION: Do not name banks. Farsi/Hindi: explain "secured" as "backed by your own deposit". Chinese readers: clarify this is not a platform score or central-bank credit report.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.4 `chequing-vs-savings`: Chequing vs. Savings Accounts and the Fees That Matter

- **Module:** 2 Banking & Savings Accounts  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 10 min
- **Summary (1 sentence):** What each account does, how fees and interest work, and everyday tools like debit, Interac e-Transfer and pre-authorized debit.
- **Learning objectives:**
  - Explain what chequing and savings accounts are for
  - Read a fee schedule and avoid avoidable monthly fees
  - Use debit, e-Transfer and bill payments
  - Describe how deposits are insured

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | The two-account system | Chequing = daily money. Savings = money you do not touch. Why separate them. |
| 2 | Chequing in practice | Debit card, Interac e-Transfer (autodeposit vs security question), pre-authorized debit (PAD), bill pay, cheques (still used for some rent). Daily limits. |
| 3 | Savings accounts | Interest explained with a simple example. Regular vs high-interest savings; a TFSA savings account is different (link to TFSA lesson). Teach how to compare rates, never quote one. |
| 4 | Reading the fee schedule | Monthly fee, minimum-balance waiver, per-transaction fees, e-Transfer fees, non-network ATM fee, overdraft and NSF fees, paper statement fee. Table of "what to look for". |
| 5 | Newcomer and student packages | Typical: no monthly fee for a set period; students may pay no fee while enrolled. Set a reminder before it ends (verify per bank). |
| 6 | How your money is protected | CDIC covers eligible deposits at member banks up to a limit per insured category (verify $100,000); credit unions in Ontario are covered by DICO (verify limit). Investments are not covered. |
| 7 | Safe banking habits | Alerts on, official app only, never share online banking passwords or one-time codes. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| CDIC coverage limit and categories | https://www.cdic.ca |
| DICO coverage limit for Ontario credit unions | https://www.dico.com |
| Fee disclosure rules and basic accounts | https://www.canada.ca/en/financial-consumer-agency/services/banking.html |

**Common mistakes and scams box:**
- Ignoring fees after the free period ends
- Overdraft surprise
- Putting the e-Transfer answer in the same message
- Keeping all savings in chequing

**Worked example:** Rahim pays a monthly fee vs a $0 student account. Use a verified real fee from a bank site: 12 x fee = yearly cost.

**Linked app features:** Checklist: learn-sin-banking-basics, open-chequing-account. Bank comparison guide. Budget calculator.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Which account is best for daily spending? | Chequing | Savings only; TFSA only; RRSP |
| 2 | recall | CDIC insurance applies to: | Eligible deposits at member banks | Stocks and mutual funds; Cash at home; Crypto |
| 3 | scenario | Your free-fee student account ends in 12 months. Best action? | Set a reminder and review the fee schedule before it ends | Ignore it; Close it on the last day only; Give your PIN to the teller |
| 4 | scenario | An e-Transfer asks you to answer a security question that was sent in the same message. You should: | Not trust it: use autodeposit or share answers through another channel | Share it, it is normal; Post it online; Send your PIN too |
| 5 | mistake | "Use savings for daily debit purchases." What is wrong? | Daily spending belongs in chequing; savings may limit transactions | Nothing; Savings pay rent for free; Debit cannot exist |

**Localization notes:** Keep Interac e-Transfer, CDIC, DICO, NSF, PAD in English. Explain "cheque" for readers where cheques are rare. For readers who avoid interest for religious reasons, mention neutrally that interest is optional and some accounts pay none; give no religious advice.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Chequing vs. Savings Accounts and the Fees That Matter (slug: chequing-vs-savings)
GOAL: What each account does, how fees and interest work, and everyday tools like debit, Interac e-Transfer and pre-authorized debit.
READ TIME: about 10 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain what chequing and savings accounts are for
- Read a fee schedule and avoid avoidable monthly fees
- Use debit, e-Transfer and bill payments
- Describe how deposits are insured

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. The two-account system: Chequing = daily money. Savings = money you do not touch. Why separate them.
2. Chequing in practice: Debit card, Interac e-Transfer (autodeposit vs security question), pre-authorized debit (PAD), bill pay, cheques (still used for some rent). Daily limits.
3. Savings accounts: Interest explained with a simple example. Regular vs high-interest savings; a TFSA savings account is different (link to TFSA lesson). Teach how to compare rates, never quote one.
4. Reading the fee schedule: Monthly fee, minimum-balance waiver, per-transaction fees, e-Transfer fees, non-network ATM fee, overdraft and NSF fees, paper statement fee. Table of "what to look for".
5. Newcomer and student packages: Typical: no monthly fee for a set period; students may pay no fee while enrolled. Set a reminder before it ends (verify per bank).
6. How your money is protected: CDIC covers eligible deposits at member banks up to a limit per insured category (verify $100,000); credit unions in Ontario are covered by DICO (verify limit). Investments are not covered.
7. Safe banking habits: Alerts on, official app only, never share online banking passwords or one-time codes.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- CDIC coverage limit and categories (source: https://www.cdic.ca)
- DICO coverage limit for Ontario credit unions (source: https://www.dico.com)
- Fee disclosure rules and basic accounts (source: https://www.canada.ca/en/financial-consumer-agency/services/banking.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Ignoring fees after the free period ends; Overdraft surprise; Putting the e-Transfer answer in the same message; Keeping all savings in chequing

WORKED EXAMPLE: Rahim pays a monthly fee vs a $0 student account. Use a verified real fee from a bank site: 12 x fee = yearly cost. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Which account is best for daily spending? | CORRECT: Chequing | DISTRACTORS: Savings only; TFSA only; RRSP
2. [recall] CDIC insurance applies to: | CORRECT: Eligible deposits at member banks | DISTRACTORS: Stocks and mutual funds; Cash at home; Crypto
3. [scenario] Your free-fee student account ends in 12 months. Best action? | CORRECT: Set a reminder and review the fee schedule before it ends | DISTRACTORS: Ignore it; Close it on the last day only; Give your PIN to the teller
4. [scenario] An e-Transfer asks you to answer a security question that was sent in the same message. You should: | CORRECT: Not trust it: use autodeposit or share answers through another channel | DISTRACTORS: Share it, it is normal; Post it online; Send your PIN too
5. [mistake] "Use savings for daily debit purchases." What is wrong? | CORRECT: Daily spending belongs in chequing; savings may limit transactions | DISTRACTORS: Nothing; Savings pay rent for free; Debit cannot exist

LOCALIZATION: Keep Interac e-Transfer, CDIC, DICO, NSF, PAD in English. Explain "cheque" for readers where cheques are rare. For readers who avoid interest for religious reasons, mention neutrally that interest is optional and some accounts pay none; give no religious advice.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.5 `choosing-a-canadian-bank`: Choosing a Canadian Bank: Big Banks, Credit Unions and Online Banks

- **Module:** 2 Banking & Savings Accounts  |  **Status:** NEW  |  **Estimated read time:** 11 min
- **Summary (1 sentence):** The main types of financial institutions, what newcomers should compare, and how to decide without sponsored advice.
- **Learning objectives:**
  - Describe the types of institutions
  - Compare newcomer, student and standard packages
  - Evaluate branches, apps, languages and fees
  - Build a shortlist using a comparison checklist

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Types of institutions | Big banks, smaller banks, credit unions (member-owned), online-only banks, fintechs (may not be banks: check protection). Plain definitions. |
| 2 | What newcomers can look for | Newcomer packages (reduced fees, free e-Transfers, card without Canadian history, sometimes pre-arrival opening), language support, branch near home or campus, app quality. |
| 3 | Students vs newcomers vs PRs | Student accounts (proof of enrolment), newcomer programs (eligibility window after arrival or landing varies: verify per bank), standard accounts. |
| 4 | Online-only banks | No branches, often low fees and higher interest; cash deposits harder; check ID process and support hours. |
| 5 | Credit unions | Member-owned; local; DICO insured in Ontario; ATM network may be smaller; membership rules. |
| 6 | Comparison checklist | Monthly fee, free transactions, e-Transfer fees, ATM network, foreign-currency fees, card options, deposit insurance, app quality, support language. Give a table template. |
| 7 | Safe choice rules | Confirm CDIC/DICO membership with the official lookup; do not choose only for a sign-up bonus. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Deposit insurance and member lookup | https://www.cdic.ca |
| Ontario credit union insurance | https://www.dico.com |
| Account rules, basic accounts | https://www.canada.ca/en/financial-consumer-agency/services/banking.html |
| Bank regulation and complaints | https://www.canada.ca/en/financial-consumer-agency.html |

**Common mistakes and scams box:**
- Picking only for a sign-up bonus
- Choosing a non-bank wallet without checking protection
- Forgetting foreign-currency and wire fees

**Worked example:** Compare three hypothetical accounts in a table with different monthly fees (label as hypothetical). Leila sends $400/month abroad: show yearly cost difference.

**Linked app features:** Bank comparison guide (data agent). Checklist: open-chequing-account.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | A credit union is: | A member-owned financial cooperative | A government department; A type of insurance; A crypto exchange |
| 2 | recall | Which agency insures eligible deposits at federally regulated banks? | CDIC | CRA; IRCC; CRTC |
| 3 | scenario | An online-only bank pays higher interest but has no branches. A good question to ask: | How do I deposit cash and reach support? | What is the logo colour?; Is the CEO famous?; Can I skip ID? |
| 4 | scenario | You send money abroad often. Which fee should you check? | Foreign-currency and international transfer fees | Only the paper statement fee; Only the card colour; Nothing, it is free |
| 5 | mistake | "Choose the bank with the biggest sign-up bonus." What is missing? | Ongoing fees, access and protection matter more | Bonuses are illegal; Banks have no fees; Bonuses are taxed 100% |

**Localization notes:** Do not recommend any bank. Keep "credit union" translated plus English term. Sanctions or bank-access issues for some home countries (for example Iran): write [VERIFY] and ask owner; do not state specifics.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Choosing a Canadian Bank: Big Banks, Credit Unions and Online Banks (slug: choosing-a-canadian-bank)
GOAL: The main types of financial institutions, what newcomers should compare, and how to decide without sponsored advice.
READ TIME: about 11 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Describe the types of institutions
- Compare newcomer, student and standard packages
- Evaluate branches, apps, languages and fees
- Build a shortlist using a comparison checklist

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Types of institutions: Big banks, smaller banks, credit unions (member-owned), online-only banks, fintechs (may not be banks: check protection). Plain definitions.
2. What newcomers can look for: Newcomer packages (reduced fees, free e-Transfers, card without Canadian history, sometimes pre-arrival opening), language support, branch near home or campus, app quality.
3. Students vs newcomers vs PRs: Student accounts (proof of enrolment), newcomer programs (eligibility window after arrival or landing varies: verify per bank), standard accounts.
4. Online-only banks: No branches, often low fees and higher interest; cash deposits harder; check ID process and support hours.
5. Credit unions: Member-owned; local; DICO insured in Ontario; ATM network may be smaller; membership rules.
6. Comparison checklist: Monthly fee, free transactions, e-Transfer fees, ATM network, foreign-currency fees, card options, deposit insurance, app quality, support language. Give a table template.
7. Safe choice rules: Confirm CDIC/DICO membership with the official lookup; do not choose only for a sign-up bonus.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Deposit insurance and member lookup (source: https://www.cdic.ca)
- Ontario credit union insurance (source: https://www.dico.com)
- Account rules, basic accounts (source: https://www.canada.ca/en/financial-consumer-agency/services/banking.html)
- Bank regulation and complaints (source: https://www.canada.ca/en/financial-consumer-agency.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Picking only for a sign-up bonus; Choosing a non-bank wallet without checking protection; Forgetting foreign-currency and wire fees

WORKED EXAMPLE: Compare three hypothetical accounts in a table with different monthly fees (label as hypothetical). Leila sends $400/month abroad: show yearly cost difference. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] A credit union is: | CORRECT: A member-owned financial cooperative | DISTRACTORS: A government department; A type of insurance; A crypto exchange
2. [recall] Which agency insures eligible deposits at federally regulated banks? | CORRECT: CDIC | DISTRACTORS: CRA; IRCC; CRTC
3. [scenario] An online-only bank pays higher interest but has no branches. A good question to ask: | CORRECT: How do I deposit cash and reach support? | DISTRACTORS: What is the logo colour?; Is the CEO famous?; Can I skip ID?
4. [scenario] You send money abroad often. Which fee should you check? | CORRECT: Foreign-currency and international transfer fees | DISTRACTORS: Only the paper statement fee; Only the card colour; Nothing, it is free
5. [mistake] "Choose the bank with the biggest sign-up bonus." What is missing? | CORRECT: Ongoing fees, access and protection matter more | DISTRACTORS: Bonuses are illegal; Banks have no fees; Bonuses are taxed 100%

LOCALIZATION: Do not recommend any bank. Keep "credit union" translated plus English term. Sanctions or bank-access issues for some home countries (for example Iran): write [VERIFY] and ask owner; do not state specifics.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.6 `opening-your-first-account`: Opening Your First Canadian Bank Account, Step by Step

- **Module:** 2 Banking & Savings Accounts  |  **Status:** NEW  |  **Estimated read time:** 9 min
- **Summary (1 sentence):** Documents, ID rules, what to expect at the branch or app, and the first 30 days.
- **Learning objectives:**
  - List commonly accepted ID documents
  - Complete the opening steps in branch or online
  - Set up the account safely after opening
  - Know what to do if you are refused

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Before you go | Passport, study/work permit or PR documents, proof of address (may come later), school or job letter, second ID. A SIN is usually asked for interest-bearing accounts for tax reporting; some banks allow opening without it at first (verify). |
| 2 | Branch or online | Pros and cons of each; appointment tips; bring originals; ask for newcomer advisor and interpretation. |
| 3 | What the advisor will ask | Purpose, income source, address, expected deposits, and why (identity rules). |
| 4 | Funding and first deposit | Transfer from abroad, bank draft, cash; wait times; large amounts need explanation; keep proof of funds. |
| 5 | Set up the essentials | Debit PIN, online banking, alerts, e-Transfer autodeposit, direct deposit form for employer, PAD for rent and phone. |
| 6 | If something goes wrong | Ask for the reason; FCAC complaint process; try another institution. |
| 7 | First 30 days | Order of tasks, links to SIN, phone plan, credit card. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| ID requirements to open an account | https://www.canada.ca/en/financial-consumer-agency/services/banking.html |
| Complaint process | https://www.canada.ca/en/financial-consumer-agency.html |
| When SIN is required | https://www.canada.ca/en/employment-social-development/services/sin.html |

**Common mistakes and scams box:**
- Showing only expired ID
- Sending SIN by email to a "bank representative"
- Sending money to an unknown "account manager"

**Worked example:** Priya books a Tuesday appointment, brings passport, study permit and enrolment letter, leaves with chequing and savings, debit card, e-Transfer autodeposit.

**Linked app features:** Checklist: open-chequing-account, gather-documents. Documents guide.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Which is normally used as primary ID? | Passport | Library card alone; Gym card; Screenshot of a visa |
| 2 | recall | The SIN is mainly collected on bank accounts for: | Tax reporting on interest | Credit scoring only; Immigration status; Phone plans |
| 3 | scenario | A message says "pre-approved, send your SIN and online banking password". You should: | Ignore it and contact the bank using its official number | Reply; Send half; Pay a fee |
| 4 | scenario | You were refused an account. Next step? | Ask for the reason, try another institution or contact FCAC if you think rules were broken | Give up in Canada; Use a stranger's account; Pay a bribe |
| 5 | mistake | Using someone else's account "to start faster" is a mistake because: | It builds no history for you and exposes you to fraud risk | It is always legal; It builds your credit; Banks require it |

**Localization notes:** Keep SIN, COPR. Large foreign transfers may trigger source-of-funds questions: normal, not an accusation (say so for fa/hi/zh readers).

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Opening Your First Canadian Bank Account, Step by Step (slug: opening-your-first-account)
GOAL: Documents, ID rules, what to expect at the branch or app, and the first 30 days.
READ TIME: about 9 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- List commonly accepted ID documents
- Complete the opening steps in branch or online
- Set up the account safely after opening
- Know what to do if you are refused

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Before you go: Passport, study/work permit or PR documents, proof of address (may come later), school or job letter, second ID. A SIN is usually asked for interest-bearing accounts for tax reporting; some banks allow opening without it at first (verify).
2. Branch or online: Pros and cons of each; appointment tips; bring originals; ask for newcomer advisor and interpretation.
3. What the advisor will ask: Purpose, income source, address, expected deposits, and why (identity rules).
4. Funding and first deposit: Transfer from abroad, bank draft, cash; wait times; large amounts need explanation; keep proof of funds.
5. Set up the essentials: Debit PIN, online banking, alerts, e-Transfer autodeposit, direct deposit form for employer, PAD for rent and phone.
6. If something goes wrong: Ask for the reason; FCAC complaint process; try another institution.
7. First 30 days: Order of tasks, links to SIN, phone plan, credit card.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- ID requirements to open an account (source: https://www.canada.ca/en/financial-consumer-agency/services/banking.html)
- Complaint process (source: https://www.canada.ca/en/financial-consumer-agency.html)
- When SIN is required (source: https://www.canada.ca/en/employment-social-development/services/sin.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Showing only expired ID; Sending SIN by email to a "bank representative"; Sending money to an unknown "account manager"

WORKED EXAMPLE: Priya books a Tuesday appointment, brings passport, study permit and enrolment letter, leaves with chequing and savings, debit card, e-Transfer autodeposit. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Which is normally used as primary ID? | CORRECT: Passport | DISTRACTORS: Library card alone; Gym card; Screenshot of a visa
2. [recall] The SIN is mainly collected on bank accounts for: | CORRECT: Tax reporting on interest | DISTRACTORS: Credit scoring only; Immigration status; Phone plans
3. [scenario] A message says "pre-approved, send your SIN and online banking password". You should: | CORRECT: Ignore it and contact the bank using its official number | DISTRACTORS: Reply; Send half; Pay a fee
4. [scenario] You were refused an account. Next step? | CORRECT: Ask for the reason, try another institution or contact FCAC if you think rules were broken | DISTRACTORS: Give up in Canada; Use a stranger's account; Pay a bribe
5. [mistake] Using someone else's account "to start faster" is a mistake because: | CORRECT: It builds no history for you and exposes you to fraud risk | DISTRACTORS: It is always legal; It builds your credit; Banks require it

LOCALIZATION: Keep SIN, COPR. Large foreign transfers may trigger source-of-funds questions: normal, not an accusation (say so for fa/hi/zh readers).

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.7 `tfsa-rrsp-fhsa`: TFSA, RRSP and FHSA Explained Simply

- **Module:** 2 Banking & Savings Accounts  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 12 min
- **Summary (1 sentence):** Three registered accounts: how contribution room works, how newcomers qualify, and how to choose.
- **Learning objectives:**
  - Explain tax-free vs tax-deferred
  - State contribution rules and room for newcomers
  - Match each account to common goals
  - Avoid over-contribution penalties

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Account vs investment | TFSA/RRSP/FHSA are containers; inside can be savings or investments. Common confusion. |
| 2 | TFSA | 18+, SIN, Canadian resident. Annual limit is set by government ($7,000 for 2025; confirm 2026 on CRA page). Room starts the year you become a resident. Withdrawals tax-free; room returns next calendar year. |
| 3 | RRSP | Deduction lowers taxable income; room is 18% of prior-year earned income up to a yearly max (verify). Tax when withdrawn. Home Buyers Plan and Lifelong Learning Plan in one paragraph. Mostly useful when income is higher. |
| 4 | FHSA | 18+, resident, first-time buyer; $8,000 per year (confirmed on CRA page), lifetime $40,000 and carry-forward limits (verify); contributions deductible; qualifying withdrawals tax-free; account closes after a maximum period (verify). |
| 5 | Which first? | Decision table by goal: emergency money, school costs, first home, retirement. No personalized advice. |
| 6 | Over-contribution trap | Monthly penalty tax on TFSA excess (verify rate); several banks make tracking easy to miss; check CRA My Account. |
| 7 | Risks and fees | Investments can lose value; savings TFSA vs investment TFSA; fees; CDIC covers deposit products, not investments. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| TFSA annual limit and contribution room | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account/contributions.html |
| TFSA newcomer rules and penalties | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account.html |
| FHSA limits and eligibility | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account.html |
| RRSP deduction limit and rules | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans.html |

**Common mistakes and scams box:**
- Contributing a lump sum without checking room
- Opening TFSAs at three banks and overshooting
- Thinking TFSA means "savings account"
- Using FHSA money for a non-qualifying purchase

**Worked example:** Arrived June 2025: TFSA room starts 2025. Contributes $2,000, withdraws $500 in March 2026, can recontribute that $500 from January 2027 (plus new yearly room).

**Linked app features:** Checklist: learn-tfsa-rrsp. CRA My Account contribution room.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | What does TFSA stand for? | Tax-Free Savings Account | Total Fund Security Account; Transit Fee Saving Account; Tax Filing Support Account |
| 2 | recall | FHSA is for: | Saving for a first home | Retiring only; Paying phone bills; Buying cars |
| 3 | scenario | A newcomer arrived this year. Where can they check TFSA room? | CRA My Account | Guess at the teller; Social media; Landlord |
| 4 | scenario | You withdraw $1,000 from your TFSA. When is that room added back? | The next calendar year | Immediately; After 10 years; Never |
| 5 | mistake | "A TFSA is guaranteed safe because it is a TFSA." What is wrong? | Safety depends on what is inside it; investments can lose value | Nothing; TFSA is only cash; TFSA is government-owned |

**Localization notes:** Keep TFSA, RRSP, FHSA, HBP, CRA in English. For hi/zh readers, say these are not the same as EPF or home-country pension schemes.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: TFSA, RRSP and FHSA Explained Simply (slug: tfsa-rrsp-fhsa)
GOAL: Three registered accounts: how contribution room works, how newcomers qualify, and how to choose.
READ TIME: about 12 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain tax-free vs tax-deferred
- State contribution rules and room for newcomers
- Match each account to common goals
- Avoid over-contribution penalties

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Account vs investment: TFSA/RRSP/FHSA are containers; inside can be savings or investments. Common confusion.
2. TFSA: 18+, SIN, Canadian resident. Annual limit is set by government ($7,000 for 2025; confirm 2026 on CRA page). Room starts the year you become a resident. Withdrawals tax-free; room returns next calendar year.
3. RRSP: Deduction lowers taxable income; room is 18% of prior-year earned income up to a yearly max (verify). Tax when withdrawn. Home Buyers Plan and Lifelong Learning Plan in one paragraph. Mostly useful when income is higher.
4. FHSA: 18+, resident, first-time buyer; $8,000 per year (confirmed on CRA page), lifetime $40,000 and carry-forward limits (verify); contributions deductible; qualifying withdrawals tax-free; account closes after a maximum period (verify).
5. Which first?: Decision table by goal: emergency money, school costs, first home, retirement. No personalized advice.
6. Over-contribution trap: Monthly penalty tax on TFSA excess (verify rate); several banks make tracking easy to miss; check CRA My Account.
7. Risks and fees: Investments can lose value; savings TFSA vs investment TFSA; fees; CDIC covers deposit products, not investments.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- TFSA annual limit and contribution room (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account/contributions.html)
- TFSA newcomer rules and penalties (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/tax-free-savings-account.html)
- FHSA limits and eligibility (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account.html)
- RRSP deduction limit and rules (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Contributing a lump sum without checking room; Opening TFSAs at three banks and overshooting; Thinking TFSA means "savings account"; Using FHSA money for a non-qualifying purchase

WORKED EXAMPLE: Arrived June 2025: TFSA room starts 2025. Contributes $2,000, withdraws $500 in March 2026, can recontribute that $500 from January 2027 (plus new yearly room). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] What does TFSA stand for? | CORRECT: Tax-Free Savings Account | DISTRACTORS: Total Fund Security Account; Transit Fee Saving Account; Tax Filing Support Account
2. [recall] FHSA is for: | CORRECT: Saving for a first home | DISTRACTORS: Retiring only; Paying phone bills; Buying cars
3. [scenario] A newcomer arrived this year. Where can they check TFSA room? | CORRECT: CRA My Account | DISTRACTORS: Guess at the teller; Social media; Landlord
4. [scenario] You withdraw $1,000 from your TFSA. When is that room added back? | CORRECT: The next calendar year | DISTRACTORS: Immediately; After 10 years; Never
5. [mistake] "A TFSA is guaranteed safe because it is a TFSA." What is wrong? | CORRECT: Safety depends on what is inside it; investments can lose value | DISTRACTORS: Nothing; TFSA is only cash; TFSA is government-owned

LOCALIZATION: Keep TFSA, RRSP, FHSA, HBP, CRA in English. For hi/zh readers, say these are not the same as EPF or home-country pension schemes.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.8 `sending-money-home`: Sending Money Home: Fees, Exchange Rates and Safety

- **Module:** 2 Banking & Savings Accounts  |  **Status:** NEW  |  **Estimated read time:** 8 min
- **Summary (1 sentence):** How to compare ways to send money abroad, spot the hidden cost and avoid scams.
- **Learning objectives:**
  - Compare total cost = fee + exchange-rate margin
  - Choose a regulated provider
  - Know reporting rules at a high level
  - Spot common payment scams

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why costs vary | Fee plus exchange-rate markup. Send $1,000: three providers in a table, numbers labelled illustrative. |
| 2 | Options | Bank wire, money transfer operators, online remittance apps, cash pickup: speed, ID, limits. |
| 3 | How to compare | Look at "recipient gets"; compare to the mid-market rate; check whether FCAC has a comparison tool (verify). |
| 4 | Rules and reporting | Large transfers may be reported to FINTRAC (verify thresholds); keep source-of-funds records; sanctions may limit some countries (verify; sensitive). |
| 5 | Taxes and family | Gifts to family generally not taxed in Canada (verify); report worldwide income; foreign property over CAD $100,000 may need Form T1135 (verify). |
| 6 | Scams | Fake family emergency, overpayment cheque, crypto, advance-fee job offers. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Remittance cost guidance | https://www.canada.ca/en/financial-consumer-agency.html |
| FINTRAC reporting thresholds | https://fintrac-canafe.canada.ca |
| T1135 foreign property rule | https://www.canada.ca/en/revenue-agency/services/forms-publications/forms/t1135.html |

**Common mistakes and scams box:**
- Choosing "0 fee" with a bad rate
- Sending to an unverified account
- Using unlicensed services

**Worked example:** Send CAD 1,000: Provider A fee $4 and rate 0.5% below mid-market; Provider B fee $0 and rate 3% below. Show amount received (illustrative).

**Linked app features:** Budget calculator (monthly remittance line). choosing-a-canadian-bank.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Total cost of sending money is: | Fee plus exchange-rate margin | Fee only; Rate only; Nothing |
| 2 | scenario | A provider says "$0 fee". What should you check? | How much the recipient actually gets | App colour; Only the fee; Logo |
| 3 | scenario | A "buyer" sends a cheque larger than the price and asks you to wire back the difference. You should: | Refuse: it is an overpayment scam | Wire it; Wire half; Wait one day then wire |
| 4 | recall | The mid-market rate is: | The real exchange rate without markup | A discounted rate; The bank's retail rate; A tax |
| 5 | mistake | Using an unlicensed service only because it is cheap is risky because: | There is no regulatory protection and possible legal problems | Nothing; It is always cheaper; Banks forbid cash |

**Localization notes:** High relevance for fa, hi, zh, es. Sanctions and rules for specific countries: [VERIFY] and owner decides. Do not name providers. Mention informal transfer systems neutrally as "not regulated".

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Sending Money Home: Fees, Exchange Rates and Safety (slug: sending-money-home)
GOAL: How to compare ways to send money abroad, spot the hidden cost and avoid scams.
READ TIME: about 8 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Compare total cost = fee + exchange-rate margin
- Choose a regulated provider
- Know reporting rules at a high level
- Spot common payment scams

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why costs vary: Fee plus exchange-rate markup. Send $1,000: three providers in a table, numbers labelled illustrative.
2. Options: Bank wire, money transfer operators, online remittance apps, cash pickup: speed, ID, limits.
3. How to compare: Look at "recipient gets"; compare to the mid-market rate; check whether FCAC has a comparison tool (verify).
4. Rules and reporting: Large transfers may be reported to FINTRAC (verify thresholds); keep source-of-funds records; sanctions may limit some countries (verify; sensitive).
5. Taxes and family: Gifts to family generally not taxed in Canada (verify); report worldwide income; foreign property over CAD $100,000 may need Form T1135 (verify).
6. Scams: Fake family emergency, overpayment cheque, crypto, advance-fee job offers.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Remittance cost guidance (source: https://www.canada.ca/en/financial-consumer-agency.html)
- FINTRAC reporting thresholds (source: https://fintrac-canafe.canada.ca)
- T1135 foreign property rule (source: https://www.canada.ca/en/revenue-agency/services/forms-publications/forms/t1135.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Choosing "0 fee" with a bad rate; Sending to an unverified account; Using unlicensed services

WORKED EXAMPLE: Send CAD 1,000: Provider A fee $4 and rate 0.5% below mid-market; Provider B fee $0 and rate 3% below. Show amount received (illustrative). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Total cost of sending money is: | CORRECT: Fee plus exchange-rate margin | DISTRACTORS: Fee only; Rate only; Nothing
2. [scenario] A provider says "$0 fee". What should you check? | CORRECT: How much the recipient actually gets | DISTRACTORS: App colour; Only the fee; Logo
3. [scenario] A "buyer" sends a cheque larger than the price and asks you to wire back the difference. You should: | CORRECT: Refuse: it is an overpayment scam | DISTRACTORS: Wire it; Wire half; Wait one day then wire
4. [recall] The mid-market rate is: | CORRECT: The real exchange rate without markup | DISTRACTORS: A discounted rate; The bank's retail rate; A tax
5. [mistake] Using an unlicensed service only because it is cheap is risky because: | CORRECT: There is no regulatory protection and possible legal problems | DISTRACTORS: Nothing; It is always cheaper; Banks forbid cash

LOCALIZATION: High relevance for fa, hi, zh, es. Sanctions and rules for specific countries: [VERIFY] and owner decides. Do not name providers. Mention informal transfer systems neutrally as "not regulated".

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.9 `sin-and-cra-basics`: Your SIN and CRA My Account: Get Them, Use Them, Protect Them

- **Module:** 3 First Canadian Taxes (and SIN)  |  **Status:** EXISTING (expand, absorbs "get your SIN")  |  **Estimated read time:** 12 min
- **Summary (1 sentence):** How to apply for a SIN, who may ask for it, how to protect it, and how to set up CRA My Account.
- **Learning objectives:**
  - Explain what a SIN is for and who may legitimately ask for it
  - Describe how to apply and what the temporary SIN means
  - Recognise SIN and CRA impersonation scams
  - Register for CRA My Account

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | What a SIN is | Nine-digit number for work, tax and government benefits. Not an ID card and not proof of status. Free to get. |
| 2 | Who can ask for it | Employers, banks (for interest), CRA, benefit programs, schools for tax slips. Usually NOT landlords, phone stores, online shops, "recruiters". Rule: ask why, what law, and how it is stored. |
| 3 | How to apply | Online, in person at Service Canada or by mail; documents needed by status (permit, PR). Wait times (verify). Study permit holders: check work condition on permit. Landed never asks for or stores your SIN. |
| 4 | Temporary SINs | SINs beginning with 9 are for temporary residents and expire with permit (verify); update when permit renews. |
| 5 | Protect it | Never send by email or text; shred papers; report loss. Credit-bureau fraud alert option (verify). |
| 6 | CRA My Account | Register with SIN, date of birth, postal code and a tax-return amount, or use sign-in partner; or request a CRA security code by mail (verify). Multi-factor authentication. What you can see: slips, notices, TFSA room, benefits. |
| 7 | CRA and Service Canada scams | Real CRA does not threaten arrest, demand gift cards, crypto or e-Transfer. Check the account, call the official number from the site, report to the Canadian Anti-Fraud Centre. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| SIN application, documents, temporary SINs | https://www.canada.ca/en/employment-social-development/services/sin.html |
| CRA My Account registration steps | https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html |
| CRA scam warning signs | https://antifraudcentre-centreantifraude.ca |
| Employer obligations on SIN | https://www.canada.ca/en/employment-social-development/services/sin.html |

**Common mistakes and scams box:**
- Giving SIN to a landlord on a first email
- Using a link in a text claiming to be CRA
- Paying a "tax debt" with gift cards
- Forgetting to update an expired 9-series SIN

**Worked example:** Nadia starts a part-time job Sept 10. She applies online Sept 1, gets her SIN by mail/online in a few days (verify), gives it only to payroll and bank, registers CRA My Account in March.

**Linked app features:** Checklist: apply-for-sin, register-cra-my-account, learn-sin-banking-basics. Guide: Service Canada map. No SIN field in Landed.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Who normally needs your SIN? | Your employer for payroll and tax slips | A landlord for a viewing; A phone store clerk always; A stranger online |
| 2 | recall | A SIN starting with 9 means: | Temporary resident SIN tied to permit | Permanent card; Student discount; Fake number |
| 3 | scenario | A call says CRA will arrest you unless you pay with gift cards. You should: | Hang up and report it: real CRA does not do this | Pay quickly; Share SIN; Call back the same number |
| 4 | scenario | A landlord emails asking for your SIN to "hold the unit". Best response: | Decline and offer other proof of income or references | Send it; Send half; Send a photo of your card |
| 5 | mistake | "I'll email a scan of my SIN card to my employer." What is the problem? | Email is not secure; give it in person or via a secure employer portal | No problem; Employers cannot receive SINs; SIN is public |

**Localization notes:** Keep SIN, CRA, My Account, Service Canada in English. Mention that "social insurance" is not related to health insurance (common confusion).

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Your SIN and CRA My Account: Get Them, Use Them, Protect Them (slug: sin-and-cra-basics)
GOAL: How to apply for a SIN, who may ask for it, how to protect it, and how to set up CRA My Account.
READ TIME: about 12 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain what a SIN is for and who may legitimately ask for it
- Describe how to apply and what the temporary SIN means
- Recognise SIN and CRA impersonation scams
- Register for CRA My Account

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. What a SIN is: Nine-digit number for work, tax and government benefits. Not an ID card and not proof of status. Free to get.
2. Who can ask for it: Employers, banks (for interest), CRA, benefit programs, schools for tax slips. Usually NOT landlords, phone stores, online shops, "recruiters". Rule: ask why, what law, and how it is stored.
3. How to apply: Online, in person at Service Canada or by mail; documents needed by status (permit, PR). Wait times (verify). Study permit holders: check work condition on permit. Landed never asks for or stores your SIN.
4. Temporary SINs: SINs beginning with 9 are for temporary residents and expire with permit (verify); update when permit renews.
5. Protect it: Never send by email or text; shred papers; report loss. Credit-bureau fraud alert option (verify).
6. CRA My Account: Register with SIN, date of birth, postal code and a tax-return amount, or use sign-in partner; or request a CRA security code by mail (verify). Multi-factor authentication. What you can see: slips, notices, TFSA room, benefits.
7. CRA and Service Canada scams: Real CRA does not threaten arrest, demand gift cards, crypto or e-Transfer. Check the account, call the official number from the site, report to the Canadian Anti-Fraud Centre.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- SIN application, documents, temporary SINs (source: https://www.canada.ca/en/employment-social-development/services/sin.html)
- CRA My Account registration steps (source: https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html)
- CRA scam warning signs (source: https://antifraudcentre-centreantifraude.ca)
- Employer obligations on SIN (source: https://www.canada.ca/en/employment-social-development/services/sin.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Giving SIN to a landlord on a first email; Using a link in a text claiming to be CRA; Paying a "tax debt" with gift cards; Forgetting to update an expired 9-series SIN

WORKED EXAMPLE: Nadia starts a part-time job Sept 10. She applies online Sept 1, gets her SIN by mail/online in a few days (verify), gives it only to payroll and bank, registers CRA My Account in March. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Who normally needs your SIN? | CORRECT: Your employer for payroll and tax slips | DISTRACTORS: A landlord for a viewing; A phone store clerk always; A stranger online
2. [recall] A SIN starting with 9 means: | CORRECT: Temporary resident SIN tied to permit | DISTRACTORS: Permanent card; Student discount; Fake number
3. [scenario] A call says CRA will arrest you unless you pay with gift cards. You should: | CORRECT: Hang up and report it: real CRA does not do this | DISTRACTORS: Pay quickly; Share SIN; Call back the same number
4. [scenario] A landlord emails asking for your SIN to "hold the unit". Best response: | CORRECT: Decline and offer other proof of income or references | DISTRACTORS: Send it; Send half; Send a photo of your card
5. [mistake] "I'll email a scan of my SIN card to my employer." What is the problem? | CORRECT: Email is not secure; give it in person or via a secure employer portal | DISTRACTORS: No problem; Employers cannot receive SINs; SIN is public

LOCALIZATION: Keep SIN, CRA, My Account, Service Canada in English. Mention that "social insurance" is not related to health insurance (common confusion).

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.10 `filing-your-first-return`: Filing Your First Canadian Tax Return (Even With $0 Income)

- **Module:** 3 First Canadian Taxes (and SIN)  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 12 min
- **Summary (1 sentence):** Why and how to file: slips, deadlines, credits, free help and common newcomer cases.
- **Learning objectives:**
  - Explain why filing matters even with low or no income
  - Identify T4, T2202 and other slips
  - Know the deadline and where to get free help
  - Understand residency and first-year basics

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why file | Filing unlocks GST/HST credit, Canada Child Benefit, provincial benefits and builds RRSP/TFSA records. Fines for late filing when you owe. |
| 2 | Tax residency in one page | Residents report world income from the date they become resident (verify). Students: significant residential ties. Do not give legal tests beyond CRA wording. |
| 3 | Slips you may get | T4 (job), T4A (scholarship/bursary), T2202 (tuition), T5 (interest), T4E. Where to download: employer, school portal, CRA My Account. |
| 4 | Deadlines | Usually April 30; June 15 if self-employed but balance still due April 30 (verify yearly). File even if you cannot pay. |
| 5 | Student credits | T2202 tuition amounts; claim now or carry forward; Ontario credits (verify). Scholarship exemption (verify). |
| 6 | How to file | NETFILE-certified software (some free), CRA online, paper; free tax clinics via Community Volunteer Income Tax Program (income thresholds verify). |
| 7 | After filing | Notice of assessment, refunds by direct deposit, keep records 6 years (verify), reply to CRA letters. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Tax filing deadlines this year | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/filing-dates.html |
| Free tax clinics eligibility | https://www.canada.ca/en/revenue-agency/services/tax/individuals/community-volunteer-income-tax-program.html |
| GST/HST credit eligibility | https://www.canada.ca/en/revenue-agency/services/child-family-benefits/goods-services-tax-harmonized-sales-tax-gst-hst-credit.html |
| Tuition (T2202) claim rules | https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html |
| Residency status guidance | https://www.canada.ca/en/revenue-agency/services/tax/international-non-residents/information-been-moved/determining-your-residency-status.html |

**Common mistakes and scams box:**
- Skipping filing because income is $0
- Paying a "tax preparer" a percentage of refund
- Missing T2202
- Giving CRA login to a preparer

**Worked example:** Wei earned $9,200 at a campus job, got T4 and T2202 ($7,800 tuition). Illustrate: income tax small/zero, tuition amount carried forward, GST/HST credit eligibility (use CRA calculators; label illustrative).

**Linked app features:** Checklist: file-first-tax-return, confirm-student-tax-slips. Calculator. CRA My Account.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Which slip shows tuition paid? | T2202 | T4; T5; RC62 |
| 2 | recall | You should file a return even with $0 income to: | Qualify for credits and benefits | Avoid visa renewal; Get a SIN; Open a TFSA |
| 3 | scenario | You cannot pay what you owe by April 30. Best step? | File on time anyway and contact CRA about payment | Do not file; File next year; Hide income |
| 4 | scenario | A preparer wants 30% of your refund and your CRA password. You should: | Refuse and use free certified clinics or software | Agree; Send password; Pay in cash |
| 5 | mistake | "Tuition credits are lost if I do not use them this year." What is wrong? | They can usually be carried forward | Nothing; They are refunded in cash; They expire in a week |

**Localization notes:** Keep T4, T2202, NETFILE, NOA. Provide a neutral note: tax systems differ; some home countries tax citizens abroad (US/Eritrea): [VERIFY], do not advise.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Filing Your First Canadian Tax Return (Even With $0 Income) (slug: filing-your-first-return)
GOAL: Why and how to file: slips, deadlines, credits, free help and common newcomer cases.
READ TIME: about 12 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain why filing matters even with low or no income
- Identify T4, T2202 and other slips
- Know the deadline and where to get free help
- Understand residency and first-year basics

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why file: Filing unlocks GST/HST credit, Canada Child Benefit, provincial benefits and builds RRSP/TFSA records. Fines for late filing when you owe.
2. Tax residency in one page: Residents report world income from the date they become resident (verify). Students: significant residential ties. Do not give legal tests beyond CRA wording.
3. Slips you may get: T4 (job), T4A (scholarship/bursary), T2202 (tuition), T5 (interest), T4E. Where to download: employer, school portal, CRA My Account.
4. Deadlines: Usually April 30; June 15 if self-employed but balance still due April 30 (verify yearly). File even if you cannot pay.
5. Student credits: T2202 tuition amounts; claim now or carry forward; Ontario credits (verify). Scholarship exemption (verify).
6. How to file: NETFILE-certified software (some free), CRA online, paper; free tax clinics via Community Volunteer Income Tax Program (income thresholds verify).
7. After filing: Notice of assessment, refunds by direct deposit, keep records 6 years (verify), reply to CRA letters.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Tax filing deadlines this year (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/filing-dates.html)
- Free tax clinics eligibility (source: https://www.canada.ca/en/revenue-agency/services/tax/individuals/community-volunteer-income-tax-program.html)
- GST/HST credit eligibility (source: https://www.canada.ca/en/revenue-agency/services/child-family-benefits/goods-services-tax-harmonized-sales-tax-gst-hst-credit.html)
- Tuition (T2202) claim rules (source: https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html)
- Residency status guidance (source: https://www.canada.ca/en/revenue-agency/services/tax/international-non-residents/information-been-moved/determining-your-residency-status.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Skipping filing because income is $0; Paying a "tax preparer" a percentage of refund; Missing T2202; Giving CRA login to a preparer

WORKED EXAMPLE: Wei earned $9,200 at a campus job, got T4 and T2202 ($7,800 tuition). Illustrate: income tax small/zero, tuition amount carried forward, GST/HST credit eligibility (use CRA calculators; label illustrative). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Which slip shows tuition paid? | CORRECT: T2202 | DISTRACTORS: T4; T5; RC62
2. [recall] You should file a return even with $0 income to: | CORRECT: Qualify for credits and benefits | DISTRACTORS: Avoid visa renewal; Get a SIN; Open a TFSA
3. [scenario] You cannot pay what you owe by April 30. Best step? | CORRECT: File on time anyway and contact CRA about payment | DISTRACTORS: Do not file; File next year; Hide income
4. [scenario] A preparer wants 30% of your refund and your CRA password. You should: | CORRECT: Refuse and use free certified clinics or software | DISTRACTORS: Agree; Send password; Pay in cash
5. [mistake] "Tuition credits are lost if I do not use them this year." What is wrong? | CORRECT: They can usually be carried forward | DISTRACTORS: Nothing; They are refunded in cash; They expire in a week

LOCALIZATION: Keep T4, T2202, NETFILE, NOA. Provide a neutral note: tax systems differ; some home countries tax citizens abroad (US/Eritrea): [VERIFY], do not advise.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.11 `newcomer-benefits-and-credits`: Benefits and Credits for Newcomers: GST/HST Credit, Canada Child Benefit and More

- **Module:** 3 First Canadian Taxes (and SIN)  |  **Status:** NEW  |  **Estimated read time:** 10 min
- **Summary (1 sentence):** Which federal and Ontario benefits exist, how to apply and when they arrive.
- **Learning objectives:**
  - Identify main benefits and basic eligibility
  - Apply for CCB through CRA
  - Understand residency timing
  - Avoid benefit scams

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why benefits exist | Income-tested payments; they need a filed return and your family situation. |
| 2 | GST/HST credit | Quarterly tax-free payment for low and modest income, automatically assessed after filing (verify thresholds and amounts). |
| 3 | Canada Child Benefit | Monthly for children under 18; residency and primary caregiver rules; apply via CRA My Account/RC66 (verify); newcomer evidence; indexed to income. |
| 4 | Ontario benefits | Ontario Trillium Benefit and others via the same tax return (verify names). |
| 5 | Timing for newcomers | Payment starts the month after eligibility is established (verify); put arrival date correctly. |
| 6 | Keeping benefits flowing | Update address and marital status; file each year; respond to review letters. |
| 7 | Scams | Fake "benefit release fee"; real benefits never need a fee. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| CCB eligibility and how to apply | https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview.html |
| GST/HST credit eligibility and dates | https://www.canada.ca/en/revenue-agency/services/child-family-benefits/goods-services-tax-harmonized-sales-tax-gst-hst-credit.html |
| Ontario Trillium Benefit | https://www.ontario.ca/page/ontario-trillium-benefit |
| Newcomer rules | https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html |

**Common mistakes and scams box:**
- Not applying because "my child is not born here"
- Wrong arrival date
- Not updating marital status

**Worked example:** Family with two children (ages 3 and 7) arrives in March; apply in CRA My Account; show a labelled illustrative range, not a promise.

**Linked app features:** Checklist: canada-child-benefit, file-first-tax-return. Family persona.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | CCB is paid to help with: | Cost of raising children under 18 | Rent; Phone bills; Student loans |
| 2 | recall | GST/HST credit is paid: | Quarterly, if eligible | Daily; Yearly in cash; Only to citizens |
| 3 | scenario | You have a newborn. Where do you apply for CCB? | Through CRA (My Account or form) | At the bank; At IRCC only; On a random website |
| 4 | scenario | Someone asks a fee to "release" your benefit. You should: | Refuse: real benefits need no fee | Pay; Send SIN; Send bank PIN |
| 5 | mistake | "No need to file because I got no income." Why is this wrong? | Filing is needed to be assessed for benefits | It is right; Benefits are automatic; CRA files for you |

**Localization notes:** Mention family sponsorship contexts neutrally. Keep CCB, RC66, T1.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Benefits and Credits for Newcomers: GST/HST Credit, Canada Child Benefit and More (slug: newcomer-benefits-and-credits)
GOAL: Which federal and Ontario benefits exist, how to apply and when they arrive.
READ TIME: about 10 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Identify main benefits and basic eligibility
- Apply for CCB through CRA
- Understand residency timing
- Avoid benefit scams

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why benefits exist: Income-tested payments; they need a filed return and your family situation.
2. GST/HST credit: Quarterly tax-free payment for low and modest income, automatically assessed after filing (verify thresholds and amounts).
3. Canada Child Benefit: Monthly for children under 18; residency and primary caregiver rules; apply via CRA My Account/RC66 (verify); newcomer evidence; indexed to income.
4. Ontario benefits: Ontario Trillium Benefit and others via the same tax return (verify names).
5. Timing for newcomers: Payment starts the month after eligibility is established (verify); put arrival date correctly.
6. Keeping benefits flowing: Update address and marital status; file each year; respond to review letters.
7. Scams: Fake "benefit release fee"; real benefits never need a fee.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- CCB eligibility and how to apply (source: https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview.html)
- GST/HST credit eligibility and dates (source: https://www.canada.ca/en/revenue-agency/services/child-family-benefits/goods-services-tax-harmonized-sales-tax-gst-hst-credit.html)
- Ontario Trillium Benefit (source: https://www.ontario.ca/page/ontario-trillium-benefit)
- Newcomer rules (source: https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Not applying because "my child is not born here"; Wrong arrival date; Not updating marital status

WORKED EXAMPLE: Family with two children (ages 3 and 7) arrives in March; apply in CRA My Account; show a labelled illustrative range, not a promise. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] CCB is paid to help with: | CORRECT: Cost of raising children under 18 | DISTRACTORS: Rent; Phone bills; Student loans
2. [recall] GST/HST credit is paid: | CORRECT: Quarterly, if eligible | DISTRACTORS: Daily; Yearly in cash; Only to citizens
3. [scenario] You have a newborn. Where do you apply for CCB? | CORRECT: Through CRA (My Account or form) | DISTRACTORS: At the bank; At IRCC only; On a random website
4. [scenario] Someone asks a fee to "release" your benefit. You should: | CORRECT: Refuse: real benefits need no fee | DISTRACTORS: Pay; Send SIN; Send bank PIN
5. [mistake] "No need to file because I got no income." Why is this wrong? | CORRECT: Filing is needed to be assessed for benefits | DISTRACTORS: It is right; Benefits are automatic; CRA files for you

LOCALIZATION: Mention family sponsorship contexts neutrally. Keep CCB, RC66, T1.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.12 `renting-in-ontario`: Renting in Ontario: Your Rights, Deposits and Credit Checks

- **Module:** 4 Renting in Canada (GTA/Ontario)  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 12 min
- **Summary (1 sentence):** What landlords can ask for, deposit rules, the Standard Lease and what to do if there is a problem.
- **Learning objectives:**
  - State what a landlord may and may not collect
  - Explain the Standard Lease and Landlord and Tenant Board
  - Understand credit checks and alternatives
  - Know basic rights on entry, rent increases and repairs

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | The rental system | Residential Tenancies Act; Landlord and Tenant Board (LTB); who is covered; exceptions (shared kitchen/bathroom with owner). |
| 2 | Deposits | Only a rent deposit up to one month (or one rental period, whichever is less) used for the last month; no damage deposit; key deposit limited to cost (verify). |
| 3 | Standard Lease | Mandatory for most private residential leases since 2018; landlord must give a signed copy within 21 days (verify). Illegal clauses (no pets, guests) are not enforceable (verify). |
| 4 | Applications and credit checks | Landlords may request credit reports and references with consent; they must not collect SIN or ask for bank passwords; Human Rights Code limits discrimination (verify). Alternatives for newcomers: employer letter, bank statements, reference, guarantor, larger deposit is NOT legal beyond limits. |
| 5 | Rent increases and notices | Once every 12 months, with 90 days notice, within yearly guideline for covered units (verify guideline). Notice of entry: 24 hours in writing (verify). |
| 6 | Repairs and problems | Landlord must maintain unit; document; Form T2 (verify); municipal bylaw; LTB process high level. |
| 7 | Ending a tenancy | Notice rules, sublet, assigning; student leases; moving out checklist. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Rent deposits and last month rent | https://www.ontario.ca/page/renting-ontario-your-rights |
| Standard Lease requirement | https://www.ontario.ca/page/guide-standard-lease |
| LTB forms and applications | https://tribunalsontario.ca/ltb/ |
| Annual rent increase guideline | https://www.ontario.ca/page/renting-ontario-your-rights |
| Entry notice rules | https://www.ontario.ca/page/renting-ontario-your-rights |

**Common mistakes and scams box:**
- Paying "key money" or multiple months
- Not getting the lease in writing
- Not getting receipts for rent
- Skipping move-in photos

**Worked example:** Rent $2,100; lawful deposit = one month ($2,100 max) as last month; a landlord asking for $6,300 is outside rules. Use verified guideline for increase example.

**Linked app features:** Checklist: learn-tenant-rights, research-transit-housing. Landlord Credit Progress Report. Map guide.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | The maximum rent deposit in Ontario is generally: | One month rent (or rental period) | Three months; Six months; No limit |
| 2 | recall | Which board handles most landlord-tenant disputes? | Landlord and Tenant Board | CRA; CRTC; Small Claims only |
| 3 | scenario | A landlord asks for first, last and a damage deposit. What is wrong? | Damage deposits are not allowed | Nothing; Last month only is illegal; First is illegal |
| 4 | scenario | You have no credit history. Which is a good alternative to show? | Employer letter, references, bank statements, or Landed report | SIN card scan; Password; Cash in advance for a year |
| 5 | mistake | "Verbal lease is enough." Why is this risky? | You may lose proof of terms; get the Standard Lease in writing | It is safer; Leases are illegal; No difference |

**Localization notes:** Keep "Standard Lease", "Landlord and Tenant Board (LTB)". Farsi/Hindi/Chinese readers: tenancy norms (long deposits, agents fees) differ: say clearly what is lawful in Ontario. Not legal advice wording per product rules.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Renting in Ontario: Your Rights, Deposits and Credit Checks (slug: renting-in-ontario)
GOAL: What landlords can ask for, deposit rules, the Standard Lease and what to do if there is a problem.
READ TIME: about 12 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- State what a landlord may and may not collect
- Explain the Standard Lease and Landlord and Tenant Board
- Understand credit checks and alternatives
- Know basic rights on entry, rent increases and repairs

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. The rental system: Residential Tenancies Act; Landlord and Tenant Board (LTB); who is covered; exceptions (shared kitchen/bathroom with owner).
2. Deposits: Only a rent deposit up to one month (or one rental period, whichever is less) used for the last month; no damage deposit; key deposit limited to cost (verify).
3. Standard Lease: Mandatory for most private residential leases since 2018; landlord must give a signed copy within 21 days (verify). Illegal clauses (no pets, guests) are not enforceable (verify).
4. Applications and credit checks: Landlords may request credit reports and references with consent; they must not collect SIN or ask for bank passwords; Human Rights Code limits discrimination (verify). Alternatives for newcomers: employer letter, bank statements, reference, guarantor, larger deposit is NOT legal beyond limits.
5. Rent increases and notices: Once every 12 months, with 90 days notice, within yearly guideline for covered units (verify guideline). Notice of entry: 24 hours in writing (verify).
6. Repairs and problems: Landlord must maintain unit; document; Form T2 (verify); municipal bylaw; LTB process high level.
7. Ending a tenancy: Notice rules, sublet, assigning; student leases; moving out checklist.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Rent deposits and last month rent (source: https://www.ontario.ca/page/renting-ontario-your-rights)
- Standard Lease requirement (source: https://www.ontario.ca/page/guide-standard-lease)
- LTB forms and applications (source: https://tribunalsontario.ca/ltb/)
- Annual rent increase guideline (source: https://www.ontario.ca/page/renting-ontario-your-rights)
- Entry notice rules (source: https://www.ontario.ca/page/renting-ontario-your-rights)

COMMON MISTAKES / SCAMS to cover (3-4 items): Paying "key money" or multiple months; Not getting the lease in writing; Not getting receipts for rent; Skipping move-in photos

WORKED EXAMPLE: Rent $2,100; lawful deposit = one month ($2,100 max) as last month; a landlord asking for $6,300 is outside rules. Use verified guideline for increase example. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] The maximum rent deposit in Ontario is generally: | CORRECT: One month rent (or rental period) | DISTRACTORS: Three months; Six months; No limit
2. [recall] Which board handles most landlord-tenant disputes? | CORRECT: Landlord and Tenant Board | DISTRACTORS: CRA; CRTC; Small Claims only
3. [scenario] A landlord asks for first, last and a damage deposit. What is wrong? | CORRECT: Damage deposits are not allowed | DISTRACTORS: Nothing; Last month only is illegal; First is illegal
4. [scenario] You have no credit history. Which is a good alternative to show? | CORRECT: Employer letter, references, bank statements, or Landed report | DISTRACTORS: SIN card scan; Password; Cash in advance for a year
5. [mistake] "Verbal lease is enough." Why is this risky? | CORRECT: You may lose proof of terms; get the Standard Lease in writing | DISTRACTORS: It is safer; Leases are illegal; No difference

LOCALIZATION: Keep "Standard Lease", "Landlord and Tenant Board (LTB)". Farsi/Hindi/Chinese readers: tenancy norms (long deposits, agents fees) differ: say clearly what is lawful in Ontario. Not legal advice wording per product rules.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.13 `avoiding-rental-scams`: Avoiding Rental Scams

- **Module:** 4 Renting in Canada (GTA/Ontario)  |  **Status:** EXISTING (expand)  |  **Estimated read time:** 9 min
- **Summary (1 sentence):** Red flags, safe viewing and payment practices and what to do if you were scammed.
- **Learning objectives:**
  - Recognise 6 common rental scam patterns
  - Verify a listing and landlord
  - Choose safe payment methods
  - Report and recover

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why newcomers are targeted | Urgency, language gaps, distance, high rents. Scammers copy real listings. |
| 2 | Red flags | Rent far below market, landlord "abroad", keys by courier, pressure, only e-Transfer, no viewing, deposit before viewing, photos reused (reverse image search). |
| 3 | Verify the listing | Search address and photos, check ownership, talk to the building, ask for ID, never rent unseen without live video + a trusted person. |
| 4 | Safe payment | Payment traceable (e-Transfer to a verified name, bank draft), get a receipt, lease signed first; never gift cards, crypto, wire to unknown. |
| 5 | Roommate and sublet scams | Fake roommate ads, advance fee, "rent-to-own". Student housing portals. |
| 6 | If it happens | Stop contact, call bank, report to Canadian Anti-Fraud Centre and local police, save evidence; ID theft steps. |
| 7 | Practice check | A 4-line checklist to run before any deposit. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Rental fraud warnings | https://antifraudcentre-centreantifraude.ca |
| Tenant deposit rules | https://www.ontario.ca/page/renting-ontario-your-rights |
| Reporting fraud | https://antifraudcentre-centreantifraude.ca |

**Common mistakes and scams box:**
- Sending a "holding deposit" for an unseen unit
- Using a link sent by a stranger to "verify" payment
- Sharing passport scans to unknown people

**Worked example:** Listing: $1,100 one-bedroom downtown when similar units are $2,200; "owner overseas", wants $1,100 e-Transfer for keys by courier. Walk through the red flags.

**Linked app features:** Checklist: build-rental-dossier. Map guide. fraud-and-scam-awareness.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Which payment method is a scam red flag? | Gift cards | Bank draft with receipt; e-Transfer after lease signed; Cheque after viewing |
| 2 | scenario | Landlord is abroad and sends keys by courier after you pay. You should: | Walk away | Pay; Pay half; Wire the money |
| 3 | scenario | You paid and then found the listing was fake. First step? | Contact your bank and report to the fraud centre | Do nothing; Pay again; Share more ID |
| 4 | recall | Before paying a deposit you should: | View the unit and get a written lease | Pay for a priority; Send SIN; Trust the photos |
| 5 | mistake | "Rent is very cheap, it must be a bargain; pay fast." What is wrong? | Cheap rent plus urgency is a classic scam pattern | Nothing; Fast is safer; Cheap is always legit |

**Localization notes:** Mention WeChat/WhatsApp group posts (zh, fa, hi) as common channels for both help and scams; do not accuse groups.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Avoiding Rental Scams (slug: avoiding-rental-scams)
GOAL: Red flags, safe viewing and payment practices and what to do if you were scammed.
READ TIME: about 9 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Recognise 6 common rental scam patterns
- Verify a listing and landlord
- Choose safe payment methods
- Report and recover

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why newcomers are targeted: Urgency, language gaps, distance, high rents. Scammers copy real listings.
2. Red flags: Rent far below market, landlord "abroad", keys by courier, pressure, only e-Transfer, no viewing, deposit before viewing, photos reused (reverse image search).
3. Verify the listing: Search address and photos, check ownership, talk to the building, ask for ID, never rent unseen without live video + a trusted person.
4. Safe payment: Payment traceable (e-Transfer to a verified name, bank draft), get a receipt, lease signed first; never gift cards, crypto, wire to unknown.
5. Roommate and sublet scams: Fake roommate ads, advance fee, "rent-to-own". Student housing portals.
6. If it happens: Stop contact, call bank, report to Canadian Anti-Fraud Centre and local police, save evidence; ID theft steps.
7. Practice check: A 4-line checklist to run before any deposit.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Rental fraud warnings (source: https://antifraudcentre-centreantifraude.ca)
- Tenant deposit rules (source: https://www.ontario.ca/page/renting-ontario-your-rights)
- Reporting fraud (source: https://antifraudcentre-centreantifraude.ca)

COMMON MISTAKES / SCAMS to cover (3-4 items): Sending a "holding deposit" for an unseen unit; Using a link sent by a stranger to "verify" payment; Sharing passport scans to unknown people

WORKED EXAMPLE: Listing: $1,100 one-bedroom downtown when similar units are $2,200; "owner overseas", wants $1,100 e-Transfer for keys by courier. Walk through the red flags. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Which payment method is a scam red flag? | CORRECT: Gift cards | DISTRACTORS: Bank draft with receipt; e-Transfer after lease signed; Cheque after viewing
2. [scenario] Landlord is abroad and sends keys by courier after you pay. You should: | CORRECT: Walk away | DISTRACTORS: Pay; Pay half; Wire the money
3. [scenario] You paid and then found the listing was fake. First step? | CORRECT: Contact your bank and report to the fraud centre | DISTRACTORS: Do nothing; Pay again; Share more ID
4. [recall] Before paying a deposit you should: | CORRECT: View the unit and get a written lease | DISTRACTORS: Pay for a priority; Send SIN; Trust the photos
5. [mistake] "Rent is very cheap, it must be a bargain; pay fast." What is wrong? | CORRECT: Cheap rent plus urgency is a classic scam pattern | DISTRACTORS: Nothing; Fast is safer; Cheap is always legit

LOCALIZATION: Mention WeChat/WhatsApp group posts (zh, fa, hi) as common channels for both help and scams; do not accuse groups.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.14 `rental-applications-and-dossier`: Build Your Rental Application: Documents, References and Credit Alternatives

- **Module:** 4 Renting in Canada (GTA/Ontario)  |  **Status:** NEW  |  **Estimated read time:** 9 min
- **Summary (1 sentence):** What a strong newcomer rental application contains and how to share it safely.
- **Learning objectives:**
  - List common application documents
  - Protect sensitive data
  - Explain what to offer with no Canadian credit history
  - Use the Landed report

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | What landlords look for | Ability to pay, stability, references. Rent about 30% of income is common guidance (verify). |
| 2 | Document list | ID, proof of income or enrolment, bank statements, reference letters, employer letter, previous landlord, co-signer. Merge into one PDF; label. |
| 3 | Protect your data | Redact account numbers and SIN; send via secure link; avoid sending to unverified emails; ask what will be done with data. |
| 4 | No credit history | Letter explaining arrival date, proof of savings, guarantor, reference from school/employer, Landed Credit Progress Report (what it shows and what it does not). |
| 5 | The conversation | Sample email in plain language; viewing questions; questions to ask the landlord. |
| 6 | After approval | Lease review, deposit, insurance, move-in inspection. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| What landlords may ask | https://www.ontario.ca/page/renting-ontario-your-rights |
| Standard lease | https://www.ontario.ca/page/guide-standard-lease |
| Privacy of personal info | https://www.priv.gc.ca |

**Common mistakes and scams box:**
- Sending unredacted statements
- Applying without budget check
- Not reading lease before signing

**Worked example:** Sample application list for a student on $24,000/year funds + $1,100/month job: monthly budget vs rent $1,500.

**Linked app features:** Checklist: build-rental-dossier, generate-landlord-report. Landlord Credit Progress Report. Budget calculator.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Which document helps show ability to pay? | Employer letter or bank statements | SIN card; Phone password; Gym card |
| 2 | recall | What should you redact before sharing statements? | Account numbers and unrelated transactions | Your name; Dates; Bank logo |
| 3 | scenario | No credit history: best step? | Provide references and proof of funds and income | Skip the application; Pay a year upfront; Fake a score |
| 4 | scenario | A landlord asks for your SIN for a credit check. You should: | Ask why and offer alternatives; do not send it by email | Send it; Send a photo; Send a friend's SIN |
| 5 | mistake | Sending one file with all documents to an unknown email is a mistake because: | It risks identity theft | It is faster; Landlords insist; There is no risk |

**Localization notes:** Keep "rental dossier" explained as application package.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Build Your Rental Application: Documents, References and Credit Alternatives (slug: rental-applications-and-dossier)
GOAL: What a strong newcomer rental application contains and how to share it safely.
READ TIME: about 9 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- List common application documents
- Protect sensitive data
- Explain what to offer with no Canadian credit history
- Use the Landed report

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. What landlords look for: Ability to pay, stability, references. Rent about 30% of income is common guidance (verify).
2. Document list: ID, proof of income or enrolment, bank statements, reference letters, employer letter, previous landlord, co-signer. Merge into one PDF; label.
3. Protect your data: Redact account numbers and SIN; send via secure link; avoid sending to unverified emails; ask what will be done with data.
4. No credit history: Letter explaining arrival date, proof of savings, guarantor, reference from school/employer, Landed Credit Progress Report (what it shows and what it does not).
5. The conversation: Sample email in plain language; viewing questions; questions to ask the landlord.
6. After approval: Lease review, deposit, insurance, move-in inspection.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- What landlords may ask (source: https://www.ontario.ca/page/renting-ontario-your-rights)
- Standard lease (source: https://www.ontario.ca/page/guide-standard-lease)
- Privacy of personal info (source: https://www.priv.gc.ca)

COMMON MISTAKES / SCAMS to cover (3-4 items): Sending unredacted statements; Applying without budget check; Not reading lease before signing

WORKED EXAMPLE: Sample application list for a student on $24,000/year funds + $1,100/month job: monthly budget vs rent $1,500. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Which document helps show ability to pay? | CORRECT: Employer letter or bank statements | DISTRACTORS: SIN card; Phone password; Gym card
2. [recall] What should you redact before sharing statements? | CORRECT: Account numbers and unrelated transactions | DISTRACTORS: Your name; Dates; Bank logo
3. [scenario] No credit history: best step? | CORRECT: Provide references and proof of funds and income | DISTRACTORS: Skip the application; Pay a year upfront; Fake a score
4. [scenario] A landlord asks for your SIN for a credit check. You should: | CORRECT: Ask why and offer alternatives; do not send it by email | DISTRACTORS: Send it; Send a photo; Send a friend's SIN
5. [mistake] Sending one file with all documents to an unknown email is a mistake because: | CORRECT: It risks identity theft | DISTRACTORS: It is faster; Landlords insist; There is no risk

LOCALIZATION: Keep "rental dossier" explained as application package.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.15 `health-coverage-ohip-uhip`: Health Coverage in Ontario: OHIP, UHIP and Private Insurance

- **Module:** 5 Settling In: Health, Phone & Transit (NEW module)  |  **Status:** NEW  |  **Estimated read time:** 9 min
- **Summary (1 sentence):** Who gets OHIP, how students use UHIP, how to apply and what is not covered.
- **Learning objectives:**
  - Explain OHIP vs UHIP vs private insurance
  - Describe how to apply and what ID is required
  - Know what is not covered (dental, drugs, vision)
  - Find walk-in care and telehealth

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | How health care is organised | Provincial coverage; a health card is not a bank card. Ontario Health Card number is sensitive. |
| 2 | OHIP eligibility | Residents, PRs, many work-permit holders; check ServiceOntario; wait period rules (verify current). |
| 3 | UHIP for international students | Mandatory at many Ontario universities; included in fees; how to enrol (verify per school). |
| 4 | Applying for OHIP | Documents, in person at ServiceOntario, photo and card timeline (verify). |
| 5 | What is not covered | Dental, prescription drugs outside programs, vision, ambulance fees (verify), private rooms; supplemental insurance, student plans, Ontario Drug Benefit and OHIP+ (verify). |
| 6 | Getting care | Family doctor, nurse practitioner, walk-in clinic, pharmacy, 811 Health Connect, ER. Telehealth. |
| 7 | Safe handling | Do not share health card number; scams. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| OHIP eligibility and application | https://www.ontario.ca/page/apply-ohip-and-get-health-card |
| UHIP enrolment | https://www.uhip.ca |
| Wait periods | https://www.ontario.ca/page/apply-ohip-and-get-health-card |

**Common mistakes and scams box:**
- Assuming coverage starts immediately
- Not enrolling in school plan
- Using ER for minor cases

**Worked example:** Study permit student: UHIP included in tuition fees; show how card/coverage works (use verified description).

**Linked app features:** Checklist: setup-health-coverage. Health coverage guide. Map: ServiceOntario.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | UHIP is for: | International students at participating schools | All tourists; Canadian citizens; Employers |
| 2 | recall | OHIP is administered by: | The Ontario government | CRA; Banks; Landlords |
| 3 | scenario | You have no OHIP yet and need care. First step? | Check your school or private plan and ask clinics about fees | Ignore symptoms; Borrow a card; Go abroad |
| 4 | scenario | Which is usually NOT covered by OHIP? | Routine dental care | Doctor visit; Hospital stay; Emergency care |
| 5 | mistake | Sharing your health card photo on social media is a mistake because: | It can be used for identity fraud | Nothing; It expires; It cancels coverage |

**Localization notes:** Keep OHIP, UHIP, ServiceOntario. Not medical advice. Province-agnostic note: other provinces have different plans.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Health Coverage in Ontario: OHIP, UHIP and Private Insurance (slug: health-coverage-ohip-uhip)
GOAL: Who gets OHIP, how students use UHIP, how to apply and what is not covered.
READ TIME: about 9 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Explain OHIP vs UHIP vs private insurance
- Describe how to apply and what ID is required
- Know what is not covered (dental, drugs, vision)
- Find walk-in care and telehealth

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. How health care is organised: Provincial coverage; a health card is not a bank card. Ontario Health Card number is sensitive.
2. OHIP eligibility: Residents, PRs, many work-permit holders; check ServiceOntario; wait period rules (verify current).
3. UHIP for international students: Mandatory at many Ontario universities; included in fees; how to enrol (verify per school).
4. Applying for OHIP: Documents, in person at ServiceOntario, photo and card timeline (verify).
5. What is not covered: Dental, prescription drugs outside programs, vision, ambulance fees (verify), private rooms; supplemental insurance, student plans, Ontario Drug Benefit and OHIP+ (verify).
6. Getting care: Family doctor, nurse practitioner, walk-in clinic, pharmacy, 811 Health Connect, ER. Telehealth.
7. Safe handling: Do not share health card number; scams.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- OHIP eligibility and application (source: https://www.ontario.ca/page/apply-ohip-and-get-health-card)
- UHIP enrolment (source: https://www.uhip.ca)
- Wait periods (source: https://www.ontario.ca/page/apply-ohip-and-get-health-card)

COMMON MISTAKES / SCAMS to cover (3-4 items): Assuming coverage starts immediately; Not enrolling in school plan; Using ER for minor cases

WORKED EXAMPLE: Study permit student: UHIP included in tuition fees; show how card/coverage works (use verified description). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] UHIP is for: | CORRECT: International students at participating schools | DISTRACTORS: All tourists; Canadian citizens; Employers
2. [recall] OHIP is administered by: | CORRECT: The Ontario government | DISTRACTORS: CRA; Banks; Landlords
3. [scenario] You have no OHIP yet and need care. First step? | CORRECT: Check your school or private plan and ask clinics about fees | DISTRACTORS: Ignore symptoms; Borrow a card; Go abroad
4. [scenario] Which is usually NOT covered by OHIP? | CORRECT: Routine dental care | DISTRACTORS: Doctor visit; Hospital stay; Emergency care
5. [mistake] Sharing your health card photo on social media is a mistake because: | CORRECT: It can be used for identity fraud | DISTRACTORS: Nothing; It expires; It cancels coverage

LOCALIZATION: Keep OHIP, UHIP, ServiceOntario. Not medical advice. Province-agnostic note: other provinces have different plans.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.16 `phone-and-transit-setup`: Phone Plans and GTA Transit: Contracts, PRESTO and Student Passes

- **Module:** 5 Settling In: Health, Phone & Transit (NEW module)  |  **Status:** NEW  |  **Estimated read time:** 11 min
- **Summary (1 sentence):** How to choose a phone plan without getting trapped and how to pay for transit in the GTA.
- **Learning objectives:**
  - Compare postpaid, prepaid and bring-your-own-device
  - Understand contract rights under the Wireless Code
  - Set up PRESTO and find discounts
  - Plan a commute

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Phone plan types | Postpaid, prepaid, flanker brands, eSIM, data amounts (illustrative ranges). |
| 2 | Contracts and device financing | Wireless Code: device financing terms, trial period, unlock rules, caps on extra charges (verify). |
| 3 | Phone bill and credit | Autopay; link to credit-builder: what reports and what does not. |
| 4 | Hidden costs | Roaming, overage, activation, early cancellation, bundled devices. |
| 5 | PRESTO | Card or tap with contactless payment, fare types, transfers across GTA agencies (verify), registering the card for balance protection. |
| 6 | Student and low-income discounts | Post-secondary passes (U-Pass), youth/senior discounts, Fair Pass in Toronto (verify). |
| 7 | Plan your commute | TTC, GO, MiWay, YRT, Brampton Transit; use agency trip planners; cost per month estimate. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Wireless Code consumer rights | https://crtc.gc.ca |
| PRESTO card fees and fare rules | https://www.prestocard.ca |
| Toronto transit fares | https://www.ttc.ca |
| GO fares | https://www.gotransit.com |

**Common mistakes and scams box:**
- Signing a two-year device plan without reading
- Not registering PRESTO
- Assuming prepaid builds credit

**Worked example:** Two plans with same data: prepaid $35/mo vs postpaid $55 including $20 device payment; show 24-month total (illustrative).

**Linked app features:** Checklist: get-phone-plan, setup-presto, research-transit-housing, enable-phone-bill-reporting. Transit guide with map. Budget calculator.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | PRESTO is: | A fare payment card for many GTA transit agencies | A bank account; A phone plan; A tax form |
| 2 | recall | Which body sets rules for wireless contracts? | CRTC (Wireless Code) | CRA; OHIP; FCAC only |
| 3 | scenario | A store pushes a 24-month plan with a new phone. First question? | What is the total cost over the term and cancellation fee? | What colour?; Can I skip ID?; Is it free? |
| 4 | scenario | You lost your registered PRESTO card. What helps? | Registered card balance can be transferred | Nothing can be done; Pay the bank; Wait one year |
| 5 | mistake | "Prepaid will build my credit." What is wrong? | Prepaid usually does not report to credit bureaus | It always does; Only on Mondays; It builds TFSA |

**Localization notes:** Keep PRESTO, TTC, GO, eSIM, CRTC. Province-agnostic: leave placeholders for transit agency per region.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Phone Plans and GTA Transit: Contracts, PRESTO and Student Passes (slug: phone-and-transit-setup)
GOAL: How to choose a phone plan without getting trapped and how to pay for transit in the GTA.
READ TIME: about 11 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Compare postpaid, prepaid and bring-your-own-device
- Understand contract rights under the Wireless Code
- Set up PRESTO and find discounts
- Plan a commute

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Phone plan types: Postpaid, prepaid, flanker brands, eSIM, data amounts (illustrative ranges).
2. Contracts and device financing: Wireless Code: device financing terms, trial period, unlock rules, caps on extra charges (verify).
3. Phone bill and credit: Autopay; link to credit-builder: what reports and what does not.
4. Hidden costs: Roaming, overage, activation, early cancellation, bundled devices.
5. PRESTO: Card or tap with contactless payment, fare types, transfers across GTA agencies (verify), registering the card for balance protection.
6. Student and low-income discounts: Post-secondary passes (U-Pass), youth/senior discounts, Fair Pass in Toronto (verify).
7. Plan your commute: TTC, GO, MiWay, YRT, Brampton Transit; use agency trip planners; cost per month estimate.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Wireless Code consumer rights (source: https://crtc.gc.ca)
- PRESTO card fees and fare rules (source: https://www.prestocard.ca)
- Toronto transit fares (source: https://www.ttc.ca)
- GO fares (source: https://www.gotransit.com)

COMMON MISTAKES / SCAMS to cover (3-4 items): Signing a two-year device plan without reading; Not registering PRESTO; Assuming prepaid builds credit

WORKED EXAMPLE: Two plans with same data: prepaid $35/mo vs postpaid $55 including $20 device payment; show 24-month total (illustrative). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] PRESTO is: | CORRECT: A fare payment card for many GTA transit agencies | DISTRACTORS: A bank account; A phone plan; A tax form
2. [recall] Which body sets rules for wireless contracts? | CORRECT: CRTC (Wireless Code) | DISTRACTORS: CRA; OHIP; FCAC only
3. [scenario] A store pushes a 24-month plan with a new phone. First question? | CORRECT: What is the total cost over the term and cancellation fee? | DISTRACTORS: What colour?; Can I skip ID?; Is it free?
4. [scenario] You lost your registered PRESTO card. What helps? | CORRECT: Registered card balance can be transferred | DISTRACTORS: Nothing can be done; Pay the bank; Wait one year
5. [mistake] "Prepaid will build my credit." What is wrong? | CORRECT: Prepaid usually does not report to credit bureaus | DISTRACTORS: It always does; Only on Mondays; It builds TFSA

LOCALIZATION: Keep PRESTO, TTC, GO, eSIM, CRTC. Province-agnostic: leave placeholders for transit agency per region.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.17 `building-your-first-budget`: Build Your First Canadian Budget

- **Module:** 6 Money Safety & Budgeting (NEW module)  |  **Status:** NEW  |  **Estimated read time:** 10 min
- **Summary (1 sentence):** A simple budget method, typical costs in the GTA and tracking tips.
- **Learning objectives:**
  - List fixed vs variable costs
  - Use a simple framework (needs, wants, savings)
  - Plan for first-term and winter costs
  - Set a savings target

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why budget | Know where money goes; Canada costs: taxes, rent, phone, winter clothes. |
| 2 | Income and net pay | Gross vs net, source deductions (CPP, EI, income tax) and student funds; pay frequency. |
| 3 | Fixed costs | Rent, utilities, phone, insurance (tenant insurance), transit. GTA typical ranges (verify with sources like CMHC). |
| 4 | Variable costs | Groceries, eating out, clothes, remittance, fun. Winter costs. |
| 5 | A simple method | 50/30/20 style with caveats; zero-based; envelope. |
| 6 | Emergency fund | Starting target ($500 then 1 month); where to hold. |
| 7 | Track and adjust | Weekly 10-minute check; bank app categories; FCAC budget tools. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Budgeting tools | https://www.canada.ca/en/financial-consumer-agency.html |
| Average rent data | https://www.cmhc-schl.gc.ca |
| CPP/EI deduction rates | https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html |

**Common mistakes and scams box:**
- Forgetting irregular costs
- No emergency fund
- Using credit for rent

**Worked example:** Student with $1,900/month: rent share $950, food $350, phone $45, transit $156, savings... compute (illustrative).

**Linked app features:** Budget calculator (Feature). Checklist: research-transit-housing. Credit Builder.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Net pay is: | Pay after deductions | Pay before tax; Your bonus; Your rent |
| 2 | recall | Fixed costs include: | Rent | Groceries only; Restaurants; Gifts |
| 3 | scenario | Income $2,000, rent $1,200. Rent share is: | 60% | 6%; 30%; 120% |
| 4 | scenario | First savings goal for a newcomer? | A small emergency fund | A car; A TFSA stock pick; Nothing |
| 5 | mistake | "Skip tracking: I remember everything." Why risky? | Small purchases add up unseen | Nothing; Banks track it; It is required |

**Localization notes:** Currency labelled CAD. Avoid idioms like "tighten your belt".

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Build Your First Canadian Budget (slug: building-your-first-budget)
GOAL: A simple budget method, typical costs in the GTA and tracking tips.
READ TIME: about 10 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- List fixed vs variable costs
- Use a simple framework (needs, wants, savings)
- Plan for first-term and winter costs
- Set a savings target

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why budget: Know where money goes; Canada costs: taxes, rent, phone, winter clothes.
2. Income and net pay: Gross vs net, source deductions (CPP, EI, income tax) and student funds; pay frequency.
3. Fixed costs: Rent, utilities, phone, insurance (tenant insurance), transit. GTA typical ranges (verify with sources like CMHC).
4. Variable costs: Groceries, eating out, clothes, remittance, fun. Winter costs.
5. A simple method: 50/30/20 style with caveats; zero-based; envelope.
6. Emergency fund: Starting target ($500 then 1 month); where to hold.
7. Track and adjust: Weekly 10-minute check; bank app categories; FCAC budget tools.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Budgeting tools (source: https://www.canada.ca/en/financial-consumer-agency.html)
- Average rent data (source: https://www.cmhc-schl.gc.ca)
- CPP/EI deduction rates (source: https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Forgetting irregular costs; No emergency fund; Using credit for rent

WORKED EXAMPLE: Student with $1,900/month: rent share $950, food $350, phone $45, transit $156, savings... compute (illustrative). Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Net pay is: | CORRECT: Pay after deductions | DISTRACTORS: Pay before tax; Your bonus; Your rent
2. [recall] Fixed costs include: | CORRECT: Rent | DISTRACTORS: Groceries only; Restaurants; Gifts
3. [scenario] Income $2,000, rent $1,200. Rent share is: | CORRECT: 60% | DISTRACTORS: 6%; 30%; 120%
4. [scenario] First savings goal for a newcomer? | CORRECT: A small emergency fund | DISTRACTORS: A car; A TFSA stock pick; Nothing
5. [mistake] "Skip tracking: I remember everything." Why risky? | CORRECT: Small purchases add up unseen | DISTRACTORS: Nothing; Banks track it; It is required

LOCALIZATION: Currency labelled CAD. Avoid idioms like "tighten your belt".

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

### 4.18 `fraud-and-scam-awareness`: Protect Yourself: Fraud and Scam Awareness for Newcomers

- **Module:** 6 Money Safety & Budgeting (NEW module)  |  **Status:** NEW  |  **Estimated read time:** 9 min
- **Summary (1 sentence):** Common scams aimed at newcomers, red flags and what to do if it happens.
- **Learning objectives:**
  - Recognise 6 common scams
  - Use a 3-step pause-verify-report habit
  - Secure accounts
  - Report fraud

**Section-by-section outline**

| # | Section | Key points and Canada-specific facts |
|---|---|---|
| 1 | Why newcomers are targeted | Unfamiliar systems, language, urgency. |
| 2 | Government impersonation | CRA, IRCC, police, immigration threats; no gift cards; fees. |
| 3 | Job and rental scams | Fake job, advance fee, cheque overpayment, rental scams link. |
| 4 | Phishing and texts | Links, e-Transfer, bank spoof; verify by calling the official number. |
| 5 | Romance, investment and crypto | Pig-butchering style; guaranteed returns. |
| 6 | Protect your accounts | 2-step verification, passwords manager, freeze credit options (verify), do not share codes. |
| 7 | If you were scammed | Stop, call bank, report to CAFC, police, credit bureaus; keep evidence. |

**Facts the writer MUST verify (with official source)**

| Fact | Source URL (starting point) |
|---|---|
| Fraud types and reporting | https://antifraudcentre-centreantifraude.ca |
| Scam reporting number | https://antifraudcentre-centreantifraude.ca |
| CRA scam examples | https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html |
| IRCC fraud warnings | https://www.canada.ca/en/immigration-refugees-citizenship.html |

**Common mistakes and scams box:**
- Paying to "speed up" immigration
- Sharing one-time codes
- Clicking links in texts

**Worked example:** Text: "CRA refund $389, click to claim": walk through verification steps.

**Linked app features:** Checklist: apply-for-sin, open-chequing-account. All lessons link here.

**Quiz draft (5 questions; correct answer then 3 distractor ideas)**

| # | Type | Question stem | Correct answer | Distractor ideas |
|---|---|---|---|---|
| 1 | recall | Does CRA accept payment by gift card? | No | Yes; Only in December; Only in person |
| 2 | recall | Where do you report fraud in Canada? | Canadian Anti-Fraud Centre | Social media; IRCC only; Your landlord |
| 3 | scenario | A text with a link says your bank account is locked. You should: | Call the bank using the number on your card | Click the link; Reply with your PIN; Ignore all banks |
| 4 | scenario | Someone offers a job after you pay a training fee. You should: | Treat as a red flag and refuse | Pay; Pay half; Send SIN |
| 5 | mistake | "Share the verification code so they can help." Why wrong? | Codes give access to your account; nobody legitimate asks | Right; Everyone asks; Banks require it |

**Localization notes:** Include scam text examples in all 6 languages only after native review; scams often spread via WeChat/WhatsApp.

**ChatGPT prompt (paste with the master system prompt in section 5):**

```text
You are writing one lesson for "Landed", a free money and credit starter app for newcomers to Canada (international students, work-permit holders, permanent residents, families; Ontario/GTA first). The lesson will be translated into Farsi, French, Simplified Chinese, Hindi and Spanish, so write simply.

LESSON: Protect Yourself: Fraud and Scam Awareness for Newcomers (slug: fraud-and-scam-awareness)
GOAL: Common scams aimed at newcomers, red flags and what to do if it happens.
READ TIME: about 9 minutes, 5-7 sections, 150-250 words per section, about 1,000-1,600 words in total.
READING LEVEL: about grade 8. Sentences under 20 words. No idioms, slang or sports metaphors. Spell out acronyms on first use. Use "you". Calm and respectful tone.

LEARNING OBJECTIVES:
- Recognise 6 common scams
- Use a 3-step pause-verify-report habit
- Secure accounts
- Report fraud

OUTLINE (follow this order; you may merge or split only if you keep every point):
1. Why newcomers are targeted: Unfamiliar systems, language, urgency.
2. Government impersonation: CRA, IRCC, police, immigration threats; no gift cards; fees.
3. Job and rental scams: Fake job, advance fee, cheque overpayment, rental scams link.
4. Phishing and texts: Links, e-Transfer, bank spoof; verify by calling the official number.
5. Romance, investment and crypto: Pig-butchering style; guaranteed returns.
6. Protect your accounts: 2-step verification, passwords manager, freeze credit options (verify), do not share codes.
7. If you were scammed: Stop, call bank, report to CAFC, police, credit bureaus; keep evidence.

FACTS TO VERIFY (use these official sources; if you are not certain of a number, date, rate, limit or rule, write [VERIFY: what to check] instead of guessing):
- Fraud types and reporting (source: https://antifraudcentre-centreantifraude.ca)
- Scam reporting number (source: https://antifraudcentre-centreantifraude.ca)
- CRA scam examples (source: https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html)
- IRCC fraud warnings (source: https://www.canada.ca/en/immigration-refugees-citizenship.html)

COMMON MISTAKES / SCAMS to cover (3-4 items): Paying to "speed up" immigration; Sharing one-time codes; Clicking links in texts

WORKED EXAMPLE: Text: "CRA refund $389, click to claim": walk through verification steps. Use a named fictional learner, Canadian dollars and show each calculation step. Label numbers as illustrative unless from an official source.

QUIZ: write exactly 5 questions based on these seeds (2 recall, 2 scenario, 1 mistake-spotting). 4 options each, one correct, plausible distractors of similar length, vary the correct position across questions, 1-2 sentence explanation that points to a section.
1. [recall] Does CRA accept payment by gift card? | CORRECT: No | DISTRACTORS: Yes; Only in December; Only in person
2. [recall] Where do you report fraud in Canada? | CORRECT: Canadian Anti-Fraud Centre | DISTRACTORS: Social media; IRCC only; Your landlord
3. [scenario] A text with a link says your bank account is locked. You should: | CORRECT: Call the bank using the number on your card | DISTRACTORS: Click the link; Reply with your PIN; Ignore all banks
4. [scenario] Someone offers a job after you pay a training fee. You should: | CORRECT: Treat as a red flag and refuse | DISTRACTORS: Pay; Pay half; Send SIN
5. [mistake] "Share the verification code so they can help." Why wrong? | CORRECT: Codes give access to your account; nobody legitimate asks | DISTRACTORS: Right; Everyone asks; Banks require it

LOCALIZATION: Include scam text examples in all 6 languages only after native review; scams often spread via WeChat/WhatsApp.

RULES: Bank-agnostic and no brand recommendations. Never ask the learner for a SIN and never include a real-looking SIN. Do not give personal financial, tax, immigration or legal advice; teach general information. Every section ends with a one-line "doThis" action. Include a footer note in the example field is NOT needed; the app adds the disclaimer.

OUTPUT: return ONLY valid JSON with exactly these keys: {"slug","title","summary","readMinutes","sections":[{"heading","body","doThis"}],"keyTerms":[{"term","definition","keepEnglish"}],"mistakes":[""],"example":"","sources":[{"title","url","lastVerified"}],"quiz":[{"prompt","options":[4 strings],"correctIndex":0-3,"explanation":""}]}. "sources" must list official URLs with "lastVerified" as YYYY-MM-DD (use [VERIFY] if you cannot confirm). keyTerms: 4-8 items; set keepEnglish true for terms that must stay in English.
```

---

## 5. Master system prompt

Paste once as the system / custom instruction (or at the start of each new chat), then paste a lesson prompt from section 4.

```text
You are a senior plain-language content writer for "Landed", a free app that helps newcomers to Canada manage money and credit. Your readers are international students, work-permit holders, new permanent residents and families. Many read English as a second language and will read translations in Farsi, French, Simplified Chinese, Hindi and Spanish.

NON-NEGOTIABLE RULES
1. Accuracy: Use only facts you are certain about from official Canadian sources (canada.ca, ontario.ca, CRA, FCAC, CDIC, DICO, Equifax Canada, TransUnion Canada, Landlord and Tenant Board, CRTC). If you are not certain of any number, date, rate, limit, fee, deadline or rule, write [VERIFY: short description of what to check] in place of the claim. Never invent URLs, statistics, bank fees or quotes. Do not state anything about "this year" without marking it [VERIFY].
2. Neutrality: Do not recommend, rank or name any bank, card, telecom company, app or financial product. Describe types and criteria instead. No affiliate or promotional language.
3. Privacy and safety: Never ask the reader to enter, upload or share a Social Insurance Number (SIN) or any ID number. Examples must not contain real-looking personal numbers. Teach who may ask for a SIN and how to refuse politely.
4. Not advice: Teach general information. Do not tell the reader what to buy, invest in or sign. Use phrases like "many newcomers choose" and "ask yourself". Do not give legal, tax or immigration advice.
5. Plain language: grade 8 reading level, sentences under 20 words, short paragraphs, active voice, concrete examples. No idioms, no slang, no humour that depends on culture, no sports or war metaphors. Define each technical term once, in plain words, at first use. Keep official names in English: SIN, CRA, TFSA, RRSP, FHSA, OHIP, UHIP, PRESTO, CDIC, Equifax, TransUnion, Interac e-Transfer, T4, T2202.
6. Respect: Do not assume the reader's religion, culture, income or country. Do not stereotype. Acknowledge that the system may be unfamiliar and that asking questions is normal.
7. Structure: Follow the user's outline and JSON schema exactly. Every section ends with a one-line "doThis" action in the imperative. Include a worked example with named fictional person, Canadian dollars and step-by-step calculation, labelled as illustrative.
8. Output: Return ONLY valid JSON (no markdown fences, no commentary). If anything is uncertain, keep the [VERIFY: ...] marker inside the JSON string so a human can fix it.
9. Before finishing, silently check: all outline points covered, no brand names, no SIN request, no unverified numbers, 5 quiz questions with 4 options and correctIndex, explanations point to a section.
```

---

## 6. Review checklist (owner QA for each generated lesson)

Copy per lesson. A lesson ships only when every box is checked.

**Facts and sources**
- [ ] Every `[VERIFY: ...]` marker is resolved against the official page and removed; the page was opened by a human (not only by ChatGPT).
- [ ] Each number (limits, fees, rates, ages, days, thresholds) matches the cited page today; `lastVerified` date is set to the day checked.
- [ ] Every URL opens (no 404, no login wall) and is on an allowed official domain.
- [ ] Province-specific rules are inside labelled "In Ontario" text.
- [ ] No claim that something is "always" or "guaranteed" unless the source says so.
- [ ] Yearly values (TFSA limit, rent increase guideline, filing deadlines, GST/HST amounts) are either removed, or flagged for annual refresh in a tracking list.

**Safety and neutrality**
- [ ] No request for, or example of, a SIN or other ID number; lesson says Landed never asks for it.
- [ ] No bank, card, carrier or product is named or ranked; no sponsored language.
- [ ] No personal financial, tax, immigration or legal advice; wording is "many people", "options".
- [ ] Scam sections do not teach how to commit fraud and include where to report.

**Readability and format**
- [ ] 5-7 sections, 150-250 words each, each ends with `doThis`; total about 1,000-1,600 words.
- [ ] Grade 8 or lower (paste into a readability tool; target Flesch-Kincaid 8 or below); sentences under 20 words.
- [ ] No idioms, metaphors, slang, jokes, sports terms.
- [ ] Acronyms are spelled out once; key terms strip has 4-8 items.
- [ ] Worked example has named person, CAD, calculations that add up (recompute by hand).

**Quiz**
- [ ] 5 questions (2 recall, 2 scenario, 1 mistake-spotting), 4 options, exactly one correct option, correct positions varied.
- [ ] No ambiguous answers; distractors are wrong but plausible; explanations reference the section.
- [ ] Questions do not depend on numbers that change.

**Translation readiness**
- [ ] Terms to keep in English are flagged; no wordplay; no culturally specific references.
- [ ] No text inside images; dates written as "Month D, YYYY"; numbers use digits.
- [ ] JSON is valid and matches the schema keys.

---

## 7. Translation plan (fa, fr, zh, hi, es)

**Pipeline per lesson (after the English lesson is verified and frozen):**
1. Freeze English (`status: approved`, version number, `lastVerified`). Never translate drafts with `[VERIFY]` markers.
2. Build and maintain a **fixed glossary** (CSV: English term, keep-in-English flag, approved translation per language). Initial terms: SIN, CRA My Account, credit score, credit report, credit utilization, secured credit card, chequing account, savings account, TFSA, RRSP, FHSA, OHIP, UHIP, PRESTO, Interac e-Transfer, CDIC, DICO, Landlord and Tenant Board, Standard Lease, T4, T2202, GST/HST credit, Canada Child Benefit, pre-authorized debit, NSF, hard inquiry, tradeline. Keep acronyms in Latin letters with a short local-language gloss at first use, for example "SIN (Social Insurance Number: شماره بیمه اجتماعی)".
3. Translate with ChatGPT using a translation prompt (below), one lesson per request, JSON in and JSON out; instruct to translate values only, never keys, keep `[` markers, keep numbers/currency as in English ("$"), keep URLs unchanged.
4. Run an automated check: same JSON keys, same number of sections/quiz questions/options, `correctIndex` unchanged, URLs unchanged, no remaining English except glossary terms.
5. **Native-speaker review** (paid or trusted volunteer per language, about 30-45 minutes per lesson): check meaning, tone, terminology consistency, cultural fit, and that quiz answers still make sense. Record reviewer and date in the file.
6. Back-translation spot check (translate 2 sections back to English with a fresh chat) for high-risk lessons: SIN/CRA, taxes, tenancy, fraud.
7. Publish only after review. Ship English plus languages that have passed review; fall back to English for any missing language.

**RTL (Farsi):** keep JSON text in logical order; do not insert manual direction marks except around embedded Latin terms if the layout breaks (test with `dir="rtl"`); numbers: decide Persian digits vs Latin digits once (recommend Latin digits for money and dates to match forms and bank apps); mirror icons in the app, not in text; check punctuation (Persian comma, question mark) and that bullet lists and quote marks render correctly; test mixed text like "TFSA" and "$7,000" inside Farsi sentences.

**Language notes:** French: use Canadian French terms (courriel, compte-chèques, CELI for TFSA, REER for RRSP, CELIAPP for FHSA) and give the English acronym once; check Quebec differences (QC is out of scope for Ontario content). Chinese: Simplified; "chequing" terms (支票账户) need a gloss because cheque use is low; avoid brand or app names. Hindi: use simple Hindi plus common English loanwords (bank, credit card) that readers use; keep acronyms. Spanish: neutral Latin American Spanish; note Canadian English terms.

**Translation prompt (reusable):**

```text
Translate the values of this JSON lesson from English into {LANGUAGE}. Audience: newcomers to Canada, grade 8 reading level. Rules: (1) Keep all JSON keys, structure, array lengths and correctIndex exactly the same. (2) Keep these terms in English, adding a short {LANGUAGE} explanation in brackets the first time each appears in the lesson: {GLOSSARY_KEEP_LIST}. (3) Use the approved translations in this glossary exactly: {GLOSSARY_TABLE}. (4) Do not translate URLs, slugs, dates (YYYY-MM-DD) or [VERIFY] markers. (5) Keep dollar amounts and percentages as digits. (6) Do not add or remove information. If a sentence is ambiguous, translate literally and add the marker [CHECK: reason]. (7) Return only valid JSON.
```

---

## 8. Build order, effort and priority

Effort = writing + verification (hours) per lesson, estimated for a solo owner using ChatGPT. Priority reflects the checklist milestone (earlier = more urgent) and risk of harm if the learner gets it wrong.

| Order | Lesson | Priority | Effort (h) | Why first |
|---|---|---|---|---|
| 1 | `sin-and-cra-basics` | P0 | 4 | Week-1 task; scam risk is highest here |
| 2 | `opening-your-first-account` | P0 | 3 | Week-1 task, immediate need |
| 3 | `choosing-a-canadian-bank` | P0 | 4 | Owner request for banking options; pairs with bank comparison guide |
| 4 | `chequing-vs-savings` | P0 | 3 | Existing, expand |
| 5 | `credit-scores-101` | P0 | 3 | Existing; core value of Landed |
| 6 | `building-credit-from-zero` | P0 | 4 | Drives Credit Builder (paid feature) |
| 7 | `phone-and-transit-setup` | P1 | 4 | Week-1/term start; two checklist steps |
| 8 | `health-coverage-ohip-uhip` | P1 | 3 | Term start; high impact |
| 9 | `fraud-and-scam-awareness` | P1 | 3 | Cross-cutting safety |
| 10 | `renting-in-ontario` | P1 | 4 | Existing; legal accuracy needs care |
| 11 | `avoiding-rental-scams` | P1 | 3 | Existing |
| 12 | `rental-applications-and-dossier` | P1 | 3 | Links to Landlord Report (paid) |
| 13 | `credit-utilization` | P2 | 2 | Existing, short |
| 14 | `filing-your-first-return` | P2 | 5 | Month 3 task; yearly figures |
| 15 | `newcomer-benefits-and-credits` | P2 | 4 | Family persona |
| 16 | `tfsa-rrsp-fhsa` | P2 | 4 | Month 3 task; yearly figures |
| 17 | `building-your-first-budget` | P2 | 3 | Supports budget calculator |
| 18 | `sending-money-home` | P2 | 3 | High interest, high risk wording; do after legal check |

Total about 62 hours of writing/verification before translation. Translation: about 1 hour automated plus 30-45 minutes native review per lesson per language (about 18 x 5 = 90 reviews; start with P0 lessons in the 2 most used languages).

**Release plan:** Phase 1 (P0, six lessons) in English then fa/zh/hi/es/fr; Phase 2 (P1); Phase 3 (P2). Suggested app changes to the lesson-linking data: update `linked_lesson_slug` per the coverage table; add `readMinutes` (8-12); add module 5 and 6 titles; extend quiz model to 5 questions and 4 options.

---

## 9. Source verification status and open questions

Verification was limited. Using web fetches on 2026-12-04:
- Confirmed reachable and containing relevant text: CRA FHSA page (first-year FHSA participation room $8,000) and CRA TFSA contributions hub page (does not itself state the annual limit; its sub-page "Calculate your contribution room" must be opened).
- Not confirmed: the Ontario "rent deposits" guide returned 403 (blocked for automated fetch), so tenancy figures in section 4 are from general knowledge and MUST be verified by a human on ontario.ca. A guessed canada.ca credit-report URL returned 404; the FCAC credit-report URL used in this plan (`.../financial-consumer-agency/services/credit-reports-score.html`) was NOT confirmed. Treat every URL in this plan as a starting point: the writer or owner must open it, confirm it exists and note the actual page.
- Figures written in this plan from general knowledge and flagged for verification: TFSA limit ($7,000 for 2025), FHSA lifetime $40,000, CDIC $100,000, DICO limit, rent increase guideline, T1135 CAD $100,000, deposit rules, Wireless Code details, OHIP wait period, filing dates.

Open questions for the owner: (1) approve module 5 and 6 and the 18-lesson scope; (2) decide whether `complete-credit-101` requires both credit lessons; (3) decide who does the native review per language; (4) decide how to handle sanctions or restricted-country banking questions (legal review); (5) whether to add optional checklist steps for remittance, budget and fraud lessons; (6) schedule an annual refresh for yearly figures.
