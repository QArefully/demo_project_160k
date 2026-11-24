# E2E implementation plan: Quick Order

## Outcome
- Implement: From an empty cart, a buyer can follow the Quick Order link, paste a mixed batch once, inspect every server-reported add/skip reason, and verify the resulting cart persists.
- Done when: Two lines are added (including one MOQ round-up), four distinct skip reasons are visible, the header and cart drawer show the authoritative count/items, and the cart survives a page reload.
- In scope: One anonymous mixed-result journey through the cart link, browser, HTTP client, API, database, and authoritative/persisted cart state.
- Out of scope: Delimiter variants, duplicate aggregation, country blocking, invalid quantities, request errors/retries, and repeated parser/service edge cases.

## Changes
- `e2e/pages/QuickOrderPage.ts` — Add a `BasePage` Page Object with semantic locators for the heading, item textarea, submit button, result status, adjusted-lines list, skipped-lines list, and "View cart" link; expose the submit action.
- `e2e/pages/CartPage.ts` — Add a route Page Object for the Quick Order link, cart heading, SKU/quantity lines, empty state, and remove actions.
- `e2e/pages/CartSheetPage.ts` — Add SKU-scoped line and quantity locators within the existing drawer panel so the test can verify each authoritative cart line without relying on unscoped text counts.
- `e2e/fixtures/test.ts` — Register `quickOrderPage` and `cartPage` with their types in the existing custom fixture export.
- `e2e/tests/quickOrder.spec.ts` — Add one mixed-batch test using `BKP-0001-001, 4`, `GDN-1043-001, 1`, `SPN-1007-001, 20`, retired `SPN-0009-002, 4`, `UNKNOWN-0000-001, 2`, and a malformed line; correlate the real response with all visible result categories, verify header/drawer/page cart state and reload persistence, then remove both added lines.

## Test implementation
1. Use the default managed Playwright server and isolated `e2e/.data/shop.db`; do not set `E2E_BASE_URL` or mock Quick Order. Navigate to `/cart` with an empty cart, assert the `Your pallet order` heading, and follow the exact `Quick order by item code` link.
2. Fill the `Item codes and amounts` textbox with the six lines above. Start `page.waitForResponse` for a `POST` whose URL pathname ends `/quick-order` before activating the exact `Add to cart` button.
3. Assert the response is `200`, has `addedLineCount: 2` and `skippedLineCount: 4`, and reports the ordered reasons `INSUFFICIENT_STOCK`, `VARIANT_RETIRED`, `SKU_NOT_FOUND`, and `MALFORMED_LINE` for source lines 3–6; also assert line 2 is added with requested quantity `1`, submitted quantity `4`, and `moqAdjusted: true`.
4. Assert the named `Quick Order result` status summarizes `2 lines` added and `4 lines` not added. In the named `Amounts adjusted for Quick Order` list, assert the line-2 `Amount increased from 1 to 4 to meet the smallest order.` message. In the named `Lines not added from Quick Order` list, assert the buyer copy for low stock, retired, unknown, and malformed lines appears once at the corresponding line labels.
5. Assert the header trigger has accessible name `Open cart, 8 items`; open the existing cart drawer and verify two material lines, quantity `4` for `BKP-0001-001`, quantity `4` for `GDN-1043-001`, and title `Order (8 units)`.
6. Follow the exact `View cart` link, assert `/cart` and both SKUs/quantities in main content, reload the page, repeat the page and header/cart-drawer assertions, and remove both lines. Assert the drawer reaches zero lines and the page shows `Your order is empty`.

## Validation
- `npm run test -w @shop/e2e -- quickOrder.spec.ts`
- `npm run typecheck -w @shop/e2e`
- `npm run verify`
