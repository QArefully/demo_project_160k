---
name: finding-locators
description: Find stable Playwright locators for QArefully browser tests. Use when adding, repairing, or reviewing E2E locators for rendered UI elements.
---

# Finding Locators

Goal: semantic locator matching intended rendered element exactly once.

## 1. Reuse Page Objects

Search existing locators before browser discovery:

```powershell
rg -n "<route|heading|control text>" apps/e2e/pages apps/e2e/tests
```

Search order:

1. `apps/e2e/pages`
2. `apps/e2e/tests`

Matching Page Object locator -> reuse it. Broad matching locator -> scope it in Page Object.

Completion: suitable locator reused, or search confirms none exists.

## 2. Targeted Playwright MCP Search

Reach required route and UI state using existing fixtures and Page Objects. Authenticated route -> reuse login helper or authenticated fixture.

Run `browser_find` with visible section or control name. Use returned accessibility role, name, state, and nearby hierarchy. Re-run after navigation or meaningful state change.

Convert result:

- interactive control -> `getByRole(role, { name })`
- labeled field -> `getByLabel(name)`
- repeated row -> named region or `listitem` + `filter({ hasText })` + child role
- similar names -> `{ exact: true }` or named-section scope

MCP `ref=e...` values -> current interaction only. Saved test locators use semantic role or label.

Validate uniqueness:

```ts
await expect(locator).toHaveCount(1);
await expect(locator).toBeVisible();
```

Repeated-control example:

```ts
const delivery = page.getByRole('region', { name: 'Delivery sites' });
const depot = delivery.getByRole('listitem').filter({ hasText: 'Depot annexe' });
const setDefault = depot.getByRole('button', { name: 'Set as default' });

await expect(setDefault).toHaveCount(1);
```

Completion: locator matches intended live element once.

## Persist

Place reusable locator in relevant Page Object. Keep test journey business-readable. Run focused E2E spec containing locator.
