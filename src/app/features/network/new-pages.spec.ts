import { open } from '../../testing/page';
import { PassportPage } from '../passports/passport-page';
import { PartnerPage } from './partner-page';

/** Opened by the router, which gives no `id` on `/new`: the form must show, not wait for ever. */
describe('the pages that create', () => {
  const permissions = ['COOPERATIVES_VIEW', 'COOPERATIVES_EDIT', 'CATALOG_VIEW'];

  it('shows the form of a new partner', async () => {
    const page = await open(PartnerPage, { path: 'partners/new', permissions });
    expect(page.element.querySelector('#name')).not.toBeNull();
  });

  it('asks which product a new passport tells about, then shows its form', async () => {
    const page = await open(PassportPage, { path: 'passports/new', permissions });
    expect(page.element.querySelector('#name')).toBeNull();
    await page.answer('GET', '/admin/products', [{ id: 'x1', name: 'Bol bleu', artisan: null }], 1);
    await page.click('Bol bleu');
    expect(page.element.querySelector('#name')).not.toBeNull();
  });
});
