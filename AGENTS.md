# QArefully Materials Exchange - Agent Instructions

Local wholesale ordering demo (storefront + trade workflows + admin). Payments, email, inventory, delivery, and jobs are simulated; no live external services.

Product overview, demo accounts, promo codes, and test cards: [README.md](README.md).
Browser QA / Playwright MCP workflow: [.agents/skills/playwright-mcp/SKILL.md](.agents/skills/playwright-mcp/SKILL.md).
E2E conventions: [apps/e2e/README.md](apps/e2e/README.md).

## Stack and layout

- Node **22** only (`engines`: `>=22 <23`). npm workspaces.
- `apps/api` - Fastify + SQLite (`better-sqlite3`), owns persistence and business logic.
- `apps/web` - React + Vite storefront/admin; talks HTTP only.
- `apps/e2e` - Playwright; isolated DB under `apps/e2e/.data/`.
- `packages/contracts` - TypeBox request/response schemas and public error codes (shared).
- `packages/catalog` - canonical products, variants, bundles.
- `packages/localisation` - country profiles, message catalogs, formatters.

**Import boundary:** web may use `@shop/contracts` and `@shop/localisation`, never API source. API may use all three packages. Do not reach across app boundaries.

## Commands

Run from repo root unless scoping with `-w`.

| Goal | Command |
| --- | --- |
| Install + build packages | `npm ci` |
| Dev (seed + API `:3001` + web `:5173`) | `npm run dev` |
| Typecheck / unit / integration | `npm run typecheck` / `npm run test:unit` / `npm run test:integration` |
| Full non-E2E suite | `npm test` |
| Fast gate | `npm run smoke` |
| Lint / format check / format fix | `npm run lint` / `npm run format` / `npm run format:fix` |
| Localisation guard | `npm run check:localisation` |
| Full CI-equivalent | `npm run verify` |
| E2E (after `npx playwright install chromium`) | `npm run test:e2e` |
| Reseed / wipe mutable demo data | `npm run seed` / `npm run reset` |
| Session instruction bundle | `npm run agent:context` |

Scoped examples:

- `npm run test:unit -w @shop/api`
- `npm run test:integration -w @shop/web`
- `npx tsx --test apps/api/src/features/cart/cartService.test.ts` (single API unit file)

Default DB: `apps/api/data/shop.db`. Override with `SHOP_DB_PATH`. Other env: see [apps/api/src/config.ts](apps/api/src/config.ts).

Do **not** run `npm run reset` unless the user explicitly authorizes destructive data loss.

## Architecture rules

1. **Contracts are the API surface.** Change request/response shapes in `packages/contracts`, then wire API routes and web client. Prefer TypeBox schemas already exported there.
2. **API feature shape:** `features/<name>/` -> repository (SQL) + service (logic) + optional `*Rules.ts`. Wire services in [apps/api/src/app.ts](apps/api/src/app.ts); HTTP in [apps/api/src/routes/](apps/api/src/routes/).
3. **API ESM imports** use explicit `.js` extensions (`from './foo.js'`).
4. **Multi-write work** goes through unit of work: [apps/api/src/db/unitOfWork.ts](apps/api/src/db/unitOfWork.ts).
5. **Public errors** leave via `sendPublicError` ([apps/api/src/utils/errors.ts](apps/api/src/utils/errors.ts)) with a `PublicErrorCode`. Codes and meta schemas are append-oriented - do not remove or repurpose existing codes ([packages/contracts](packages/contracts)).
6. **Country is identity.** Guest default and account country drive availability, copy, address rules, and display currency. Settlement stays **GBP (pence integers)**. Never invent client-side authoritative prices for checkout - server quote wins.
7. **Web API access** only through [apps/web/src/api/client.ts](apps/web/src/api/client.ts) (credentials + `x-shop-country`). Keep country aligned with UI country context when it changes.
8. **Web paths** use `@/*` -> `apps/web/src/*`. Routes live in [apps/web/src/App.tsx](apps/web/src/App.tsx).

### Exemplars

| Pattern | Start here |
| --- | --- |
| Typed route + errors | [apps/api/src/routes/auth.ts](apps/api/src/routes/auth.ts) |
| Service + repository | [apps/api/src/features/cart/](apps/api/src/features/cart/) |
| Row -> contract mapper | [apps/api/src/mappers/product.ts](apps/api/src/mappers/product.ts) |
| Web fetch client | [apps/web/src/api/client.ts](apps/web/src/api/client.ts) |
| Localisation provider | [apps/web/src/i18n/LocaleContext.tsx](apps/web/src/i18n/LocaleContext.tsx) |
| API integration harness | [apps/api/test/support/](apps/api/test/support/) |
| E2E page object | [apps/e2e/pages/](apps/e2e/pages/) |

## Localisation (blocking)

User-facing copy must not be hard-coded at UI/API error boundaries. `npm run check:localisation` (AST guard) is part of `verify`.

- Add strings to catalogs under [packages/localisation/src/messages/](packages/localisation/src/messages/).
- Web: `const { translate: t } = useLocalisation(); t(catalog, 'key', params)`.
- API public errors: codes -> [packages/localisation/src/messages/apiErrors.ts](packages/localisation/src/messages/apiErrors.ts) via `sendPublicError`.
- Money/dates/numbers: formatters from `@shop/localisation` / `useLocalisation()` - not ad-hoc `toLocaleString` with wrong locale.
- Allowlisted exceptions only inside the check scripts; do not broaden without cause.

## Testing expectations

- **API unit:** `node:test` via `tsx --test`, colocated `*.test.ts` under `apps/api/src/**`.
- **API integration:** `apps/api/test/**` with isolated seeded DBs (see `test/support`).
- **Web unit:** Vitest; integration config is separate (`vitest.integration.config.ts`).
- **E2E:** one worker, shared seeded SQLite; Page Objects + semantic locators; prefer seeded identities for read-only flows. Details: [apps/e2e/README.md](apps/e2e/README.md).
- After substantive edits: run the narrowest relevant test, then `npm run typecheck` (and `check:localisation` if copy/errors/UI strings changed). Use `npm run smoke` or `verify` before claiming done on cross-cutting work.

## Agent / skill wiring

- This file is the **only** root always-on instruction source. Claude Code loads it through [scripts/agent-context.mjs](scripts/agent-context.mjs) (see [.claude/settings.json](.claude/settings.json)) - do not add a parallel `CLAUDE.md` or `.github/copilot-instructions.md` that duplicates it.
- Skills live in [.agents/skills/](.agents/skills/). If a task matches a skill description, read that `SKILL.md` fully and follow it.
- Nested `AGENTS.md` files (if added under app packages) apply when working in that subtree; `agent:context` lists them.

### Subagents

When the user asks for a Grok / Luna / Gemini subagent, set `model` exactly: Grok -> `Grok 4.6 (copilot)`; Luna -> `GPT-5.6 Luna (copilot)`; Gemini -> `Gemini 3.8 Flash (copilot)`. These three only. Plural means parallel fan-out; omit `agentName` unless a custom agent file is named.

## Pitfalls

- Hard-coded JSX/labels/errors fail localisation CI.
- Forgetting `.js` in API relative imports breaks ESM resolution.
- Web importing from `apps/api` or bypassing contracts drifts the stack.
- Client recalculating pack/checkout totals fights server pricing and clearance rules.
- E2E and MCP QA should not stomp the dev DB; use e2e/MCP paths or `SHOP_DB_PATH` isolation.
- Country-scoped emails: same address in UK vs DE can be different accounts (see README demo table).
