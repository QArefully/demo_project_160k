import { expect, test } from '../fixtures/test.js';

test.describe('catalog discovery', () => {
  test('opens the catalog from the home page', async ({ homePage, catalogPage, page }) => {
    await homePage.goto();
    await expect(homePage.heading).toBeVisible();

    await homePage.browseMaterials();

    await expect(page).toHaveURL(/\/catalog$/);
    await expect(catalogPage.heading).toBeVisible();
  });
});
