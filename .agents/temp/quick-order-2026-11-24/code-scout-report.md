# Quick Order code scout

## Scope and scout diagnostics

Target: `apps\web\src\features\quickOrder\QuickOrderPage.tsx`. Protected outcome: a buyer reaches `/quick-order`, pastes SKU/quantity lines, submits once, sees the server-authoritative added/skipped report, and reaches a cart already updated from that response.

The scout scanned 1,680 files and returned 20 lineage nodes, 38 edges, and 16 of 19 matching tests; therefore the result is explicitly truncated. Scores are treated as ranking evidence only and were checked against source. There were no zero-hit terms or parse failures. The three unresolved imports (`apps/api/dist/routes/favourites.js`, `translationSurface.test.ts`, and `main.tsx`'s CSS import) are unrelated to Quick Order. Ignore generated `apps/api/dist/features/quickOrder/quickOrderRules.test.js` in coverage planning; the TypeScript source test is authoritative.

## Verified behavior and lineage

### Route and page state

- `apps/web/src/App.tsx:38,57` imports the page and registers the public `/quick-order` route inside `Layout`; it is not protected.
- `apps/web/src/features/quickOrder/QuickOrderPage.tsx:13-20` reads cart availability, pending state, and `quickOrder` from `CartContext`. Submission is blocked for an unavailable cart, pending action, or whitespace-only text.
- `QuickOrderPage.tsx:22-42` prevents duplicate in-flight submissions, moves idle → pending, awaits the exact pasted text, then stores either the complete response or feature-level failure state. It does not derive a client-side result.
- `QuickOrderPage.tsx:67-105` binds the labelled textarea and submit button; the result boundary is delegated to `QuickOrderOutcomeList`.
- The success boundary is a returned `QuickOrderResponse`, not merely a resolved promise: `apps/web/src/hooks/useCart.ts:493-502` submits through `runCartMutation`, selecting `response.cart` as the authoritative cart update while returning the full response to the page.

### Cart HTTP/state authority

- `apps/web/src/api/quickOrder.ts:6-11` posts `{ text }` to the encoded `/api/cart/:cartId/quick-order` endpoint and validates the response with the shared `QuickOrderResponse` runtime schema.
- `apps/web/src/hooks/useCart.ts:331-392` owns the mutation lifecycle. It initializes a cart if needed, updates state from the selected returned cart, ignores stale country responses, recovers a 404 cart once, and replays a retryable mutation exactly once.
- `apps/web/src/hooks/useCart.test.tsx:459-545` separately proves that the authoritative response replaces cart state, pending state is tracked, and missing-cart replay preserves the pasted text.

### Server route and transaction

- `apps/api/src/app.ts:565-570,718` wires `createQuickOrderService` to the catalog/cart/country/audit dependencies and registers the route.
- `apps/api/src/routes/quickOrder.ts:72-108` accepts the contract-validated body and cart UUID, calls `services.quickOrder.quickOrder`, maps closed whole-request failures, and returns `{ cart, addedLineCount, skippedLineCount, outcomes }`.
- `apps/api/src/features/quickOrder/quickOrderService.ts:57-118` runs parse, limit checks, persisted-cart country resolution, country exclusions, cart mutation, outcome assembly, and audit in one unit of work.
- `quickOrderService.ts:66-85` resolves SKUs, identifies country-blocked SKUs without disclosing them as unknown/retired/stock facts, and submits valid demand through `carts.addMany`.
- `apps/api/src/features/cart/cartService.ts:642-749` is the cart authority: it rechecks cart existence/reservation, availability, country blocking, quantity/MOQ classification, and existing cart quantity; writes only accepted groups, then rehydrates and returns the resulting cart.

### Parsing, aggregation, and skip reporting

- `apps/api/src/features/quickOrder/quickOrderRules.ts:82-125` preserves physical line numbers, ignores blank lines, uppercases SKUs, accepts comma/semicolon/tab/whitespace separators, and classifies malformed or invalid-quantity lines.
- `quickOrderRules.ts:155-210` aggregates duplicate SKUs, rounds MOQ demand once per group, and prevents unsafe numeric aggregation.
- `quickOrderRules.ts:213-226,276-317` converts groups to bulk-add requests, fans the cart verdict back to every original line, and counts source lines rather than aggregated SKU groups.
- The wire contract is closed: `packages/contracts/src/quickOrder.ts:13-18` bounds raw text; `:22-34` closes skip reasons; `:39-78` enforces outcome fields and added/null-reason versus skipped/non-null-reason pairing; `:80-89` includes the authoritative closed cart shape and summary arrays/counts.
- `apps/web/src/features/quickOrder/quickOrderPresentation.ts:114-147` renders only server counts and selects adjusted/skipped outcomes. `QuickOrderOutcomeList.tsx:30-63,74-94` renders the summary, adjusted/skipped source-line lists, and the `/cart` link only if `addedLineCount` is nonzero.

The normal success boundary is therefore: real POST succeeds → response schema parses → `CartContext` replaces the active cart from `response.cart` → page enters `result` state → buyer sees server counts/reasons → “View cart” lands on the already-updated cart. A `false` mutation result is an error, not an empty successful report.

## Strong and medium test audit

### Strong — direct imports

- `apps/web/src/features/quickOrder/QuickOrderJourney.integration.test.tsx:120-176` directly imports the page and uses a real `CartProvider` with mocked API modules. It covers mixed add/skip rendering, no internal reason leakage, exact pasted replay, the recovered cart ID, and navigation to a cart reading the response-updated state. This is the closest existing journey but remains an in-process UI test.
- `apps/web/src/features/quickOrder/QuickOrderPage.test.tsx:88-173` directly imports the page. It covers the textarea, examples, empty/cart-unavailable blocking, one-flight behavior, feature error recovery, delegated outcome state, and route composition.

### Strong — indirect imports

- `CustomBlendReachability.integration.test.tsx`, `HelpJourney.integration.test.tsx`, and `AsyncComposition.integration.test.tsx` reach the target only indirectly through `App`. Their source does not exercise Quick Order. The scout's high scores are import-graph evidence, not scenario coverage; treat them as composition regressions only.

### Medium — path matches, verified by content

These tests did not import the web seed:

- `apps/api/test/quickOrder/quickOrderRoutes.integration.test.ts:113-327`: strongest server coverage. It verifies mixed physical-line outcomes, duplicate aggregation, MOQ/stock, retired/unknown/malformed skips, persisted cart and audit mutation, request limits/errors, reservation, and authenticated audit.
- `apps/api/src/features/quickOrder/quickOrderRules.test.ts:49-254`: parser delimiters/line numbers, bad quantities, duplicate aggregation, MOQ, overflow, country verdict preservation, and invariant failures.
- `apps/web/src/api/quickOrder.test.ts:54-88`: endpoint encoding/body, shared response validation, and preservation of rejection codes.
- `apps/web/src/features/quickOrder/QuickOrderOutcomeList.test.tsx:90-201`: status semantics, adjusted/skipped lists, duplicate source lines, cart-link condition, and buyer-safe reason copy.
- `apps/web/src/features/quickOrder/quickOrderPresentation.test.ts`: locale-aware labels, country-blocking copy, and pluralization.
- `packages/contracts/test/quickOrder-contracts.test.ts:61-112`: request bounds, closed reasons, nullable outcome fields, status/reason pairing, closed objects, and exports.

The API route test and lower web/server tests are path-matched rather than connected to the page by the scout graph; they nevertheless cover real lower boundaries. No strong/medium item was justified by body-only matching. Weak body matches in cart/country/catalog/audit tests are incidental except `apps/api/test/cart/cartCountryBlocking.integration.test.ts:264-306`, which genuinely performs one Quick Order request for persisted UK-cart country behavior.

## E2E coverage and reusable patterns

- Existing Playwright specs use the custom fixture in `e2e/fixtures/test.ts:1-35` and Page Objects extending `BasePage` (`e2e/pages/BasePage.ts`).
- Navigation uses `page.goto(...)`; assertions use stable accessible names rather than CSS (`e2e/pages/HomePage.ts`, `e2e/pages/CatalogPage.ts`, `e2e/tests/catalog.spec.ts`).
- `e2e/pages/CartSheetPage.ts` models a shared header-level sheet with role/name locators and stable prefixes. `e2e/tests/cart.spec.ts` demonstrates entering from catalog, awaiting cart state, and verifying removal.
- No E2E spec or Page Object mentions Quick Order. This leaves the browser ↔ HTTP client ↔ API route ↔ database ↔ cart-context chain uncovered.
- `e2e/playwright.config.ts:9-40` runs serially with one worker, a dedicated `.data/shop.db`, managed `npm run dev`, headed Chromium, and an English-GB browser. A local `E2E_BASE_URL` bypasses the managed isolated server.
- Seeded `BKP-0001-001` is a stable, active 1 kg bag with stock 85 (`packages/catalog/src/categories/bakingPantry.ts:40`) and is used by the server Quick Order integration fixture. `UNKNOWN-0000-001` is the established not-found fixture. A single paste of `BKP-0001-001, 4` plus the unknown SKU exercises one add and one skip without depending on quantity overflow.

## Uncovered lower-layer gaps

1. **Country-blocking remap needs route/service coverage.** Rules-only testing passes `BLOCKED_IN_COUNTRY` directly into outcome assembly, while the service computes `blockedSkus` and remaps a cart verdict at `quickOrderService.ts:90-99`. Add a focused API integration case that proves a blocked SKU is `skipped/BLOCKED_IN_COUNTRY` and leaves the cart unchanged. Do not burden the browser E2E with mutable country-profile setup.
2. **Cross-field response invariants are not schema-checked.** The response contract accepts `addedLineCount`/`skippedLineCount` independently of outcome statuses. The service derives them correctly and is route-tested, but a contracts test cannot catch inconsistent future wire producers. Cover consistency at the contract or response-writer layer if that invariant is intentional.
3. **No browser-owned authoritative journey.** Add this at E2E, not as another mocked component test: direct navigation, paste, one real submit, visible mixed summary/reason, “View cart”, and SKU/quantity confirmation from the hydrated cart.

## E2E implementation constraints

- Add a `QuickOrderPage` Page Object and fixture rather than embedding page selectors in the spec; follow the existing `BasePage`/custom-fixture pattern.
- Use accessible locators: heading `Add materials by item code`, textbox `Item codes and amounts`, button `Add to cart`, status `Quick Order result`, list `Lines not added from Quick Order`, and link `View cart`.
- Assert the server-owned report, including the buyer-facing unknown-SKU reason and absence of raw internal reason codes. Avoid reproducing parse/MOQ permutations in E2E.
- Assert cart success by navigating through “View cart” and checking URL, `Your pallet order`, the `BKP-0001-001` SKU line, and displayed quantity 4 (or the cart header count), not by assuming local draft state mutated immediately.
- Each test gets an isolated Playwright browser context; use the managed seeded server and do not mock Quick Order HTTP in this new journey. If an external `E2E_BASE_URL` is used, fixture stock/cart state is no longer owned by the E2E configuration.
- Do not add Quick Order locators to `CartSheetPage` solely for this route journey; the route's cart page and `/cart` transition are the success boundary. Reuse shared fixture/Page Object conventions, not the sheet's unrelated dialog.
