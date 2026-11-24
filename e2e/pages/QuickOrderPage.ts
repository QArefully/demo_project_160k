import type { QuickOrderResponse } from '@shop/contracts/quick-order';
import type { Locator } from '@playwright/test';
import { BasePage } from './BasePage.js';

export interface QuickOrderSubmission {
  status: number;
  body: QuickOrderResponse;
}

export class QuickOrderPage extends BasePage {
  readonly heading = this.page.getByRole('heading', {
    level: 1,
    name: 'Add materials by item code',
  });
  readonly itemTextBox = this.page.getByRole('textbox', { name: 'Item codes and amounts' });
  readonly submitButton = this.page.getByRole('button', { name: 'Add to cart', exact: true });
  readonly result = this.page.getByRole('status', { name: 'Quick Order result' });
  readonly adjustedLines = this.result.getByRole('list', {
    name: 'Amounts adjusted for Quick Order',
  });
  readonly skippedLines = this.result.getByRole('list', {
    name: 'Lines not added from Quick Order',
  });
  readonly viewCartLink = this.result.getByRole('link', { name: 'View cart', exact: true });

  async goto(): Promise<void> {
    await this.page.goto('/quick-order');
  }

  adjustedLine(lineNumber: number): Locator {
    return this.adjustedLines.getByRole('listitem').filter({ hasText: `Line ${lineNumber}:` });
  }

  skippedLine(lineNumber: number): Locator {
    return this.skippedLines.getByRole('listitem').filter({ hasText: `Line ${lineNumber}:` });
  }

  async submit(text: string): Promise<QuickOrderSubmission> {
    const responsePromise = this.page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith('/quick-order'),
    );

    await this.itemTextBox.fill(text);
    await this.submitButton.click();

    const response = await responsePromise;
    const body = (await response.json()) as QuickOrderResponse;
    return { status: response.status(), body };
  }
}
