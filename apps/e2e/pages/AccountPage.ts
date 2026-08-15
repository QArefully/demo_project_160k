import { BasePage } from './BasePage.js';

export class AccountPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { level: 1, name: 'My Account' });

  async goto(): Promise<void> {
    await this.page.goto('/account');
  }
}
