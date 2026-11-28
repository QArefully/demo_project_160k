import { BasePage } from './BasePage.js';

export class CatalogPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { level: 1, name: 'All materials' });
  /** Only purchasable cards render this label, so every match is a valid target. */
  readonly addToOrderButtons = this.page.getByRole('button', { name: 'Add to order' });
  readonly comparisonTray = this.page.getByRole('complementary', { name: 'Comparison tray' });
  readonly trayCount = this.comparisonTray.getByText(/^\d+ products? selected for comparison$/, { exact: true });
  readonly compareSelectedLink = this.comparisonTray.getByRole('link', {
    name: 'Compare selected',
    exact: true,
  });
  readonly compareSelectedDisabled = this.comparisonTray.getByRole('button', {
    name: 'Compare selected',
    exact: true,
  });
  readonly comparePottingMixButton = this.page.getByRole('button', {
    name: 'Compare Potting Mix Amendment',
    exact: true,
  });
  readonly compareRapidSetButton = this.page.getByRole('button', {
    name: 'Compare Rapid-Set Cement',
    exact: true,
  });

  async goto(): Promise<void> {
    await this.page.goto('/catalog');
  }

  /** Returns the chosen card index so a failing run reports which product was picked. */
  async addRandomProductToOrder(): Promise<number> {
    await this.addToOrderButtons.first().waitFor();
    const index = Math.floor(Math.random() * (await this.addToOrderButtons.count()));
    const button = this.addToOrderButtons.nth(index);
    await button.scrollIntoViewIfNeeded();
    await button.click();
    return index;
  }
}
