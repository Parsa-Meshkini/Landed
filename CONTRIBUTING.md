# Contributing to Landed

Thanks for helping newcomers to Canada build credit. This guide covers the whole loop: **report an issue → pick it up → fix it on a branch → open a pull request → review → merge**.

## 1. Labels

Every issue and pull request gets **one type**, **at least one area** and **one severity**.

| Group | Labels | Meaning |
|---|---|---|
| Type | `bug` | Something that worked or should work is broken |
| | `feature` | New capability or an improvement to an existing one |
| | `documentation` | Docs, README, guides |
| Area | `frontend` | React app (`frontend/`) |
| | `backend` | FastAPI app (`backend/`), database, migrations |
| | `ci/cd` | GitHub Actions, Docker / compose, deploy |
| | `i18n` | Translations and right-to-left (Farsi) |
| | `responsive` | Phone or tablet layout |
| | `accessibility` | Screen readers, keyboard, contrast, tap targets |
| | `ux` | Confusing behaviour or wording |
| Severity | `severity: critical` | App unusable, data loss or a security problem. Drop everything |
| | `severity: high` | A main feature is broken or users are blocked. Fix before the next demo or release |
| | `severity: mid` | Works, but wrong or confusing. Fix soon |
| | `severity: low` | Polish, minor UX or wording |

Not sure about the severity? Pick your best guess; a maintainer adjusts it during triage.

## 2. Creating an issue

1. **Search first:** check [open issues](../../issues) so you don't file a duplicate. If one exists, add a comment with your extra details instead.
2. Click **New issue** and choose a template: **Bug report**, **Feature request**, or **CI/CD or infrastructure**. Blank issues are disabled so that every issue has the information needed to act on it.
3. Write a title that says **what** is wrong and **where**, e.g. *"Budget: quick-add buttons only set a placeholder"*, not *"budget broken"*.
4. For a bug, include:
   - steps to reproduce (numbered),
   - expected vs actual result,
   - browser / device / screen width / language,
   - a screenshot or screen recording when it's visual,
   - the console or API error, if you saw one.
5. Add the labels from section 1. The templates add the type label for you.
6. **Never** paste real personal data, passwords, tokens or `.env` contents. Security problems go through [SECURITY.md](SECURITY.md), not a public issue.

## 3. Picking up an issue

1. Comment *"I'll take this"* and **assign yourself**, so two people don't fix the same thing.
2. If the issue is unclear or the fix needs a product decision, ask in the issue **before** coding.
3. Start from an up-to-date `main`:

   ```bash
   git switch main && git pull
   git switch -c <your-name>/<issue-number>-<short-topic>   # e.g. kiarash/29-refresh-race
   ```

## 4. Fixing it

- **One issue per branch and pull request.** Unrelated clean-ups go in their own PR.
- **Reproduce first, then fix.** For a bug, add a test that fails before your fix and passes after.
- Follow the project rules below (contract-first, migrations, i18n, responsive, privacy).
- Commit with [Conventional Commits](https://www.conventionalcommits.org) and reference the issue:

  ```text
  fix(auth): share one refresh request on page load (#29)
  feat(budget): quick-add fills the amount (#31)
  ```

  Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`. Scope = the area you touched.
- Run the checks before you push:

  ```bash
  # backend/
  ruff check . && pytest

  # frontend/  (Node 22, like CI)
  npm run typecheck && npm run lint && npm test -- --run && npm run build
  ```

  For `npm test`, read the **whole** summary: vitest can report "Unhandled Errors" and exit non-zero even when every test passed.

## 5. Opening the pull request

1. Push your branch and open a PR into `main`. The template opens automatically: fill in every section.
2. Put **`Closes #<issue-number>`** in the description. GitHub then links the PR to the issue and closes the issue when the PR merges. Use one line per issue (`Closes #30`, `Closes #31`).
3. Copy the issue's labels onto the PR.
4. For visual changes, add before/after screenshots at phone (375px) and desktop widths, plus Farsi if text or layout changed.
5. Open it as a **Draft** if it isn't ready, and mark it *Ready for review* once CI is green.
6. Keep it small. If a PR grows past ~400 changed lines (excluding lockfiles and generated files), split it.

## 6. Review and merge

- CI (backend, frontend, full-stack E2E) must pass and **a code owner must approve** (see `.github/CODEOWNERS`). Direct pushes to `main` are blocked.
- Reviewers check behaviour, tests, the project rules and the checklist in the PR template. Comment on specific lines; mark blocking comments clearly.
- The author answers every comment, either with a fix or an explanation, and re-requests review.
- Prefer **Squash and merge** (keeps `main` history one commit per PR). **Merge commit** is fine when you intentionally want the branch history.
- **Delete the head branch after merge.** Tick GitHub's "Delete branch" on the merge dialog, or enable **Settings → General → Pull Requests → Automatically delete head branches** so it happens for every merge. Do not leave merged feature branches on the remote — they clutter `git branch -r` and confuse "what's still in flight."
- Check that the linked issue was closed automatically (`Closes #N` in the PR body).
- Do **not** add CI that auto-deletes "old" or "all but N newest" branches. That can wipe open work and branches that were closed without merging. Only delete branches that are already merged (or explicitly abandoned).

## 7. Dependencies

Dependabot is **turned off** for this repository. Its automated PRs didn't fit our hashed backend lock file or the frontend toolchain. Update dependencies on purpose, in their own PR:

```bash
# backend/: edit requirements.txt, then regenerate the hashed lock
pip-compile --allow-unsafe --generate-hashes --strip-extras --output-file=requirements.lock requirements.txt
pip-audit -r requirements.lock

# frontend/
npm install <package>@<version>     # commit package.json and package-lock.json together
```

Major version bumps need a note in the PR explaining what changed and how you tested it.

## Project rules

- **Contract-first:** the API contract lives in `contracts/openapi.json`. If you change an endpoint, regenerate the contract (`python -m app.scripts.export_openapi`) and the frontend types (`npm run gen:api-types`) in the same PR.
- **Migrations:** every model change needs an Alembic migration.
- **i18n:** add every new string to all six locales (`en`, `fa`, `fr`, `zh`, `hi`, `es`) and check right-to-left layout for Farsi. Don't use `defaultValue` as a substitute for a translation.
- **Responsive:** check layouts at 320px, 768px and 1024px.
- **Privacy:** never store SIN numbers, and never commit secrets. Use `.env.example` for new settings.

## Security

For security problems, follow [SECURITY.md](SECURITY.md). Don't open a public issue.
