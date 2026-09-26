import { test as base } from '@playwright/test';
import { AccountPage } from '../pages/AccountPage.js';
import { CartSheetPage } from '../pages/CartSheetPage.js';
import { CatalogPage } from '../pages/CatalogPage.js';
import { HomePage } from '../pages/HomePage.js';
import { LoginPage } from '../pages/LoginPage.js';

interface PageFixtures {
  accountPage: AccountPage;
  cartSheet: CartSheetPage;
  catalogPage: CatalogPage;
  homePage: HomePage;
  loginPage: LoginPage;
}

export const test = base.extend<PageFixtures>({
  accountPage: async ({ page }, use) => {
    await use(new AccountPage(page));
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
});

export { expect } from '@playwright/test';
