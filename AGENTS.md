# QArefully Materials Exchange

Local, non-live powder ecommerce demo. QA education + agentic engineering testbed. Zero external services. Node.js 22, TypeScript, Fastify, SQLite, React, Vite.

## Repo map

- `package.json`: workspace boundaries, canonical commands.
- `apps/api/src/app.ts`: API composition root. Start here for cross-domain wiring.
- `apps/api/src/routes/` -> HTTP schemas, auth/admin/country gates.
- `apps/api/src/features/<domain>/` -> business rules, services, repositories. Matching integration coverage under `apps/api/test/<domain>/`.
- `apps/api/src/db/` -> connection policy, ordered migrations, transaction boundary, seed/reset behavior. Append migrations; never rewrite applied migrations.
- `apps/api/test/support/` -> isolated seeded-database test runner. Use instead of runtime DB.
- `apps/web/src/App.tsx` -> route map. `components/Layout.tsx` + `hooks/*Context.tsx` -> global provider/state composition.
- `apps/web/src/api/` -> browser/API boundary and runtime response validation. `apps/web/src/features/<domain>/` -> feature UI.
- `packages/contracts/src/` -> shared transport schemas/types and country profiles. Change payload contracts here first.
- `packages/catalog/src/` -> canonical catalog/packaging data imported by seed.
- `packages/localisation/src/` + `scripts/check-localisation*.mjs` -> translated copy, country-aware formatting, copy-boundary enforcement.
- `.claude/skills/` -> repo workflows for browser QA, frontend work, code review.

## Architecture and domain decisions

- Package flow: `catalog` / `localisation` / `contracts` -> API + web. API owns persistence/workflows; web consumes contracts, not API internals. ESLint enforces boundaries.
- Local testbed design -> simulated payments, webhooks, mailbox, fault switches, deterministic seed/reset. Do not add external-service dependencies.
- SQLite -> persistence authority. Shared connection + unit-of-work keep cross-domain checkout state consistent. WAL, foreign keys, migration ledger, FK checks enabled through DB bootstrap.
- Country -> persisted market identity, separate from postal destination. Identity/cart country controls authoritative availability and pricing; request headers do not override checkout authority.
- Money -> integer GBP pence. Other currencies presentation-only; payments, persistence, refunds, receipts remain GBP.
- Checkout -> server-owned saved quote. Ownership checks, slot revalidation, reservations, quote persistence share transaction; finalization consumes saved quote.
- Orders -> historical snapshots plus immutable, versioned lifecycle events. Retire referenced trade data instead of deleting history.
- Inventory -> current stock separate from durable movements, reservations, allocations. Receipts fulfill open demand FIFO before notifications.
- Async work -> SQLite-backed jobs with leases, retries, dedupe, attempt ledger, deterministic faults. Standing orders create carts only; buyer retains checkout/payment/approval control.
- Privacy/security -> opaque cookie sessions, ownership-hiding errors, hashed short-lived grants/tokens, allowlisted exports, identity redaction with commerce-history retention.

## Main commands

Run from repo root with Node `>=22 <23`.

- `npm ci`: install; postinstall builds shared packages.
- `npm run dev`: seed, then API `127.0.0.1:3001` + web `127.0.0.1:5173`.
- `npm run seed`: idempotent canonical seed. `npm run reset`: destructive mutable-state reset + reseed.
- `npm run typecheck`, `npm run lint`, `npm run format`, `npm run check:localisation`: focused checks.
- `npm test`: full suite. Focus with `test:packages`, `test:unit`, `test:integration`, `test:profile`.
- `npm run build --workspaces --if-present`: full build.
- `npm run verify`: complete local gate.

Package-specific scripts live in matching `package.json`; prefer those over direct tool invocation.

## Common technical issues

- Node major must equal 22. API integration runner rejects other majors.
- Default DB path derives from process cwd. Workspace scripts target `apps/api/data/shop.db`; direct root-level execution can create second DB. Use workspace scripts or absolute `SHOP_DB_PATH`.
- Open SQLite through repo DB bootstrap. Raw connections miss WAL, foreign keys, migrations. Never copy live `.db` alone; checkpoint WAL and close first.
- Integration tests require `apps/api/test/support/` runner: seeded template, per-test DB clones, process isolation. Use test-owned SKU/email/request keys; fixtures already contain commerce data.
- `seed` updates canonical catalog rows, including stock/pricing, while preserving unrelated rows. `reset` clears mutable commerce state but preserves schema, audit history, and autoincrement progression.
- Vite proxy targets API port `3001`; generated reset/invite URLs default to web port `5173`. Port overrides need matching config changes.
- Dev API runs job worker every second. Due seeded jobs can be consumed during manual inspection.
- `better-sqlite3` install on Windows may require Visual Studio Build Tools with Desktop development with C++.
