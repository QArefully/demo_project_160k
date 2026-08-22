# QArefully Materials Exchange

QArefully Materials Exchange is a local wholesale ordering demo for powdered and dry materials. It includes a customer storefront, trade-account workflows, and an administration console. Payments, email, inventory, delivery, and background jobs are simulated locally; the app does not call live services.

## Quick start

You need [Node.js 22 LTS](https://nodejs.org/) (22.x). Docker, API keys, and global npm packages are not required. From the repository root:

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The API runs at `http://127.0.0.1:3001`, and its health check is available at [http://127.0.0.1:3001/health](http://127.0.0.1:3001/health).

`npm ci` installs locked dependencies and builds the shared packages. `npm run dev` applies database migrations, seeds any missing fixtures, and starts the API and web app together.

The default SQLite database is `apps/api/data/shop.db`. To use another database, set `SHOP_DB_PATH` before running a command.

## What you can try

- Browse 100 products across six categories, with search, filters, comparison, reviews, bundles, and custom blends.
- Add 25 kg sacks or 1,000 kg pallets to the cart, or paste SKU/quantity lines into [Quick Order](http://127.0.0.1:5173/quick-order).
- Complete a local checkout with saved delivery sites, billing entities, delivery slots, purchase-order references, promotions, and simulated payment.
- Switch among the `UK`, `US`, `CN`, `PL`, `ES`, `DE`, and `FR` country profiles to exercise availability, translated copy, address rules, and display currencies. Orders and refunds remain GBP-based.
- Manage orders, returns, saved lists, standing orders, notifications, back-in-stock alerts, sessions, preferences, and account data.
- Try company purchasing and approval workflows with the Acme accounts below.
- Use the [administration console](http://127.0.0.1:5173/admin) to manage catalog data, lots, promotions, users, orders, reviews, jobs, webhooks, and feature flags.
- Inspect local receipts and password-reset messages in the [dev mailbox](http://127.0.0.1:5173/mailbox).

All catalog lots are freight-oriented demo fixtures: every product has a 25 kg sack and a 1,000 kg pallet variant.

## Demo accounts

Choose the account's country on the login form. Logged-out visitors start in the `US` profile, while most seeded accounts belong to `UK`.

| Account | Password | Country | Good for |
| --- | --- | --- | --- |
| `alice@example.com` | `Password123!` | UK | Customer flows, saved lists, orders, and alerts |
| `alice@example.com` | `PasswordDE!1` | DE | German localisation and a separate country-scoped account |
| `bob@example.com` | `Password123!` | UK | Customer and delivered-order flows |
| `admin@example.com` | `Password123!` | UK | Administration console |
| `acme@example.com` | `Password123!` | UK | Acme company owner |
| `buyer@example.com` | `Password123!` | UK | Acme buyer and approval requests |
| `approver@example.com` | `Password123!` | UK | Acme purchase approver |

Email identity is country-scoped, so the two Alice accounts have separate passwords and data.

## Checkout helpers

Useful promotion fixtures include:

- `SAVE10` — 10% off when the cart contains at least five items.
- `VIP15` — 15% off without a minimum.
- `GARDEN10` — 10% off eligible Garden & Outdoors lines.
- `LOC-UK-DE-10` — 10% off in UK and DE carts only.

Use these simulated card numbers with any future expiry date and any three- or four-digit CVC:

| Card number | Result |
| --- | --- |
| `4242 4242 4242 4242` | Successful payment |
| `4000 0000 0000 0002` | Declined payment |
| `4000 0000 0000 0069` | Gateway timeout |

No real payment is made, and card numbers and CVC values are not persisted.

## Resetting local data

```bash
npm run reset
```

This deletes mutable shop data and restores the seeded demo fixtures. User-created carts, accounts, orders, and other local data are lost; the database schema and append-only audit history are preserved.

Use `npm run seed` when you only want to add or update canonical fixtures while preserving non-seed data.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Seed if needed, then run the API and web app |
| `npm run seed` | Idempotently apply canonical seed data |
| `npm run reset` | Clear mutable data and restore demo fixtures |
| `npm run typecheck` | Type-check all workspaces |
| `npm run test:unit` | Run API and web unit tests |
| `npm run test:integration` | Run API and web integration tests |
| `npm test` | Run package, unit, and integration tests; excludes E2E |
| `npm run smoke` | Run type-checking, unit tests, and integration tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Check formatting with Prettier |
| `npm run check:localisation` | Validate localisation and public-error surfaces |
| `npm run verify` | Run format, localisation, type, lint, non-E2E test, and build checks |

For browser tests, install Chromium once and then run Playwright:

```bash
npx playwright install chromium
npm run test:e2e
```

The E2E command starts its own app instance and uses `apps/e2e/.data/shop.db`, leaving the normal development database untouched.

## Project layout

```text
apps/
  api/            Fastify API, SQLite persistence, and workflows
  web/            React and Vite storefront
  e2e/            Playwright browser tests
packages/
  catalog/        Canonical products, variants, and bundles
  contracts/      Shared request and response schemas
  localisation/   Country profiles, translations, and formatters
scripts/          Repository checks and test utilities
```

The shared packages feed both applications. The API owns persistence and business workflows; the web app consumes HTTP contracts rather than importing API source.
