import type { Locator } from '@playwright/test';
import { BasePage } from './BasePage.js';

export class CartPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { level: 1, name: 'Your pallet order' });
  readonly emptyMessage = this.heading.locator('xpath=..').getByText('Your order is empty');
  readonly quickOrderLink = this.page.getByRole('link', {
    name: 'Quick order by item code',
    exact: true,
  });

  async goto(): Promise<void> {
    await this.page.goto('/cart');
  }

  lineForSku(sku: string): Locator {
    return this.page.getByText(`SKU: ${sku}`, { exact: false }).locator('xpath=../..');
  }

  quantityForSku(sku: string, quantity: number): Locator {
    return this.lineForSku(sku).getByText(String(quantity), { exact: true });
  }

  removeButtonsForSku(sku: string): Locator {
    return this.lineForSku(sku).getByRole('button', { name: 'Remove', exact: true });
  }
}
