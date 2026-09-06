import { BasePage } from './BasePage.js';

/**
 * The order sheet is a header-level component rather than a route, so it is modelled as its own
 * Page Object and shared by every journey that opens the cart.
 */
export class CartSheetPage extends BasePage {
  /** The trigger label carries the item count, so match the stable prefix. */
  readonly openButton = this.page.getByRole('button', { name: /^Open cart/ });
  readonly panel = this.page.getByRole('dialog', { name: /^Order \(/ });
  readonly title = this.panel.getByRole('heading', { name: /^Order \(/ });
  readonly removeButtons = this.panel.getByRole('button', { name: 'Remove' });
  readonly emptyMessage = this.panel.getByText('Your order is empty');

  async open(): Promise<void> {
    await this.openButton.click();
    await this.panel.waitFor();
  }

  async removeFirstLine(): Promise<void> {
    await this.removeButtons.first().click();
  }
}
