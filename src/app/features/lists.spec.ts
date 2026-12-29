import { Location } from '@angular/common';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Opened, open } from '../testing/page';
import { AccountsPage } from './accounts/accounts-page';
import { AuditPage } from './audit/audit-page';
import { BookingsPage } from './bookings/bookings-page';
import { GroupsPage } from './community/groups-page';
import { PostsPage } from './community/posts-page';
import { CooperativesPage } from './cooperatives/cooperatives-page';
import { EarningsPage } from './earnings/earnings-page';
import { LandmarksPage } from './landmarks/landmarks-page';
import { ListingsPage } from './listings/listings-page';
import { OrdersPage } from './orders/orders-page';
import { PaymentsPage } from './payments/payments-page';
import { PayoutsPage } from './payouts/payouts-page';
import { ReportsPage } from './reports/reports-page';
import { ShipmentsPage } from './shipments/shipments-page';
import { TeamPage } from './team/team-page';

const at = '2026-12-25T10:00:00Z';
const person = { id: 'x1', userId: 'u1', firstName: 'Amina', lastName: 'Alaoui', name: 'Amina Alaoui' };
const account = { ...person, email: 'amina@example.com', status: 'ENABLED', nationality: 'FR', lastLoginAt: null };
const listing = { id: 'p1', status: 'PUBLISHED', coverUrl: null, coverSizes: null, hiddenAt: null, createdAt: at };

/** A list: its page and address, what it asks, a row of the answer, its corner, and the page a row opens. */
interface Case {
  name: string;
  page: unknown;
  path: string;
  at?: string;
  asks: string;
  row: Record<string, unknown>;
  opens?: string;
  status?: string;
}

const cases: Case[] = [
  {
    name: 'orders', page: OrdersPage, path: 'orders', asks: '/admin/orders', opens: '/orders/o1', status: 'Delivered',
    row: { id: 'o1', reference: 'MS-O-1', status: 'DELIVERED', client: person, artisan: { ...person, cooperativeName: null }, items: [{}], total: 45000, createdAt: at },
  },
  {
    name: 'bookings', page: BookingsPage, path: 'bookings', asks: '/admin/reservations', opens: '/bookings/b1', status: 'Confirmed',
    row: { id: 'b1', reference: 'MS-B-1', offeringType: 'WORKSHOP', status: 'CONFIRMED', snapshot: { title: 'Zellige' }, client: person, provider: person, startAt: at, timezone: 'Africa/Casablanca', amount: 60000 },
  },
  {
    name: 'payments', page: PaymentsPage, path: 'payments', asks: '/admin/payments', opens: '/payments/y1', status: 'Captured',
    row: { id: 'y1', provider: 'stripe', providerIntentId: 'pi_1', purpose: 'ORDER', status: 'CAPTURED', amount: 45000, amountRefunded: 0, capturedAt: null, createdAt: at },
  },
  {
    name: 'payouts', page: PayoutsPage, path: 'payouts', asks: '/admin/payouts', opens: '/payouts/v1', status: 'Paid',
    row: { id: 'v1', reference: 'MS-V-1', beneficiaryType: 'GUIDE', beneficiaryName: 'Omar', amount: 54000, status: 'PAID', createdAt: at },
  },
  {
    name: 'earnings', page: EarningsPage, path: 'earnings', at: '/earnings?tab=ledger', asks: '/admin/earnings', status: 'Held',
    row: { id: 'e1', beneficiaryType: 'GUIDE', beneficiaryId: 'g1', sourceType: 'BOOKING', reservationId: 'b1', reference: 'MS-B-1', gross: 60000, commission: 6000, commissionPercent: 10, net: 54000, status: 'HELD', holdUntil: at, createdAt: at },
  },
  {
    name: 'earnings due', page: EarningsPage, path: 'earnings', asks: '/admin/earnings/due',
    row: { beneficiaryType: 'GUIDE', beneficiaryId: 'g1', beneficiaryName: 'Omar', amount: 54000, earnings: 1, hasAccount: true },
  },
  {
    name: 'parcels', page: ShipmentsPage, path: 'shipments', asks: '/admin/shipments', opens: '/shipments/s1', status: 'In transit',
    row: { id: 's1', trackingNumber: 'T-1', carrier: 'dhl', service: 'EXPRESS', orderReference: 'MS-O-1', from: { city: 'Safi' }, to: { city: 'Lyon', countryCode: 'FR' }, international: true, events: [], createdAt: at, status: 'IN_TRANSIT' },
  },
  {
    name: 'accounts', page: AccountsPage, path: 'accounts/:kind', at: '/accounts/clients', asks: '/admin/clients', opens: '/accounts/clients/c1', status: 'Enabled',
    row: { id: 'c1', account, createdAt: at },
  },
  {
    name: 'products', page: ListingsPage, path: ':kind', at: '/products', asks: '/admin/products', opens: '/products/p1',
    row: { ...listing, name: 'Tagine', category: 'TEXTILES', artisanEnabled: true, sale: { enabled: true, price: 35000 }, workshop: null, artisan: { ...person, city: 'Safi' } },
  },
  {
    name: 'experiences', page: ListingsPage, path: ':kind', at: '/experiences', asks: '/admin/experiences', opens: '/experiences/p1',
    row: { ...listing, title: 'A walk', category: 'CULTURAL', guideListed: true, pricePerPerson: 20000, guide: { ...person, city: 'Fès' } },
  },
  {
    name: 'posts', page: PostsPage, path: 'posts', asks: '/admin/community/posts', opens: '/posts/p1',
    row: { id: 'p1', text: 'Sunset', images: [], author: { name: 'Lea Martin', enabled: true }, group: null, likeCount: 4, publishedAt: at, hiddenAt: null },
  },
  {
    name: 'reports', page: ReportsPage, path: 'reports', asks: '/admin/report-cases', opens: '/reports/r1',
    row: { id: 'r1', itemType: 'PRODUCT', title: 'Tagine', reportCount: 1, owner: { name: 'Amina', role: 'ARTISAN' }, reasons: ['SPAM'], decision: null, firstReportedAt: at, lastReportedAt: at },
  },
  {
    name: 'team', page: TeamPage, path: 'team', asks: '/admin/staff', opens: '/team/m1', status: 'Enabled',
    row: { id: 'm1', role: 'SUPPORT', level: 3, account },
  },
  {
    name: 'groups', page: GroupsPage, path: 'groups', asks: '/admin/community/groups', opens: '/groups/g1', status: 'On the site',
    row: { id: 'g1', slug: 'surf', name: { fr: 'Surf', en: 'Surf', ar: 'ركوب الأمواج' }, cover: null, position: 10, memberCount: 3, postCount: 2, archivedAt: null },
  },
  {
    name: 'landmarks', page: LandmarksPage, path: 'landmarks', asks: '/admin/landmarks', opens: '/landmarks/l1',
    row: { id: 'l1', name: 'Bou Inania', category: 'MADRASA', zone: 'Fès', entryFee: 2000, unesco: false },
  },
  {
    name: 'cooperatives', page: CooperativesPage, path: 'cooperatives', asks: '/admin/cooperatives',
    row: { id: 'k1', name: 'Poterie de Safi', city: 'Safi', artisanCount: 2, createdByUserId: null, createdAt: at },
  },
  {
    name: 'audit', page: AuditPage, path: 'audit', asks: '/admin/audit', status: 'Details',
    row: { id: 'a1', at, actor: { ...account, role: 'ADMIN' }, method: 'DELETE', route: '/api/admin/clients/{id}', targetId: 'x1', permissions: [], status: 200 },
  },
];

