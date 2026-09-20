---
name: analyse-e2e-test-failures
description: " Use when the user asks to analyse e2e, inspect Playwright failures, flakes, traces, screenshots, test-results, playwright-report, failed specs, or categorise a browser test failure as app bug vs test issue. Do not use to write, repair, or fix tests or product code."
argument-hint: failed spec, error output, or artifact path
---

# Analyse E2E Test Failures

Analyse Playwright failures in `apps/e2e`. Report a category. Do **not** edit files, fix tests, or change product code.

Also load [playwright-mcp](../playwright-mcp/SKILL.md) before any MCP replay. Load [finding-locators](../finding-locators/SKILL.md) only when judging locator quality — still do not persist locator changes.

## Hard rules

- Read-only: no patches, no new files, no format/lint writes, no `npm run reset`.
- Work from repo root. Node 22. E2E uses one worker and isolated SQLite under `apps/e2e/.data/`.
- Do not stomp the dev DB. Prefer `npm run test:e2e -- <spec>` so Playwright starts its own `SHOP_DB_PATH`.
- Never claim a category without evidence from the test, artifacts, re-run, and (when needed) source.

## Inputs

Accept any mix of:

- pasted Playwright error / stack / timeout
- spec file, test title, or command (`cart.spec.ts`, `tests/checkout.spec.ts:42`)
- artifact paths: `apps/e2e/test-results/`, `apps/e2e/playwright-report/`
- screenshots, videos, traces, stdout

If the user gave neither a failing test identity nor an error, ask for one of: spec path, test title, or log/artifact. Do not invent a failure.

## Procedure

### 1. Read the failure

Extract:

- spec path and test title
- failed assertion / timeout / error name
- locator or action that failed
- expected vs received
- retry count if present
- artifact paths (screenshot, video, trace, error-context)

Read those artifacts when they exist. Screenshot/trace are evidence, not a verdict.

### 2. Locate the test

Search only under `apps/e2e/`. 

Open the spec, the Page Object actions it uses, and fixtures/seeded identities. Note the journey, locators, waits, and assertions.

### 3. Re-run the failed test

Re-run the **narrowest** path (file, then file:line or `-g` title):

```powershell
npm run test:e2e -- <spec>
```

Example: `npm run test:e2e -- cart.spec.ts`

Record pass/fail, error if any, and new artifact paths.

- **Passed** -> treat as suspected flake. Go to step 4.
- **Failed the same way** -> go to step 5.
- **Failed differently** -> keep both failures; still go to step 5, and note instability.
- Re-run could not start (ports, missing Chromium, webServer, DB lock) -> category **Other**. Stop. Report the blocker. Do not guess app vs test.

Do not use `npm run test:e2e:headed` unless the user asked to watch the browser.

### 4. Flake path (re-run passed)

Category will be **Test issue** (flaky) unless MCP replay proves a product race you can evidence.

1. Re-run the same spec path **once more**. Second fail after a pass still counts as flake.
2. Replay the test journey with Playwright MCP against the storefront (`http://127.0.0.1:5173`). Follow [playwright-mcp](../playwright-mcp/SKILL.md):
   - health-check API first; reuse a healthy server
   - state-changing replay -> isolate with `SHOP_DB_PATH` to `apps/e2e/.data/mcp-shop.db` if you must start a server
   - snapshot before/after interactions; semantic targets only
   - on failure inspect console and network
3. Look for flake signals: timing without wait, animation, overlay, parallel shared seed data, locale/copy, hover-only UI, network order, strict-mode locator matching 0 or N nodes.

MCP unavailable or app not running and you must not start it -> still report **Test issue** (flaky) from the pass/fail split, and say replay was skipped.

Do not convert the MCP session into a new test.

### 5. Persistent failure (re-run still fails)

Analyse test **and** product code. Stay read-only.

**Test side** (`apps/e2e`): outdated locator, wrong role/name, assertion vs current copy, wrong seeded user/country, missing wait, shared DB coupling, journey no longer matches UI.

**Product side** (only as needed): `apps/web` route/UI, `apps/api` handler/service, `packages/contracts`, `packages/localisation` catalogs. Prefer contracts + localisation over guessing copy.

Compare:

| Signal | Lean toward |
| --- | --- |
| UI/API disagrees with contracts, seeded demo behaviour, or localisation catalogs | Genuine issue with the app / bug |
| Test expects old copy, old route, brittle CSS/xpath, racy wait, wrong identity | Test issue |
| Locator matches nothing live, but Page Object/docs still describe that control | Test issue (outdated) |
| Same step fails in MCP with console/network/5xx/wrong payload | Genuine issue with the app / bug |
| Ports, Chromium, `E2E_BASE_URL`, empty artifacts, user log from another machine | Other |

Use MCP replay in this step only when the failure is UI-timing or “element not found” and artifacts are not enough. Same MCP rules as step 4.

### 6. Categorise and report

Pick **one** primary category:

1. **Genuine issue with the app / bug** — product behaviour is wrong or broken.
2. **Test issue** — outdated, wrong logic, or flaky. Name the subtype: `outdated` | `wrong logic` | `flaky`.
3. **Other** — infra, environment, missing input, inconclusive, or not app/test.

If both app and test are wrong, primary = the failure that made **this run** fail; mention the other as secondary.

## Report template

Minimal. No fix. No patch. No extra sections.

```markdown
- Category: Genuine issue with the app / bug | Test issue (outdated | wrong logic | flaky) | Other
- Spec: <path> / <title>
- Error: <short>
- Re-run: pass | fail | blocked
```

## Done when

- Failure mapped to a spec in `apps/e2e`, or **Other** because it could not be mapped
- Failed test re-run (or blocked, explained)
- Flake cases: at least one extra run, MCP replay attempted or skip reason given
- Persistent cases: test + relevant product code read
- Single category + evidence-only report
- Working tree unchanged by this skill
