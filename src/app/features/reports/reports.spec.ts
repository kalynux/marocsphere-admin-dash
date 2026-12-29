import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Opened, open } from '../../testing/page';
import { ReportPage } from './report-page';
import { ReportsPage } from './reports-page';

const ALL = ['REPORTS_VIEW', 'REPORTS_HANDLE', 'REPORTED_CONVERSATIONS_VIEW', 'CATALOG_VIEW', 'CATALOG_MODERATE', 'REVIEWS_VIEW', 'REVIEWS_MODERATE', 'ACCOUNTS_VIEW', 'ACCOUNTS_SUSPEND'];

const reportCase = (change: Record<string, unknown> = {}) => ({
  id: 'c1',
  itemType: 'PRODUCT',
  itemId: 'p1',
  itemState: 'ON_SITE',
  owner: { userId: 'u1', role: 'ARTISAN', profileId: 'a1', name: 'Fatima Alaoui', email: 'fatima@example.com', status: 'ENABLED' },
  copies: [{ title: 'Safi tagine', text: 'Glazed clay', rating: null }],
  textWithheld: false,
  reportCount: 1,
  reports: [{ reporter: { userId: 'u2', role: 'CLIENT', name: 'Ali Client', email: 'ali@example.com' }, reason: 'COUNTERFEIT', note: 'A copy of mine', createdAt: '2026-12-28T10:00:00Z' }],
  firstReportedAt: '2026-12-28T10:00:00Z',
  lastReportedAt: '2026-12-28T10:00:00Z',
  open: true,
  decision: null,
  erasedAt: null,
  ...change,
});
const decided = (action: string, reason: string | null = null) => ({ open: false, decision: { action, reason, byUserId: 'u9', at: '2026-12-29T10:00:00Z' } });
const message = (id: string, reported = false) => ({ id, senderRole: 'CLIENT', senderUserId: 'u1', senderName: 'Sam', body: 'Text of ' + id, reported, createdAt: '2026-12-28T10:00:00Z' });

describe('the reported items', () => {
  it('asks for the open cases, then for the decided ones', async () => {
    const page = await open(ReportsPage as Type<unknown>, { path: 'reports', permissions: ALL });
    const row = { ...reportCase(), title: 'Safi tagine', reasons: ['COUNTERFEIT', 'SCAM'] };
    const asked = await page.answer('GET', '/admin/report-cases', [row], 1);
    expect(asked.params.get('open')).toBe('true');
    for (const text of ['Safi tagine', 'Fatima Alaoui', 'Scam']) expect(page.text).toContain(text);

    await page.click('Decided');
    const again = await page.answer('GET', '/admin/report-cases', [], 0);
    expect(again.params.get('open')).toBe('false');
    expect(page.text).toContain('No decided report yet.');
  });
});

