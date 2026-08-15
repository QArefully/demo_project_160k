# Playwright end-to-end tests

This workspace contains browser-level smoke tests for the local storefront. Tests use Page Object
Models for page structure, Playwright fixtures for dependency injection, and semantic locators that
match user-visible roles and labels.

## Run

From the repository root with Node 22:

```powershell
npx playwright install chromium
npm run test:e2e
```

Playwright starts the seeded API and web app against an isolated database under `.data/`. This
keeps E2E state out of the normal development database. Use `npm run test:e2e:headed` to watch
Chromium. To test a server that is already hosted elsewhere:

```powershell
$env:E2E_BASE_URL = 'https://test.example.invalid'
$env:E2E_CUSTOMER_EMAIL = 'customer@example.test'
$env:E2E_CUSTOMER_PASSWORD = 'replace-with-test-password'
$env:E2E_CUSTOMER_COUNTRY = 'UK'
npm run test:e2e
```

Failure screenshots, videos, and traces are written to `test-results/`; the HTML report is written
to `playwright-report/`. Both directories are ignored by Git.

## Structure

- `pages/`: one Page Object per application page; locators and user actions live here.
- `fixtures/`: typed construction of Page Objects for each isolated browser context.
- `test-data/`: environment-aware identities and other target-specific inputs.
- `tests/`: business-readable journeys and assertions.

The suite uses one worker because the local application shares one seeded SQLite database. Keep
tests independent and prefer existing demo identities for read-only journeys. Add dedicated test
data setup before running state-changing scenarios in parallel.
