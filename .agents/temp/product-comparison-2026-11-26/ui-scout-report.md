# UI Scout Report: Product Comparison (`/compare`)

## Scope and setup

- Repository: `C:\Users\iwano\Desktop\repos\demo_project_160k`
- Node: `v22.23.1`
- Browser: local Chromium through Playwright MCP
- Storefront: `http://127.0.0.1:5173`
- API health: `http://127.0.0.1:3001/health` returned `200`
- Web `/compare`: returned `200`
- Server state: started `npm run dev` because no API server was already healthy.
- Server processes were left running for follow-up work.
- Read-only/local UI journey used a fresh MCP browser context. The journey changed only browser comparison draft state; no reset or destructive database action was used.
- Repository route: `/compare` is declared in `apps/web/src/App.tsx`.
- Existing E2E search found no comparison Page Object and no existing comparison E2E spec.

## Verified main path

1. Opened `http://127.0.0.1:5173/catalog`.
2. Located the comparison tray:
   - Semantic locator: `page.getByRole('complementary', { name: 'Comparison tray' })`
   - Initial text: `0 products selected for comparison`
   - `Compare selected` was visible and disabled.
3. Selected the first product:
   - Semantic locator: `page.getByRole('button', { name: 'Compare Wood Filler material', exact: true })`
   - Live verified count: the named button matches once.
   - Re-snapshot showed `1 product selected for comparison`.
4. Selected a second product:
   - Semantic locator: `page.getByRole('button', { name: 'Compare Rapid-Set Cement', exact: true })`
   - Live verified count: the named button matches once.
   - Re-snapshot showed `2 products selected for comparison`.
5. Activated the tray link:
   - Semantic locator: `page.getByRole('link', { name: 'Compare selected', exact: true })`
   - Link target verified in the accessibility snapshot: `/compare?ids=1050,1049`
6. Navigated to the comparison route.
   - URL verified: `http://127.0.0.1:5173/compare?ids=1050,1049`
   - Re-snapshot was captured after navigation.
7. Verified the comparison page:
   - Heading: `page.getByRole('heading', { name: 'Compare materials', level: 1, exact: true })`
   - Live count: 1
   - Table: `page.getByRole('table', { name: 'Product specifications comparison', exact: true })`
   - Live count: 1
   - Visible product columns: `Wood Filler material` and `Rapid-Set Cement`
   - Verified visible values included `£71.40`, `£143.40`, `Available`, and category `Trade & Creative Materials`.
8. Verified product links and remove controls:
   - `page.getByRole('link', { name: 'Wood Filler material', exact: true })` → `/products/1050`
   - `page.getByRole('link', { name: 'Rapid-Set Cement', exact: true })` → `/products/1049`
   - `page.getByRole('button', { name: 'Remove Wood Filler material', exact: true })` → live count 1
   - `page.getByRole('button', { name: 'Remove Rapid-Set Cement', exact: true })` → live count 1

## Additional verified edge path

- Removing `Wood Filler material` changed the URL to `http://127.0.0.1:5173/compare` and removed the comparison matrix.
- Re-snapshot showed the missing-selection state:
  - Heading: `Choose products to compare`
  - Detail: `Open a comparison link with two to four product IDs, or browse the catalogue.`
  - Control: `Browse materials`
- Locator: `page.getByRole('button', { name: 'Browse materials', exact: true })`.

## Network observations

- Verified comparison request:
  - `GET /api/products/compare?ids=1050%2C1049`
  - One aborted request was observed before a successful `200` response. The successful response returned both requested products with `status: "available"`.
- The response identified both products and their specification groups, prices, categories, availability, and classifications.
- The initial aborted request appears consistent with React navigation/request cleanup, but no conclusion was inferred beyond the observed sequence.

## Console and fixture observations

- Console:
  - Two React Router future-flag warnings were present.
  - `favicon.ico` returned `404` at `http://127.0.0.1:5173/favicon.ico:1`.
- No journey-blocking console error was observed on `/compare`.
- No authentication or account fixture was required for the exercised main path.
- Selection state is persisted by the browser-side comparison selection mechanism. The MCP browser context was closed afterward.
- No database reset or destructive fixture cleanup was performed.

## Verified files inspected

- `apps/web/src/App.tsx`
- `apps/web/src/features/comparison/ComparisonPage.tsx`
- `apps/web/src/features/comparison/ComparisonMatrix.tsx`
- `apps/web/src/features/comparison/ComparisonTray.tsx`
- `apps/web/src/features/comparison/CompareProductButton.tsx`
- `apps/web/src/features/comparison/comparisonSelection.ts`
- `apps/web/src/features/comparison/comparisonStorage.ts`
- `apps/web/src/features/catalog/CatalogPage.tsx`
- `packages/localisation/src/messages/discovery.ts`
- `e2e/pages/CatalogPage.ts`
- `e2e/playwright.config.ts`
- `package.json`

## Reuse and locator gaps

- `CatalogPage` has a catalog heading and add-to-order locators, but no comparison-specific Page Object methods or locators.
- No existing comparison E2E spec or comparison Page Object was found.
- Suitable new E2E coverage should use the semantic locators above rather than refs or product-card coordinates.

## Hypotheses / not verified

- Hypothesis: the `favicon.ico` 404 is a non-user-facing asset omission, not a comparison feature failure.
- Hypothesis: the aborted comparison request is React effect/request cancellation from navigation or state updates.
- Not verified: four-product capacity behavior in the browser, invalid or duplicate `ids` URLs, unavailable/missing product responses, retry behavior after a failed comparison request, localization variants, and removal until fewer than two products.
- Browser E2E is headed in project config; this MCP run used the MCP browser context rather than the separate headed E2E runner.
