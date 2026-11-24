import type { QuickOrderResponse } from '@shop/contracts/quick-order';
import type { Locator } from '@playwright/test';
import { expect, test } from '../fixtures/test.js';
import type { QuickOrderPage } from '../pages/QuickOrderPage.js';

interface CartLineView {
  lineForSku(sku: string): Locator;
  quantityForSku(sku: string, quantity: number): Locator;
}

const ADDED_LINE_COUNT = 2;
const SKIPPED_LINE_COUNT = 4;
const SUBMITTED_LINE_COUNT = ADDED_LINE_COUNT + SKIPPED_LINE_COUNT;
const CART_UNIT_COUNT = 8;
const BKP_SKU = 'BKP-0001-001';
const GDN_SKU = 'GDN-1043-001';
const OUT_OF_STOCK_SKU = 'SPN-1007-001';
const RETIRED_SKU = 'SPN-0009-002';
const UNKNOWN_SKU = 'UNKNOWN-0000-001';
const QUICK_ORDER_INPUT = `${BKP_SKU}, 4
${GDN_SKU}, 1
${OUT_OF_STOCK_SKU}, 20
${RETIRED_SKU}, 4
${UNKNOWN_SKU}, 2
this line is malformed`;

type ExpectedOutcome = Pick<
  QuickOrderResponse['outcomes'][number],
  | 'lineNumber'
  | 'sku'
  | 'requestedQuantity'
  | 'submittedQuantity'
  | 'moqAdjusted'
  | 'status'
  | 'reason'
>;

const EXPECTED_OUTCOMES = [
  {
    lineNumber: 1,
    sku: BKP_SKU,
    requestedQuantity: 4,
    submittedQuantity: 4,
    moqAdjusted: false,
    status: 'added',
    reason: null,
  },
  {
    lineNumber: 2,
    sku: GDN_SKU,
    requestedQuantity: 1,
    submittedQuantity: 4,
    moqAdjusted: true,
    status: 'added',
    reason: null,
  },
  {
    lineNumber: 3,
    sku: OUT_OF_STOCK_SKU,
    requestedQuantity: 20,
    submittedQuantity: 20,
    moqAdjusted: false,
    status: 'skipped',
    reason: 'INSUFFICIENT_STOCK',
  },
  {
    lineNumber: 4,
    sku: RETIRED_SKU,
    requestedQuantity: 4,
    submittedQuantity: 4,
    moqAdjusted: false,
    status: 'skipped',
    reason: 'VARIANT_RETIRED',
  },
  {
    lineNumber: 5,
    sku: UNKNOWN_SKU,
    requestedQuantity: 2,
    submittedQuantity: 2,
    moqAdjusted: false,
    status: 'skipped',
    reason: 'SKU_NOT_FOUND',
  },
  {
    lineNumber: 6,
    sku: null,
    requestedQuantity: null,
    submittedQuantity: null,
    moqAdjusted: false,
    status: 'skipped',
    reason: 'MALFORMED_LINE',
  },
] satisfies ExpectedOutcome[];

const EXPECTED_CART_LINES = [
  { sku: BKP_SKU, quantity: 4 },
  { sku: GDN_SKU, quantity: 4 },
];

const ADJUSTED_BUYER_COPY = 'Amount increased from 1 to 4 to meet the smallest order.';
const SKIPPED_LINE_BUYER_COPY = [
  { lineNumber: 3, copy: 'There is not enough in stock for this amount.' },
  { lineNumber: 4, copy: 'We no longer sell this item.' },
  { lineNumber: 5, copy: 'We could not find an item matching this line.' },
  { lineNumber: 6, copy: 'We could not read this line. Check its format and try again.' },
] as const;

async function expectBuyerResult(quickOrderPage: QuickOrderPage): Promise<void> {
  await expect(quickOrderPage.result).toContainText(`${ADDED_LINE_COUNT} lines added to your cart`);
  await expect(quickOrderPage.result).toContainText(
    `${SKIPPED_LINE_COUNT} lines could not be added`,
  );
  await expect(quickOrderPage.adjustedLine(2)).toContainText(ADJUSTED_BUYER_COPY);

  for (const { lineNumber, copy } of SKIPPED_LINE_BUYER_COPY) {
    await expect(quickOrderPage.skippedLine(lineNumber)).toContainText(copy);
  }
}

async function expectCartLines(view: CartLineView): Promise<void> {
  for (const line of EXPECTED_CART_LINES) {
    await expect(view.lineForSku(line.sku)).toHaveCount(1);
    await expect(view.quantityForSku(line.sku, line.quantity)).toBeVisible();
  }
}

test.describe('Quick Order', () => {
  test('adds a mixed batch and preserves the authoritative cart', async ({
    cartPage,
    cartSheet,
    quickOrderPage,
    page,
  }) => {
    await cartPage.goto();
    await expect(cartPage.heading).toBeVisible();
    await expect(cartPage.emptyMessage).toBeVisible();
    await cartPage.quickOrderLink.click();
    await expect(quickOrderPage.heading).toBeVisible();

    const submission = await quickOrderPage.submit(QUICK_ORDER_INPUT);
    expect(submission.status).toBe(200);
    expect(submission.body.addedLineCount).toBe(ADDED_LINE_COUNT);
    expect(submission.body.skippedLineCount).toBe(SKIPPED_LINE_COUNT);
    expect(submission.body.outcomes).toHaveLength(SUBMITTED_LINE_COUNT);
    expect(submission.body.outcomes).toMatchObject(EXPECTED_OUTCOMES);
    await expectBuyerResult(quickOrderPage);

    await expect(cartSheet.openButton).toHaveAccessibleName(`Open cart, ${CART_UNIT_COUNT} items`);
    await cartSheet.open();
    await expect(cartSheet.panel).toBeVisible();
    await expect(cartSheet.title).toHaveText(`Order (${CART_UNIT_COUNT} units)`);
    await expectCartLines(cartSheet);

    await cartSheet.close();
    await quickOrderPage.viewCartLink.click();
    await expect(page).toHaveURL(/\/cart$/);
    await expectCartLines(cartPage);

    await page.reload();
    await expect(cartPage.heading).toBeVisible();
    await expectCartLines(cartPage);
    await expect(cartSheet.openButton).toHaveAccessibleName(`Open cart, ${CART_UNIT_COUNT} items`);

    await cartSheet.open();
    await expect(cartSheet.title).toHaveText(`Order (${CART_UNIT_COUNT} units)`);
    await expectCartLines(cartSheet);

    for (const line of EXPECTED_CART_LINES) {
      await cartSheet.removeButtonsForSku(line.sku).click();
      await expect(cartSheet.removeButtonsForSku(line.sku)).toHaveCount(0);
    }
    await expect(cartSheet.removeButtons).toHaveCount(0);
    await expect(cartSheet.emptyMessage).toBeVisible();
    await expect(cartSheet.title).toHaveText('Order (0 units)');

    await cartSheet.close();
    await expect(cartPage.emptyMessage).toBeVisible();
  });
});
