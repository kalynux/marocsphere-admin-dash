import { Type } from '@angular/core';
import { Opened, open } from '../../testing/page';
import { OrderPage } from './order-page';

const order = (change: Record<string, unknown> = {}) => ({
  id: 'o1',
  reference: 'MS-1',
  checkoutId: 'k1',
  artisan: { id: 'a1', firstName: 'Fatima', lastName: 'Alaoui', city: 'Safi', cooperativeName: null },
  client: { id: 'c1', userId: 'u1', firstName: 'Sam', lastName: 'Client' },
  items: [{ productId: 'p1', name: 'Tagine', imageUrl: null, unitPrice: 20000, quantity: 1, lineTotal: 20000 }],
  itemsSubtotal: 20000,
  shippingFee: 5000,
  total: 25000,
  currency: 'MAD',
  commissionPercent: 10,
  shippingAddress: null,
  shipping: null,
  status: 'DELIVERED',
  paymentStatus: 'PARTIALLY_REFUNDED',
  paymentDueBy: null,
  paidAt: '2026-12-20T10:00:00Z',
  shipBy: null,
  shippedAt: null,
  deliveredAt: null,
  tracking: null,
  refundedAmount: 3000,
  cancellationReason: null,
  cancelledBy: null,
  statusHistory: [],
  refunds: [
    { amount: 1000, reason: 'Chipped', at: '2026-12-21T10:00:00Z', byUserId: 'u9', atProvider: false },
    { amount: 2000, reason: null, at: '2026-12-22T10:00:00Z', byUserId: null, atProvider: true },
  ],
  paymentId: 'pay1',
  createdAt: '2026-12-20T09:00:00Z',
  updatedAt: '2026-12-20T09:00:00Z',
  ...change,
});
const show = async (permissions: string[], o = order()): Promise<Opened> => {
  const page = await open(OrderPage as Type<unknown>, { path: 'orders/:id', at: '/orders/o1', permissions });
  await page.answer('GET', '/admin/orders/o1', o);
  return page;
};

describe('one order', () => {
  it('lists every refund, and where it was made', async () => {
    const page = await show(['ORDERS_VIEW']);
    for (const text of ['10 MAD', 'Chipped', '20 MAD', 'made in Stripe']) expect(page.text).toContain(text);
    expect(page.controls('Refund')).toHaveLength(0);
  });

  it('refunds what is left at most, in centimes', async () => {
    const page = await show(['ORDERS_VIEW', 'ORDERS_REFUND']);
    await page.click('Refund');
    await page.type('amount', '220.50');
    await page.type('reason', 'Lost');
    expect((page.controls('Refund').at(-1) as HTMLButtonElement).disabled).toBe(true);
    await page.type('amount', '120,50');
    await page.click('Refund', 1);
    const sent = await page.refuse('POST', '/admin/orders/o1/refund', 409, 'CONFLICT');
    expect(sent.body).toEqual({ amount: 12050, reason: 'Lost' });
    // The money may have moved: the order is read again.
    await page.answer('GET', '/admin/orders/o1', order({ refundedAmount: 15050 }));
    expect(page.text).toContain('150.50 MAD');
  });

  it('says in MAD how much is left when the API finds the amount too high', async () => {
    const page = await show(['ORDERS_VIEW', 'ORDERS_REFUND']);
    await page.click('Refund');
    await page.type('amount', '120');
    await page.type('reason', 'Lost');
    await page.click('Refund', 1);
    await page.refuse('POST', '/admin/orders/o1/refund', 400, 'VALIDATION_ERROR', { fields: { amount: 'At most 9050 can be refunded' } });
    expect(page.text).toContain('90.50 MAD at most.');
    expect(page.field('amount').value).toBe('120');
  });
});
