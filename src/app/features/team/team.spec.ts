import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { MemberNewPage } from './member-new-page';
import { MemberPage } from './member-page';

const account = {
  userId: 'u1', email: 'agent@example.com', emailVerifiedAt: '2026-12-01T00:00:00Z', firstName: 'Nora', lastName: 'Agent', phone: null, nationality: null,
  preferredLanguage: 'fr', status: 'ENABLED', suspendedAt: null, suspendedReason: null, emailUndeliverableAt: null, emailUndeliverableReason: null, lastLoginAt: null, createdAt: '2026-12-01T00:00:00Z',
};

const member = async (permissions: string[]) => {
  const page = await open(MemberPage as Type<unknown>, { path: 'team/:id', at: '/team/u1', permissions });
  await page.answer('GET', '/admin/staff/u1', { id: 'u1', role: 'SUPPORT', level: 3, account });
  await page.answer('GET', '/admin/support-agents', [{ id: 'p1', account, specialty: 'Orders', coverageArea: null, createdAt: account.createdAt }], 1);
  return page;
};

describe('one support agent', () => {
  it('says that their conversations go back to the queue before suspending', async () => {
    const page = await member(['SUPPORT_STAFF_VIEW', 'SUPPORT_STAFF_SUSPEND']);
    await page.click('Suspend');
    expect(page.text).toContain('Their open conversations go back to the queue');
    page.notAsked('POST', '/admin/staff/u1/suspend');
  });

  it('can only be read by someone who may only look', async () => {
    const page = await member(['SUPPORT_STAFF_VIEW']);
    expect(page.controls('Suspend')).toHaveLength(0);
    expect(page.controls('Save')).toHaveLength(0);
    expect(page.element.querySelector('fieldset')!.disabled).toBe(true);
  });
});

describe('a new member', () => {
  it('is refused a short password, and shows a taken address under the email', async () => {
    const page = await open(MemberNewPage as Type<unknown>, { path: 'team/new', permissions: ['SUPPORT_STAFF_EDIT'] });
    for (const [id, value] of Object.entries({ email: 'a@example.com', password: 'elevenchars', first: 'A', last: 'B' })) await page.type(id, value);
    const create = page.element.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(create.disabled).toBe(true);
    await page.type('password', 'twelve-chars');
    create.click();
    await page.settle();
    await page.refuse('POST', '/admin/support-agents', 409, 'AUTH_EMAIL_TAKEN');
    expect(page.field('email').parentElement!.textContent).toContain('This email is already used by an account');
  });
});