const show = async (c: Case): Promise<Opened> => {
  const page = await open(c.page as Type<unknown>, { path: c.path, at: c.at, permissions: ['PAYOUTS_VIEW', 'COOPERATIVES_EDIT'] });
  await page.answer('GET', c.asks, [c.row], 1);
  return page;
};
const words = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Too narrow for its columns, a table shows its rows as items: the headings are no longer above, so each cell carries its own. */
describe('a list on a phone', () => {
  it.each(cases)('says what each value is: $name', async (c) => {
    const { element } = await show(c);
    const headings = [...element.querySelectorAll('th')].map(words);
    const cells = [...element.querySelectorAll<HTMLElement>('tbody tr td')];
    expect(cells.length).toBe(headings.length);
    expect(element.querySelectorAll('.cell-title').length).toBe(1);
    expect(words(element.querySelector('.cell-status'))).toBe(c.status ?? '');
    cells.forEach((cell, i) => {
      if (!cell.matches('.cell-title, .cell-status')) expect(cell.dataset['label'] ?? '').toBe(headings[i]);
    });
  });

  it.each(cases)('stays a table for a screen reader, whose rows are no stop on the keyboard: $name', async (c) => {
    const { element } = await show(c);
    const roles = (selector: string) => [...new Set([...element.querySelectorAll(selector)].map((e) => e.getAttribute('role')))].join();
    expect(['table', 'thead, tbody', 'tr', 'th', 'td'].map(roles)).toEqual(['table', 'rowgroup', 'row', 'columnheader', 'cell']);
    expect(element.querySelectorAll('tr[tabindex="0"]').length).toBe(0);
  });

  it.each(cases.filter((c) => c.opens))('opens from its title and from anywhere on the item: $name', async (c) => {
    const page = await show(c);
    expect(page.element.querySelector('.cell-title a')?.getAttribute('href')).toBe(c.opens);
    page.element.querySelector<HTMLElement>('td[data-label]')!.click();
    await page.settle();
    expect(TestBed.inject(Location).path()).toBe(c.opens);
  });
});
