# E2E implementation plan: product comparison (`/compare`)

## Outcome
- Implement: select two known catalog products, open their ordered comparison, and verify the API-backed comparison matrix renders for both products.
- Done when: the browser journey reaches `/compare?ids=1048,1049`, a successful comparison response contains the ordered IDs, and the table exposes both product links and the requested data columns.
- In scope: one unauthenticated two-product catalog-to-`/compare` journey.
- Out of scope: capacity, invalid or unavailable IDs, request failure/retry, country changes, direct-link/storage restore, removal behavior, and localisation variants; these remain covered at lower layers or stay unplanned until product intent is supplied.

## Changes
- `e2e/pages/CatalogPage.ts` — add semantic locators and narrow actions for the named product comparison buttons, comparison tray, tray count, and enabled `Compare selected` link.
- `e2e/pages/ComparisonPage.ts` — add a Page Object exposing the route heading, accessible comparison table, ordered product links, and matrix cells; keep assertions in the spec.
- `e2e/fixtures/test.ts` — register and type a `ComparisonPage` fixture.
- `e2e/tests/comparison.spec.ts` — add one Playwright test for the catalog-to-comparison journey using the stable seeded products `1048` / `Potting Mix Amendment` and `1049` / `Rapid-Set Cement`.

## Test implementation
1. Start from the isolated Playwright context and navigate with `catalogPage.goto()`. Do not authenticate or mutate database fixtures.
2. Verify the `Comparison tray` initially reports `0 products selected for comparison` and `Compare selected` is disabled.
3. Select `Compare Potting Mix Amendment`, then assert that button has `aria-pressed="true"` and the tray reports `1 product selected for comparison`.
4. Select `Compare Rapid-Set Cement`, then assert that button has `aria-pressed="true"` and the tray reports `2 products selected for comparison`.
5. Start a `page.waitForResponse` predicate for `GET /api/products/compare?ids=1048,1049` (match URL pathname plus decoded query rather than origin), activate the exact `Compare selected` link, and await the response.
6. Assert response status `200` and `items.map(({ id, status }))` equals `[{ id: '1048', status: 'available' }, { id: '1049', status: 'available' }]`.
7. Assert the page URL is `/compare?ids=1048,1049`; the level-one `Compare materials` heading and accessible `Product specifications comparison` table are visible.
8. Assert the table's product links are ordered `Potting Mix Amendment`, `Rapid-Set Cement`, point respectively to `/products/1048` and `/products/1049`, and the table contains `Specification` plus a product-data cell for each column. Do not pin incidental prices, imagery, or the current row sort.

## Validation
- `npm run test -w @shop/e2e -- comparison.spec.ts`
- `npm run typecheck -w @shop/e2e`
- `npm run verify`
