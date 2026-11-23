Commerce monorepo; server-side catalog, pricing, cart, checkout, and order snapshots must stay aligned across contracts and web draft state.

## Commands
- Use Node 22.x; other majors violate the required engine. `package.json`
- Run `npm ci` once; postinstall builds shared workspaces required by app imports. `package.json` `postinstall`
- Run `npm run dev`; seeds fixtures, then runs API and web with one lifecycle. `package.json` `dev`
- Run `npm run verify` before broad completion; runs formatting, localisation, types, lint, non-E2E tests, and builds. E2E remains separate. `package.json` `verify`
- `npm run smoke` is the fast broad loop; `npm test` adds package tests. `package.json` `smoke`, `test`
- Focus API integration: `npm run test:integration -w @shop/api -- <path-or-glob>`; never bypass its Node test-isolation runner. `apps/api/test/support/run-integration-tests.ts`
- Browser prerequisite: `npx playwright install chromium`; run `npm run test:e2e`. `e2e/package.json`
- `npm run reset` deletes mutable local carts, accounts, and orders; preserves schema and audit, then reseeds. `apps/api/src/db/reset.ts` `resetDatabase`

## Architecture
- `normalizeCustomBlendSpec` is server authority for canonical ordering, ratio validation, base remainder, and ingredient-only hash; keep web mirrors synchronized. `apps/api/src/features/customBlend/customBlendRules.ts`
- Configured identity is `(base variant, configKey)`; `configKey` excludes the base. Never address a configured cart line by either value alone. `apps/api/src/db/migrations/022_custom_blends.ts`
- Plain transport/storage lines require empty key and no snapshot; configured lines require a matching 64-hex key and snapshot. `packages/contracts/src/cart.ts` `CartLineConfigPair`
- Eligibility requires active product/variant, primary 25 kg lot, supported mixing group, and same-group ingredients; stock never filters options. `apps/api/src/features/customBlend/customBlendRepository.ts` `eligibleLotPredicate`
- Create and replace re-resolve live base and ingredient facts; persisted snapshots contain presentation and recipe policy, not eligibility authority. `apps/api/src/features/customBlend/customBlendService.ts` `resolveSnapshot`
- Ingredient stock is advisory; inventory reservation, demand, delivery weight, and cancellations use only the base variant and configured-line quantity. `apps/api/src/features/checkout/checkoutFinalizer.ts`
- Blend material pricing uses quantity × resolved base price; flat blending fee applies once per configured line and remains non-discountable. `apps/api/src/features/customBlend/customBlendRules.ts` `calculateCustomBlendLinePricing`
- Checkout re-resolves every blend inside its transaction before reservation or gateway; cart-read validation does not replace this gate. `apps/api/src/features/checkout/checkoutService.ts` `customBlendLinesRemainEligible`
- Country blocking must scan base plus every ingredient; checking only the visible cart variant silently permits blocked recipes. `apps/api/src/features/customBlend/customBlendService.ts` `createCustomBlendService`
- Checkout quotes persist blend money split and frozen snapshot only on configured lines; finalization carries both into orders. `apps/api/src/features/checkout/checkoutQuote.ts` `createCheckoutQuote`
- Persisted checkout quotes accept exact V8 only; coordinate writer, schema, and version changes rather than reinterpret stale blobs. `packages/contracts/src/payments.ts` `parsePersistedCheckoutQuote`
- Order hydration validates blend schema and fee agreement; never degrade corrupt configured financial snapshots into ordinary lines. `apps/api/src/features/orders/orderRepository.ts` `hydrateOrderCustomBlend`
- Custom Blend orders remain non-returnable: SQL excludes persisted blend snapshots; cancellation must not infer ingredient inventory. `apps/api/src/features/returns/returnRepository.ts` `loadEligibleLines`
- Reorder carries blend snapshots into live bulk add; saved lists exclude configured lines. `apps/api/src/features/`: `reorder/reorderRules.ts`, `savedLists/savedListService.ts`

## Conventions
- Pass `configKey` through React identity, pending actions, and every update/remove call; dropping it aliases plain and configured lines. `apps/web/src/lib/cartLineIdentity.ts` `cartItemKey`
- Keep web ratio rules mirrored with API rules: 1–4 ingredients, whole 5–50% each, total ≤50%, base as remainder. `apps/web/src/features/customBlend/customBlendState.ts` `customBlendValidation`
- Adding an ingredient consumes remaining budget when possible; otherwise evenly rebalances the full draft deterministically. Preserve both reducer paths. `apps/web/src/features/customBlend/customBlendState.ts` `ingredientsWithAddition`
- URL owns edit base and target; hydrate once, lock quantity, discard on target divergence, and never submit stale draft state. `apps/web/src/features/customBlend/CustomBlendPage.tsx` `targetKey`
- Shared-package imports resolve `dist`; rebuild the changed workspace before typecheck or tests. `npm run build -w <workspace>`. `packages/contracts/package.json`

## Pitfalls
- One corrupt or retired configured line makes cart hydration fail closed, masking the entire cart before mutations. `apps/api/src/features/cart/cartService.ts` `hydrateCustomBlend`
- Replacing a blend preserves quantity; a different destination key upserts and merges, then deletes the source. Read the authoritative returned cart. `apps/api/src/features/cart/cartRepository.ts` `replaceConfiguredLine`
- Base picker only discovers active 25 kg candidates; options API remains eligibility authority, including errors and same-group compatibility. `apps/web/src/features/customBlend/BasePicker.tsx`
- ESLint ignores all `*.config.*`; Vite config also sits outside its tsconfig. Validate config syntax/plugins through build or dev loading. `eslint.config.mjs`
- Custom Blend web integration mocks cart/catalog/hooks, while E2E has no blend submission journey; it does not verify browser-to-API behavior. `apps/web/src/features/customBlend/CustomBlendReachability.integration.test.tsx`
- Playwright runs headed and owns an isolated database; unattended runs need display support. `E2E_BASE_URL` bypasses its managed server. `e2e/playwright.config.ts`

## Subagents
When the user asks for a MAI Code 2 / MAI Code 2 Flash subagent, set `model` exactly: MAI Code 2 -> `mai-code-2`; MAI Code 2 Flash -> `mai-code-2-flash`. Plural means parallel fan-out; omit `agentName` unless a custom agent file is named.

## Maintenance
Update this file or closest nested instruction file when guidance becomes stale; durable boundaries, hazards, sources of truth change; or reusable lessons, workarounds, user instructions emerge. AGENTS.md/CLAUDE.md conflict with repository evidence -> warn user with "WARNING".
Code comments -> skip unless absolutely necessary.
