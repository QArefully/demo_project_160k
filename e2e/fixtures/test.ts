import { test as base } from '@playwright/test';
import { AccountPage } from '../pages/AccountPage.js';
import { CartSheetPage } from '../pages/CartSheetPage.js';
import { CartPage } from '../pages/CartPage.js';
import { CatalogPage } from '../pages/CatalogPage.js';
import { HomePage } from '../pages/HomePage.js';
import { LoginPage } from '../pages/LoginPage.js';
import { QuickOrderPage } from '../pages/QuickOrderPage.js';

interface PageFixtures {
  accountPage: AccountPage;
  cartPage: CartPage;
  cartSheet: CartSheetPage;
  catalogPage: CatalogPage;
  homePage: HomePage;
  loginPage: LoginPage;
  quickOrderPage: QuickOrderPage;
}

export const test = base.extend<PageFixtures>({
  accountPage: async ({ page }, use) => {
    await use(new AccountPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  cartSheet: async ({ page }, use) => {
    await use(new CartSheetPage(page));
  },
  catalogPage: async ({ page }, use) => {
    await use(new CatalogPage(page));
  },
  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  quickOrderPage: async ({ page }, use) => {
    await use(new QuickOrderPage(page));
  },
});

export { expect } from '@playwright/test';
