import { Type } from '@angular/core';
import { Opened, open } from '../../testing/page';
import { PayoutPage } from './payout-page';

const RIB = '011780000012345678901234';
const payout = (account: Record<string, unknown> = {}, change: Record<string, unknown> = {}) => ({
  id: 'p1',
  reference: 'MS-P-1',
  beneficiaryType: 'ARTISAN',
  beneficiaryId: 'a1',
  beneficiaryName: 'Fatima Alaoui',
  amount: 123450,
  currency: 'MAD',
  earningIds: ['e1'],
  account: { holderName: 'Fatima Alaoui', bankName: 'Bank', rib: RIB, ribLast4: '1234', masked: false, updatedAt: null, ...account },
  status: 'PENDING',
  bankReference: null,
  failureReason: null,
  createdAt: '2026-12-15T06:00:00Z',
  paidAt: null,
  failedAt: null,
  ...change,
});
const show = async (permissions: string[], p = payout()): Promise<Opened> => {
  const page = await open(PayoutPage as Type<unknown>, { path: 'payouts/:id', at: '/payouts/p1', permissions });
  await page.answer('GET', '/admin/payouts/p1', p);
  return page;
};
const copies = (page: Opened) => page.element.querySelectorAll('app-copy').length;

describe('one payout', () => {
  it('gives what the bank asks to copy: amount, reference, RIB', async () => {
    const page = await show(['PAYOUTS_VIEW', 'PAYOUTS_MANAGE']);
    expect(page.text).toContain(RIB);
    expect(copies(page)).toBe(3);
  });

  it('shows a masked RIB to those who only look, and nothing to do', async () => {
    const page = await show(['PAYOUTS_VIEW'], payout({ rib: '1234', masked: true }));
    expect(page.text).toContain('…1234');
    expect(page.text).toContain('The full RIB is shown to those who manage payouts.');
    expect(copies(page)).toBe(0);
    expect(page.controls('Mark paid')).toHaveLength(0);
  });

  it('warns the one who pays when the server cannot read the account any more', async () => {
    const page = await show(['PAYOUTS_VIEW', 'PAYOUTS_MANAGE'], payout({ rib: '1234', masked: true }));
    expect(page.text).toContain('Do not make this transfer');
    expect(copies(page)).toBe(2);
  });

  it('says that the person reads why it failed, and sends the reason', async () => {
    const page = await show(['PAYOUTS_VIEW', 'PAYOUTS_MANAGE']);
    await page.click('Mark failed');
    expect(page.text).toContain('gets this reason as you type it');
    await page.type('reason', 'The bank refused the RIB');
    await page.click('Mark failed', 1);
    const sent = await page.answer('POST', '/admin/payouts/p1/mark-failed', payout({}, { status: 'FAILED', failureReason: 'The bank refused the RIB' }));
    expect(sent.body).toEqual({ reason: 'The bank refused the RIB' });
    expect(copies(page)).toBe(0);
  });
});
