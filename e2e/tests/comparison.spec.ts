import { expect, test } from '../fixtures/test.js';

test.describe('Product comparison', () => {
  test('compares two selected catalog products', async ({
    catalogPage,
    comparisonPage,
    page,
  }) => {
    await catalogPage.goto();
    await expect(catalogPage.trayCount).toHaveText('0 products selected for comparison');
    await expect(catalogPage.compareSelectedDisabled).toBeDisabled();

    await catalogPage.comparePottingMixButton.click();
    await expect(catalogPage.comparePottingMixButton).toHaveAttribute('aria-pressed', 'true');
    await expect(catalogPage.trayCount).toHaveText('1 product selected for comparison');

    await catalogPage.compareRapidSetButton.click();
    await expect(catalogPage.compareRapidSetButton).toHaveAttribute('aria-pressed', 'true');
    await expect(catalogPage.trayCount).toHaveText('2 products selected for comparison');

    const responsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== 'GET') return false;
      const url = new URL(response.url());
      return (
        url.pathname.endsWith('/api/products/compare') &&
        url.searchParams.get('ids') === '1048,1049'
      );
    });

    await catalogPage.compareSelectedLink.click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      items: Array<{ id: string; status: string }>;
    };
    expect(body.items.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: '1048', status: 'available' },
      { id: '1049', status: 'available' },
    ]);

    await expect(page).toHaveURL(/\/compare\?ids=1048,1049$/);
    await expect(comparisonPage.heading).toBeVisible();
    await expect(comparisonPage.table).toBeVisible();

    await expect(comparisonPage.columnHeaders).toHaveCount(3);
    await expect(comparisonPage.columnHeaders.first()).toHaveText('Specification');
    await expect(comparisonPage.productLinks).toHaveText([
      'Potting Mix Amendment',
      'Rapid-Set Cement',
    ]);
    await expect(comparisonPage.productLinks.nth(0)).toHaveAttribute('href', '/products/1048');
    await expect(comparisonPage.productLinks.nth(1)).toHaveAttribute('href', '/products/1049');
    await expect(comparisonPage.firstDataCells).toHaveCount(2);
  });
});
