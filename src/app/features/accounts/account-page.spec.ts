import { TestBed } from '@angular/core/testing';
import { Opened, open } from '../../testing/page';
import { AccountPage } from './account-page';

const account = (change: Record<string, unknown> = {}) => ({
  userId: 'u1',
  email: 'nora@example.com',
  firstName: 'Nora',
  lastName: 'Client',
  phone: null,
  nationality: 'Marocaine',
  preferredLanguage: 'fr',
  status: 'ENABLED',
  suspendedAt: null,
  suspendedReason: null,
  emailVerifiedAt: null,
  emailUndeliverableAt: null,
  emailUndeliverableReason: null,
  lastLoginAt: null,
  createdAt: '2026-12-01T10:00:00Z',
  ...change,
});

describe('the page of a client', () => {
  it('opens their posts, for who may see the community', async () => {
    const show = async (permissions: string[]): Promise<Opened> => {
      const page = await open(AccountPage, { path: 'accounts/:kind/:id', at: '/accounts/clients/c1', permissions });
      await page.answer('GET', '/admin/clients/c1', { id: 'c1', account: account(), addresses: [], createdAt: '2026-12-01T10:00:00Z' });
      return page;
    };
    expect((await show(['ACCOUNTS_VIEW', 'COMMUNITY_VIEW'])).controls('Posts')[0].getAttribute('href')).toBe('/posts?authorUserId=u1');
    TestBed.resetTestingModule();
    expect((await show(['ACCOUNTS_VIEW'])).controls('Posts')).toHaveLength(0);
  });
});

describe('the address of an account', () => {
  const show = async (permissions: string[], change: Record<string, unknown> = {}): Promise<Opened> => {
    const page = await open(AccountPage, { path: 'accounts/:kind/:id', at: '/accounts/clients/c1', permissions });
    await page.answer('GET', '/admin/clients/c1', { id: 'c1', account: account(change), addresses: [], createdAt: '2026-12-01T10:00:00Z' });
    return page;
  };

  it('is confirmed by hand, after a question', async () => {
    const page = await show(['ACCOUNTS_VIEW', 'ACCOUNTS_EDIT']);
    expect(page.text).toContain('Address not confirmed');
    await page.click('Confirm by hand');
    expect(page.text).toContain('Only when you are sure that nora@example.com belongs to this person.');
    page.notAsked('PUT', '/admin/accounts/u1/email-verified');
    await page.click('Confirm by hand', 1);
    await page.answer('PUT', '/admin/accounts/u1/email-verified', account({ emailVerifiedAt: '2026-12-29T10:00:00Z' }));
    expect(page.text).toContain('Address confirmed on');
    expect(page.controls('Confirm by hand')).toHaveLength(0);
  });

  it('shows a refused address, and sends mails to it again', async () => {
    const page = await show(['ACCOUNTS_VIEW', 'ACCOUNTS_EDIT'], { emailUndeliverableAt: '2026-12-20T10:00:00Z', emailUndeliverableReason: 'ADDRESS_REFUSED' });
    expect(page.text).toContain('this address does not exist');
    await page.click('Send mails again');
    await page.answer('DELETE', '/admin/accounts/u1/email-undeliverable', account());
    expect(page.text).not.toContain('this address does not exist');
  });

  it('is only shown to someone who may not edit the account', async () => {
    const page = await show(['ACCOUNTS_VIEW'], { emailUndeliverableAt: '2026-12-20T10:00:00Z', emailUndeliverableReason: 'SOMETHING_NEW' });
    expect(page.text).toContain('The mail server refused this address.');
    expect(page.controls('Send mails again')).toHaveLength(0);
    expect(page.controls('Confirm by hand')).toHaveLength(0);
  });

  it('keeps a nationality typed in words, and reads the account again when it changed elsewhere', async () => {
    const page = await show(['ACCOUNTS_VIEW', 'ACCOUNTS_EDIT']);
    await page.click('Save');
    const sent = await page.refuse('PUT', '/admin/clients/c1', 409, 'CONFLICT');
    expect(sent.body).toMatchObject({ account: { nationality: 'Marocaine' } });
    await page.answer('GET', '/admin/clients/c1', { id: 'c1', account: account({ firstName: 'Nour' }), addresses: [], createdAt: '2026-12-01T10:00:00Z' });
    expect(page.field('first').value).toBe('Nour');
  });
});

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
