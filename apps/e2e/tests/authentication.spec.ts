import { expect, test } from '../fixtures/test.js';
import { customerCredentials } from '../test-data/testUsers.js';

test.describe('customer authentication', () => {
  test('returns a customer to a protected account page after sign-in', async ({
    accountPage,
    loginPage,
    page,
  }) => {
    await accountPage.goto();
    await expect(page).toHaveURL(/\/login$/);
    await expect(loginPage.heading).toBeVisible();

    await loginPage.signIn(customerCredentials);

    await expect(page).toHaveURL(/\/account$/);
    await expect(accountPage.heading).toBeVisible();
  });
});
