# Planning brief: product comparison (`/compare`)

## Proposed journey
One unauthenticated browser test selects the seeded `Potting Mix Amendment` and `Rapid-Set Cement` from `/catalog`, opens `/compare`, correlates the comparison API response, and verifies the ordered API-backed product matrix.

## Existing coverage
Frontend unit/component tests cover query parsing, draft order and capacity, storage, unavailable items, country-request cancellation, tray controls, matrix ordering, and removal below the minimum. API integration covers endpoint response order, available/inactive/missing states, bounds, and malformed IDs. Existing E2E coverage has no `/compare` journey or comparison Page Object.

## Intentional lower-layer-only gaps
Capacity and invalid-ID rules, storage restore, unavailable products, request failure/retry, country changes, localisation, and removal remain at lower test layers. They do not add a distinct main browser outcome for this plan.

## Material problems or trade-offs
The Playwright configuration runs headed and owns an isolated database, so unattended validation requires a display. A normal comparison navigation emits React Router future-flag warnings and a favicon 404, neither of which blocked the verified journey. A transient aborted comparison request was observed during navigation and should not be treated as a failure if the awaited successful response resolves.

## Unresolved human decisions
None required for the selected two-product happy path. Any expected E2E behavior beyond that path requires explicit product intent.