describe('one reported item', () => {
  const show = (permissions: string[], c = reportCase()): Promise<Opened> =>
    open(ReportPage as Type<unknown>, { path: 'reports/:id', at: '/reports/c1', permissions }).then(async (page) => {
      await page.answer('GET', '/admin/report-cases/c1', c);
      return page;
    });
  const buttons = (page: Opened) => ['No problem', 'Hide the item', 'Suspend the account'].map((b) => page.controls(b).length);

  it('offers each decision only with its own permission, and hides what can be hidden', async () => {
    expect(buttons(await show(ALL))).toEqual([1, 1, 1]);
  });

  it('offers nothing to someone who may only look', async () => {
    const page = await show(['REPORTS_VIEW']);
    expect(buttons(page)).toEqual([0, 0, 0]);
    expect(page.controls('Open the account')).toHaveLength(0);
  });

  it('does not offer to hide a product without the right to moderate products', async () => {
    expect(buttons(await show(ALL.filter((p) => p !== 'CATALOG_MODERATE')))).toEqual([1, 0, 1]);
  });

  it('never offers to hide an artisan', async () => {
    expect(buttons(await show(ALL, reportCase({ itemType: 'ARTISAN' })))).toEqual([1, 0, 1]);
  });

  it('opens a reported post and hides it, each with its own permission', async () => {
    const post = reportCase({ itemType: 'POST', itemId: 'p1', copies: [{ title: null, text: 'Buy from me', rating: null }] });
    let page = await show([...ALL, 'COMMUNITY_VIEW'], post);
    expect(buttons(page)).toEqual([1, 0, 1]);
    expect(page.controls('See the item as it is today')[0].getAttribute('href')).toBe('/posts/p1');
    expect(page.text).toContain('Buy from me');
    expect(page.text).toContain('Photos are not copied here');
    TestBed.resetTestingModule();
    page = await show([...ALL, 'COMMUNITY_MODERATE'], post);
    expect(buttons(page)).toEqual([1, 1, 1]);
    expect(page.controls('See the item as it is today')).toHaveLength(0);
    expect(page.text).not.toContain('already off the site');
    await page.click('Suspend the account');
    expect(page.text).toContain('their posts leave the site');
  });

  it('says that a post is hidden already, that dismissing shows it again and hiding keeps it hidden', async () => {
    const page = await show([...ALL, 'COMMUNITY_MODERATE'], reportCase({ itemType: 'POST', itemId: 'p1', itemState: 'HIDDEN' }));
    expect(page.text).toContain('This post is already off the site');
    // Nobody may have looked at it yet.
    expect(page.text).not.toContain('Hidden by staff');
    await page.click('Hide the item');
    expect(page.text).toContain('It stays off the site, with your reason');
    await page.click('Back');
    await page.click('No problem');
    expect(page.text).toContain('If its reports hid it, it comes back on the site at once');
    expect(page.text).not.toContain('The item stays.');
    await page.click('No problem', 1);
    await page.answer('POST', '/admin/report-cases/c1/dismiss', reportCase({ ...decided('DISMISSED'), itemType: 'POST', itemId: 'p1', itemState: 'ON_SITE' }));
    expect(page.text).toContain('On the site');
    expect(page.text).not.toContain('already off the site');
  });

  it('hides the item with a reason its author reads', async () => {
    const page = await show(ALL);
    await page.click('Hide the item');
    expect(page.text).toContain('Never say who reported it');
    await page.type('reason', 'These photos are not yours');
    await page.click('Hide the item', 1);
    const sent = await page.answer('POST', '/admin/report-cases/c1/hide', reportCase({ ...decided('HIDDEN', 'These photos are not yours'), itemState: 'HIDDEN' }));
    expect(sent.body).toEqual({ reason: 'These photos are not yours' });
    expect(page.text).toContain('Item hidden');
    expect(buttons(page)).toEqual([0, 0, 0]);
  });

  it('shows the decision of a colleague who was faster', async () => {
    const page = await show(ALL);
    await page.click('No problem');
    await page.click('No problem', 1);
    const sent = await page.refuse('POST', '/admin/report-cases/c1/dismiss', 409, 'REPORT_CASE_DECIDED');
    expect(sent.body).toEqual({});
    await page.answer('GET', '/admin/report-cases/c1', reportCase(decided('SUSPENDED')));
    expect(page.text).toContain('Account suspended');
    expect(buttons(page)).toEqual([0, 0, 0]);
  });

  it('warns that a review stays when its author is suspended', async () => {
    const page = await show(ALL, reportCase({ itemType: 'REVIEW' }));
    await page.click('Suspend the account');
    expect(page.text).toContain('The review stays on the site');
  });

  it('reads the conversation only when asked, around the reported message', async () => {
    const page = await show(ALL, reportCase({ itemType: 'MESSAGE', itemId: 'm5', itemState: null }));
    page.notAsked('GET', '/admin/report-cases/c1/messages');
    expect(page.text).toContain('Each reading of this message');
    await page.click('Read the conversation');
    // Not among the latest: what came after it, then everything up to there.
    await page.answer('GET', '/admin/report-cases/c1/messages', [message('m90')]);
    const after = await page.answer('GET', '/admin/report-cases/c1/messages', [message('m6'), message('m7')]);
    expect(after.params.get('after')).toBe('m5');
    const upTo = await page.answer('GET', '/admin/report-cases/c1/messages', [message('m4'), message('m5', true)]);
    expect(upTo.params.get('before')).toBe('m6');
    expect([...page.element.querySelectorAll('app-reported-conversation li')].map((li) => /Text of (m\d)/.exec(li.textContent ?? '')?.[1])).toEqual(['m4', 'm5', 'm6', 'm7']);
    expect(page.text).toContain('reported message');
  });

  it('keeps a private message and its conversation from someone who may not read it', async () => {
    const page = await show(
      ALL.filter((p) => p !== 'REPORTED_CONVERSATIONS_VIEW'),
      reportCase({ itemType: 'MESSAGE', itemState: null, copies: [], textWithheld: true }),
    );
    expect(page.text).toContain('You are not allowed to read it.');
    expect(page.controls('Read the conversation')).toHaveLength(0);
  });
});
