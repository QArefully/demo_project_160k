# E2E implementation plan: Quick Order

## Outcome
- Implement: A buyer can paste one valid and one unknown SKU/quantity line, submit Quick Order once, and inspect the server-reported partial success.
- Done when: The real Quick Order response reports one added and one skipped line, "View cart" opens `/cart`, and the cart shows four units of `BKP-0001-001`.
- In scope: One anonymous mixed-result journey through the browser, HTTP client, API, database, and authoritative cart state.
- Out of scope: Parsing delimiters, malformed quantities, duplicate aggregation, MOQ/stock permutations, country blocking, error/retry branches, and repeated lower-layer coverage.

## Changes
- `e2e/pages/QuickOrderPage.ts` — Add a `BasePage` Page Object with semantic locators for the `/quick-order` heading, item textarea, submit button, result status, skipped-lines list, and "View cart" link; expose `goto` and submit-by-text actions.
- `e2e/fixtures/test.ts` — Register `quickOrderPage` and its type in the existing custom fixture export.
- `e2e/tests/quickOrder.spec.ts` — Add one test that submits `BKP-0001-001, 4\nUNKNOWN-0000-001, 2`, correlates the `/api/cart/:cartId/quick-order` `200` response with the visible result, follows "View cart", verifies the hydrated SKU and quantity, and removes the line as cleanup.

## Test implementation
1. Use the default managed Playwright server and isolated `e2e/.data/shop.db`; do not set `E2E_BASE_URL` or mock the Quick Order request. Navigate directly to `/quick-order`.
2. Fill `getByLabel('Item codes and amounts')` with the two lines and start `page.waitForResponse` for the method `POST` and pathname ending `/quick-order` before activating the exact `Add to cart` button.
3. Assert the response status is `200` and its JSON has `addedLineCount: 1`, `skippedLineCount: 1`, and the expected added/skipped statuses and reasons; then assert the named `Quick Order result` status contains `1 line added to your cart. 1 line could not be added.`, and the named `Lines not added from Quick Order` list contains `Line 2` and `We could not find an item matching this line.`
4. Activate the exact `View cart` link and assert `/cart`, the level-one `Your pallet order` heading, the main-content text `SKU: BKP-0001-001·25 kg`, and quantity `4`; finish by activating `Remove` within the main content and assert `Your order is empty`.

## Validation
- `npm run test -w @shop/e2e -- quickOrder.spec.ts`
- `npm run typecheck -w @shop/e2e`
- `npm run verify`
