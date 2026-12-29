import { open } from '../../testing/page';
import { AccountPage } from './account-page';

describe('the form of a new artisan', () => {
  it('offers the crafts of the list, and sends the code', async () => {
    const page = await open(AccountPage, { path: 'accounts/:kind/new', at: '/accounts/artisans/new', permissions: ['ACCOUNTS_VIEW', 'ACCOUNTS_EDIT'] });
    await page.answer('GET', '/admin/cooperatives', [], 0);
    await page.answer('GET', '/admin/dmcs', [], 0);
    const options = [...page.field<HTMLSelectElement>('craft').options];
    expect(options).toHaveLength(15);
    expect(options.map((o) => o.textContent)).toContain('Pottery and ceramics');

    // Without a craft the API would refuse the whole request without naming the field.
    await page.click('Create the account');
    page.notAsked('POST', '/admin/artisans');
    expect(page.text).toContain('Choose a craft from the list.');

    await page.type('craft', 'POTTERY');
    await page.click('Create the account');
    const request = await page.answer('POST', '/admin/artisans', { id: 'a1' });
    expect(request.body).toMatchObject({ profile: { craftCategory: 'POTTERY' } });
  });
});
