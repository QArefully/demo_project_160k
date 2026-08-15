import { BasePage } from './BasePage.js';

export interface LoginCredentials {
  email: string;
  password: string;
  country?: 'UK' | 'DE' | 'US' | 'CN' | 'PL' | 'ES' | 'FR';
}

export class LoginPage extends BasePage {
  private readonly main = this.page.getByRole('main');
  readonly heading = this.main.getByRole('heading', { level: 1, name: 'Sign In' });
  readonly emailInput = this.main.getByLabel('Email');
  readonly passwordInput = this.main.getByLabel('Password');
  readonly countrySelect = this.main.getByRole('combobox', { name: 'Country' });
  readonly submitButton = this.main.getByRole('button', { name: 'Sign In' });

  async goto(): Promise<void> {
    await this.page.goto('/login');
  }

  async signIn({ email, password, country = 'UK' }: LoginCredentials): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.countrySelect.selectOption(country);
    await this.submitButton.click();
  }
}
