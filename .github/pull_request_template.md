<!-- Title: Conventional Commit style, e.g. "fix(budget): quick-add fills the amount (#31)" -->

## Linked issue

Closes #<!-- issue number; one "Closes #N" line per issue -->

## Why

<!-- The problem this solves and who it affects. Link the issue instead of repeating it. -->

## What changed

<!-- Short list of the changes. Call out any behaviour change reviewers should know about. -->

-

## Type and area

<!-- Tick all that apply and add the matching labels to this PR. -->

- [ ] `bug` fix
- [ ] `feature`
- [ ] `documentation`
- [ ] Area: `frontend` / `backend` / `ci/cd` / `i18n` / `responsive` / `accessibility` <!-- delete the ones that don't apply -->

## How to test

<!-- Steps a reviewer can follow to see the change working. -->

1.

## Screenshots

<!-- For UI changes: before/after at 375px and desktop, plus Farsi (RTL) if text or layout changed. -->

## Checklist

- [ ] Backend: `ruff check .` and `pytest` pass
- [ ] Frontend: `npm run typecheck`, `npm run lint`, `npm test -- --run` (no unhandled errors), `npm run build` pass
- [ ] Tests added or updated (a bug fix includes a test that failed before the fix)
- [ ] OpenAPI contract and frontend types regenerated (if the API changed)
- [ ] Alembic migration added (if models changed)
- [ ] New strings added to all six locales; checked right-to-left (Farsi)
- [ ] Checked at 320px, 768px and desktop (if the UI changed)
- [ ] No secrets, tokens or personal data in code, screenshots or logs
- [ ] After merge: delete this branch (or rely on repo "Automatically delete head branches")
