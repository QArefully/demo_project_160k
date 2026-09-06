import { expect, test } from '../fixtures/test.js';

test.describe('order sheet', () => {
  test('Add item to cart, then remove it and verify', async ({ catalogPage, cartSheet }) => {
    await catalogPage.goto();
    await expect(catalogPage.heading).toBeVisible();

    const cardIndex = await catalogPage.addRandomProductToOrder();
    test.info().annotations.push({ type: 'product card index', description: String(cardIndex) });

    await expect(cartSheet.openButton).toHaveAccessibleName(/^Open cart, /);

    await cartSheet.open();
    await expect(cartSheet.removeButtons).toHaveCount(1);

    await cartSheet.removeFirstLine();

    await expect(cartSheet.emptyMessage).toBeVisible();
    await expect(cartSheet.removeButtons).toHaveCount(0);
    await expect(cartSheet.title).toHaveText('Order (0 units)');
  });
});
