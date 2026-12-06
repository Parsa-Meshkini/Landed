# Contributing to Landed

Thanks for helping newcomers to Canada build credit. This guide covers how we work.

## Workflow

1. Branch from `main` using `<your-name>/<short-topic>` (for example `iman/mobile-tablet-layout`).
2. Make focused changes. Keep one concern per pull request.
3. Run the checks below locally.
4. Open a pull request using the template. CI must pass and a code owner must approve (see `.github/CODEOWNERS`). Direct pushes to `main` are blocked.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org): `feat(scope): ...`, `fix(scope): ...`, `chore(scope): ...`, `docs: ...`, `test: ...`, `refactor: ...`.

## Checks before opening a PR

Backend (`backend/`):

```bash
ruff check .
pytest
```

Frontend (`frontend/`):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Project rules

- **Contract-first:** the API contract lives in `contracts/openapi.json`. If you change an endpoint, regenerate the contract and the frontend types in the same PR.
- **Migrations:** every model change needs an Alembic migration.
- **i18n:** add every new string to all six locales (`en`, `fa`, `fr`, `zh`, `hi`, `es`) and check right-to-left layout for Farsi. Don't use `defaultValue` as a substitute for a translation.
- **Responsive:** check layouts at 320px, 768px and 1024px.
- **Privacy:** never store SIN numbers, and never commit secrets. Use `.env.example` for new settings.

## Reporting bugs and security issues

Use the issue templates for bugs and feature requests. For security problems, follow [SECURITY.md](SECURITY.md) instead.
