import { BasePage } from './BasePage.js';

export class ComparisonPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { level: 1, name: 'Compare materials' });
  readonly table = this.page.getByRole('table', {
    name: 'Product specifications comparison',
  });
  readonly columnHeaders = this.table.getByRole('columnheader');
  readonly productLinks = this.table.getByRole('link');
  readonly firstDataRow = this.table.getByRole('row').nth(1);
  readonly firstDataCells = this.firstDataRow.getByRole('cell');
}
