import { Type } from '@angular/core';
import { Opened, open } from '../../testing/page';
import { OverviewPage } from './overview-page';

const figures = (change: Record<string, number> = {}) => ({
  payments: 0, charged: 0, shipping: 0, refunded: 0, commission: 0, fees: 0, paymentsWithoutFee: 0, net: 0, paidOut: 0, ...change,
});
const money = (change: Record<string, unknown> = {}) => ({
  generatedAt: '2026-12-29T10:00:00Z',
  from: '2026-11-01',
  to: '2026-12-29',
  totals: figures({ payments: 3, charged: 468000, shipping: 12000, commission: 7000, fees: 9050, net: -2050 }),
  months: [
    { month: '2026-11', figures: figures({ charged: 468000 }) },
    { month: '2026-12', figures: figures({ commission: 7000, fees: 9050, net: -2050 }) },
  ],
  owed: { held: 100000, available: -5000, inPayout: 0 },
  orders: { total: 1, byStatus: { DELIVERED: 1 } },
  bookings: { total: 0, byStatus: {} },
  topArtisans: [{ id: 'a1', name: 'Fatima Alaoui', count: 2, sales: 456000, commission: 7000 }, { id: 'a2', name: null, count: 1, sales: 100, commission: 10 }],
  topGuides: [],
  ...change,
});
const stats = {
  generatedAt: '2026-12-29T10:00:00Z',
  accounts: [],
  marketplace: { artisansListed: 1, guidesCertified: 1, guidesListed: 1, productsPublished: 1, experiencesPublished: 1, landmarks: 1, cooperatives: 1 },
  bookings: { total: 0, byStatus: {} },
  breakdowns: { guideLanguages: [], artisanCrafts: [], clientNationalities: [], productCategories: [], experienceCategories: [] },
};
const show = async (permissions: string[], data = money(), at = '/'): Promise<Opened> => {
  const page = await open(OverviewPage as Type<unknown>, { path: '', at, permissions });
  await page.answer('GET', '/admin/stats', stats);
  await page.answer('GET', '/admin/stats/money', data);
  return page;
};

describe('the money on the overview', () => {
  it('is not asked for without the right to see it', async () => {
    const page = await open(OverviewPage as Type<unknown>, { path: '', at: '/', permissions: ['ACCOUNTS_VIEW'] });
    page.notAsked('GET', '/admin/stats');
    page.notAsked('GET', '/admin/stats/money');
    expect(page.text).not.toContain('Money');
  });

  it('shows the period, a loss, and what is owed now', async () => {
    const page = await show(['STATS_VIEW', 'ACCOUNTS_VIEW']);
    for (const text of ['4,680 MAD', '-20.50 MAD', '-50 MAD', 'The commission less the payment fees.', 'Fatima Alaoui', 'Closed account']) expect(page.text).toContain(text);
    expect(page.text).not.toContain('fee is not known');
    expect(page.controls('Fatima Alaoui')).toHaveLength(1);
  });

  it('says when some payment fees are not known', async () => {
    const page = await show(['STATS_VIEW'], money({ totals: figures({ payments: 3, paymentsWithoutFee: 3 }) }));
    expect(page.text.match(/Payments whose fee is not known, not counted: 3/g)).toHaveLength(2);
    // A name only: this member may not open the account.
    expect(page.controls('Fatima Alaoui')).toHaveLength(0);
  });

  it('shows the same months as a table', async () => {
    const page = await show(['STATS_VIEW']);
    await page.click('Show the table');
    const rows = [...page.element.querySelectorAll('tr')].map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim());
    expect(rows.find((r) => r.startsWith('Dec 26'))).toContain('-20.50 MAD');
    expect(rows.find((r) => r.startsWith('Nov 26'))).toContain('4,680 MAD');
  });

  it('asks for the period of the address, once', async () => {
    const page = await open(OverviewPage as Type<unknown>, { path: '', at: '/?from=2025-01-01&to=2025-12-31', permissions: ['STATS_VIEW'] });
    const asked = await page.answer('GET', '/admin/stats/money', money());
    expect([asked.params.get('from'), asked.params.get('to')]).toEqual(['2025-01-01', '2025-12-31']);
    page.notAsked('GET', '/admin/stats/money');
  });

  it('does not send a period the API refuses', async () => {
    const page = await show(['STATS_VIEW'], money(), '/?from=2026-11-01&to=2026-12-29');
    await page.type('money-to', '2026-10-01');
    expect(page.text).toContain('The end is before the start.');
    page.notAsked('GET', '/admin/stats/money');
  });
});
