import { BasePage } from './BasePage.js';

export class HomePage extends BasePage {
  readonly heading = this.page.getByRole('heading', {
    level: 1,
    name: 'Materials supply with operational clarity.',
  });
  readonly browseMaterialsButton = this.page.getByRole('button', { name: 'Browse materials' });

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async browseMaterials(): Promise<void> {
    await this.browseMaterialsButton.click();
  }
}
