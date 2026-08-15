import { BasePage } from './BasePage.js';

export class CatalogPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { level: 1, name: 'All materials' });

  async goto(): Promise<void> {
    await this.page.goto('/catalog');
  }
}
