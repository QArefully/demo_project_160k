# Code scout: product comparison (`/compare`)

## Scope and lineage

The scout ran from the repository root against the narrow production feature directory:

```text
npx tsx .agents\skills\e2e-planner\scripts\scout-code-lineage.ts --root . --target apps\web\src\features\comparison --term compare --term comparison --output .agents\temp\product-comparison-2026-11-26\code-scout.json
```

The route is registered in `apps/web/src/App.tsx:20,52` beneath the shared `Layout`. `apps/web/src/components/Layout.tsx:10,25-38` owns the app-wide `ComparisonSelectionProvider`; the catalog is where the selection tray and per-product controls are rendered (`apps/web/src/features/catalog/CatalogPage.tsx:12-13,235,255-260`). Product detail also renders the same comparison button (`apps/web/src/features/product/ProductPurchasePanel.tsx:8,522-524`).

Primary flow:

1. `comparisonSelection.ts:1-4,14-47,92-108` enforces 2–4 distinct, positive safe integer IDs; preserves supplied order; and forms `/compare?ids=...`. `ComparisonSelectionContext.tsx:41-108` maintains draft selection and only persists complete selections using `comparisonStorage.ts` (key `shop.comparison.product-ids.v1`).
2. `ComparisonPage.tsx:28-43` parses the URL and obtains country and selection state. Missing `ids` may be restored from a complete draft (`:44-49`); malformed input renders an invalid-link message rather than requesting data (`:107-116`). A valid URL selection takes precedence over storage.
3. `ComparisonPage.tsx:51-95` requests `getProductComparison(selectedIds, signal)`, aborts/rejects stale requests on changes, and reloads when active country changes. The client function serializes ordered IDs and calls `/api/products/compare` (`apps/web/src/api/products.ts:101-111`).
4. The route declares the query and response schemas and maps `ComparisonSelectionError` to HTTP 400 (`apps/api/src/routes/products.ts:98-117`). Contracts define a bounded comma-separated query and ordered available/inactive/missing response items (`packages/contracts/src/products.ts:199-231`). `productService.ts:66-71` parses IDs and calls `listByIds` with country exclusions. `productComparison.ts:14-34,37-52` enforces 2–4 unique safe IDs and rebuilds items in requested order; inactive and missing items carry no product. The repository query (`apps/api/src/features/catalog/productRepository.ts:353-363`) includes inactive rows but applies country exclusions.
5. On success, the page records available products, reports unavailable requested IDs, and syncs storage only when 2–4 products are available (`ComparisonPage.tsx:63-86,145-176`). It renders the matrix only with at least two available products. The matrix preserves product-column order and sorts differing specification rows first (`ComparisonMatrix.tsx:24-67,83-145`). Removing an item updates selection and URL; dropping below two removes the query selection (`ComparisonPage.tsx:97-105,162-176`).

## Existing tests and evidence strength

The scout JSON reports 16 related tests and 35 omitted by its result limit. Its strong/medium label is a relevance score, not a pass/fail or test-quality judgment. Direct import edges and name/body-only hits are distinguished below.

**Strong, direct feature tests**

- `apps/web/src/features/comparison/ComparisonPage.test.tsx:94-194` imports the page and selection provider. It covers URL order, direct URL vs stored selection, missing-URL restore, invalid URL, unavailable items, country-switch abort/stale response, and removal below the minimum.
- `comparisonSelection.test.ts` directly exercises parsing, malformed/duplicate/unsafe IDs, order, capacity, and serialization. `ComparisonSelectionContext.test.tsx:43-82` covers insertion/re-add order, fifth-item rejection, complete-selection persistence, and storage exceptions. `comparisonStorage.test.ts:19-55` covers valid round-trip and corrupt/invalid storage.
- `ComparisonTray.test.tsx:29-56` imports tray, button, and provider; tests ordered compare URL, clear, and capacity announcement. `CompareProductButton.test.tsx:14-30` tests pressed state and accessible label. `ComparisonMatrix.test.tsx:43-78` checks response order, differing-row priority, and missing specification display.
- `apps/web/src/components/ProductCard.test.tsx:225-275` imports the real comparison button and verifies the control can be rendered and clicking it does not add a cart item.

**Integration / lower-specificity matches**

- `apps/api/test/catalog/productComparison.integration.test.ts:10-89` is reported medium by the scout because its evidence is path/body term matches, not a source import edge. Nevertheless it is a direct HTTP integration test: `app.inject` calls `/api/products/compare`, validates the shared response schema, requested order, available/inactive/missing states, safe product facts, accepted bounds, and malformed/unsafe IDs.
- `CatalogProductJourney.integration.test.tsx` and `CatalogStaleCategory.integration.test.tsx` import `ComparisonSelectionProvider`; their comparison keyword/import match does not establish that they test `/compare` or the compare journey. Broad integration tests that import `App.tsx` reach `ComparisonPage` indirectly but are not comparison assertions. Treat these as unrelated/indirect unless the test body gains an explicit comparison assertion.
- The scout also surfaced keyword-only or indirect results (including country availability and app-composition tests); those are not substitutes for focused comparison assertions.

## E2E reuse and gap

There are no comparison-specific matches in `e2e/`. Existing specs are `catalog.spec.ts`, `cart.spec.ts`, `quickOrder.spec.ts`, and `authentication.spec.ts`; the catalog spec only verifies navigation from home to catalog. `e2e/fixtures/test.ts` provides `CatalogPage` but no comparison page fixture. `e2e/pages/CatalogPage.ts` already has catalog navigation and a card action helper; it has no comparison-selection locator/action. No `/compare` Page Object or browser journey currently exists.

**Gap at the browser E2E layer:** existing unit tests isolate frontend state/API behavior, and the API integration test covers the HTTP endpoint, but no browser test currently verifies selection from catalog/product UI through navigation, API-backed rendering, and removal on `/compare`. The fixture/Page Object organization is reusable for adding that coverage. Current selectors should be verified against rendered UI rather than inferred from the existing cart helper.

## Facts vs. hypotheses

**Facts:** the implementation supports a shareable ordered URL selection; selection capacity is four; invalid query input does not call the comparison API; API responses preserve requested order and distinguish available, inactive, and missing IDs; only available products become matrix columns.

**Not established by source/tests:** desired behavior for any new scenario beyond those existing states, including whether the route should change URL history in a particular way or how unavailable selections should otherwise be handled. No product intent is inferred here.

## Artifact / blocker note

`code-scout.json` was generated as requested. The scout reports truncation (16 returned, 35 omitted); focused source/test inspection and an E2E-wide comparison-term search were used to validate the key lineage, test distinctions, and E2E gap. No production or test files were modified.
