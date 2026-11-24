# Quick Order UI Scout Report

## Setup

- Repository: `C:\Users\iwano\Desktop\repos\demo_project_160k`
- Route inspected: `http://127.0.0.1:5173/quick-order`
- Cart/API authority: `http://127.0.0.1:3001`
- API health: `200 OK` before browser work.
- Runtime: Node `v22.23.1`, npm `10.9.8` (within the repository Node 22 engine).
- Browser: local Chromium through the Playwright MCP, loopback only.
- State isolation: started `npm run dev` with `SHOP_DB_PATH=C:\Users\iwano\Desktop\repos\demo_project_160k\e2e\.data\mcp-shop.db`.
- The MCP server was left running after the browser work. Cleanup removed the task-owned cart line.
- Existing E2E Page Objects were searched first. No Quick Order Page Object or Quick Order locator set exists under `e2e/pages` or `e2e/tests`; `CartSheetPage` has an existing `Open cart` locator pattern, but the browser journey was the scout only and no production or test files were edited.

## Ordered Visible Steps

1. Navigated to `/quick-order`.
2. Verified the page heading `Add materials by item code` and the `Item codes and amounts` textbox.
3. Verified the initial submit control was visible but disabled while the textbox was empty.
4. Selected `United Kingdom` in the `Country` combobox to keep the chosen seeded SKU eligible.
5. Entered `BKP-0001-001, 4` in the textbox.
6. Re-snapshotted after the draft text changed and verified `Add to cart` became enabled.
7. Submitted by activating `Add to cart`.
8. Re-snapshotted after submission. The result region reported `1 line was added to your cart.` and showed `View cart`.
9. Navigated to `/cart` through `View cart`.
10. Verified the authoritative cart page showed All-Purpose Flour, SKU `BKP-0001-001·25 kg`, quantity `4`, resolved pack price `£35.40`, line total `£141.60`, and `Resolved order subtotal (4 units) £141.60`.
11. Removed the line and re-snapshotted. The cart showed `Your order is empty` and the header returned to `Open cart`.
12. Repeated the submit once with listeners attached to capture network and console evidence, then revisited `/cart` and repeated cleanup. This repeat returned the same result and final empty-cart state.

## Verified Locators and Assertions

All locators below are semantic and the live page matched one intended control/region each.

- Country: `page.getByLabel('Country')`; selected option assertion: `United Kingdom`.
- Page heading: `page.getByRole('heading', { level: 1, name: 'Add materials by item code' })`.
- Pasted input: `page.getByLabel('Item codes and amounts')`; valid draft: `BKP-0001-001, 4`.
- Submit: `page.getByRole('button', { name: 'Add to cart', exact: true })`.
  - Before text: disabled.
  - After valid text: enabled.
- Result: `page.getByRole('status', { name: 'Quick Order result' })`.
  - Visible text assertion: `1 line was added to your cart.`
- Cart link: `page.getByRole('link', { name: 'View cart', exact: true })`.
- Cart heading: `page.getByRole('heading', { level: 1, name: 'Your pallet order' })`.
- SKU: scoped to `page.getByRole('main')`, `getByText('SKU: BKP-0001-001·25 kg', { exact: true })`.
- Quantity: scoped to `page.getByRole('main')`, `getByText('4', { exact: true })`.
- Remove: `page.getByRole('main').getByRole('button', { name: 'Remove', exact: true })`.
- Empty state: `page.getByRole('main').getByText('Your order is empty', { exact: true })`.

Existing related E2E locator pattern: `CartSheetPage.openButton = page.getByRole('button', { name: /^Open cart/ })`. Live verification saw `Open cart, 4 items` while the cart had the line and `Open cart` after cleanup. There is no reusable Quick Order Page Object yet.

## Network, Console, and Fixture Facts

- Quick Order submit network result:
  - `POST http://127.0.0.1:5173/api/cart/{cartId}/quick-order` — `200`.
  - `GET http://127.0.0.1:5173/api/cart/{cartId}` — `200` (seen during initial cart hydration).
  - `GET http://127.0.0.1:5173/api/products/categories` — `200` (twice during the captured run).
- The POST cart ID was `450fe317-26b0-4dfc-838f-596451ab8c0d` in the capture.
- Visible result text matched the successful `200` submit response; no partial or skip list appeared.
- Console contained only React Router future-flag warnings about v7 state updates and relative route resolution. No application error or failed response was observed during the main path.
- Fixture/database: `e2e/.data/mcp-shop.db` is the task-owned MCP database. The browser used UK country identity.
- Initial cart state was observed as empty before the submitted SKU was added.
- Cleanup removed the line. Both a post-submission cart view and a post-remove snapshot confirmed the cart was empty.
- The browser page/context was closed after evidence collection; the app server was left running.

## Facts vs. Hypotheses

### Facts

- `/quick-order` loaded and exposed the documented heading, textbox, format copy, and initially disabled submit.
- `BKP-0001-001, 4` was a valid pasted main-path input in the isolated seeded database.
- The server accepted it and returned the UI summary `1 line was added to your cart.`
- The cart authority showed 4 units of the expected SKU with the expected resolved price.
- Removing the line returned the cart to the empty state.
- No console error or network failure was observed.

### Hypotheses

- The server cart ID was unique to the anonymous isolated browser session, but its persistence mechanism across a browser close was not independently verified.
- The React Router warnings are framework migration warnings and are not evidence of a functional defect.
