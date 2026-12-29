import { Location } from '@angular/common';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StaffPost } from '@core/models/community';
import { Toasts } from '@shared/ui/toast';
import { Opened, open } from '../../testing/page';
import { PostPage } from './post-page';
import { PostsPage } from './posts-page';

const surf = { id: 'g1', slug: 'surf', name: { fr: 'Vagues', en: 'Surf', ar: 'ركوب الأمواج' } };

const post = (change: Partial<StaffPost> = {}): StaffPost => ({
  id: 'p1',
  text: 'Sunset in <b>Taghazout</b>\nWhat a day',
  images: [],
  author: { userId: 'u1', clientId: 'c1', name: 'Lea Martin', email: 'lea@example.com', enabled: true },
  group: surf,
  tags: [],
  likeCount: 4,
  onSite: true,
  hiddenAt: null,
  hiddenReason: null,
  hiddenBy: null,
  hiddenAutomatically: false,
  checkedAt: null,
  publishedAt: '2026-12-29T18:00:00Z',
  ...change,
});
const byReports = { onSite: false, hiddenAt: '2026-12-30T08:00:00Z', hiddenAutomatically: true };
const byStaff = { onSite: false, hiddenAt: '2026-12-30T09:00:00Z', hiddenReason: 'This is an advertisement', hiddenBy: 's1' };

describe('the posts of the travellers, for staff', () => {
  const list = async (query = ''): Promise<Opened> => {
    const page = await open(PostsPage as Type<unknown>, { path: 'posts', at: '/posts' + query, permissions: ['COMMUNITY_VIEW'] });
    await page.answer('GET', '/admin/community/groups', [
      { ...surf, archivedAt: null },
      { ...surf, id: 'g2', name: { fr: 'Ski', en: 'Skiing', ar: 'تزلج' }, archivedAt: '2026-12-30T08:00:00Z' },
    ]);
    return page;
  };

  it('lists them with the filters of the address', async () => {
    const page = await list('?hidden=true&groupId=g1&authorUserId=u1&q=sunset');
    const asked = await page.answer('GET', '/admin/community/posts', [post()], 1);
    for (const [name, value] of [['hidden', 'true'], ['groupId', 'g1'], ['authorUserId', 'u1'], ['q', 'sunset'], ['page', '1']]) expect(asked.params.get(name)).toBe(value);
    expect(page.field('q').value).toBe('sunset');
    // The filter says who it is about, not their id.
    expect(page.element.querySelector('app-filter-chip')?.textContent).toContain('Lea Martin');
  });

  it('offers every group, archived or not, and says that nothing matches', async () => {
    const page = await list();
    await page.answer('GET', '/admin/community/posts', [post()], 1);
    expect([...page.field('group').querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual(['Any group', 'Surf', 'Skiing (archived)']);
    await page.type('group', 'g2');
    const asked = await page.answer('GET', '/admin/community/posts', [], 0);
    expect(asked.params.get('groupId')).toBe('g2');
    expect(page.text).toContain('Nothing matches these filters.');
  });

  it('tells a post its reports hid from one a colleague hid', async () => {
    const page = await list();
    const off = post({ id: 'p4', onSite: false, author: { ...post().author, enabled: false } });
    await page.answer('GET', '/admin/community/posts', [post(byReports), post({ id: 'p2', ...byStaff }), post({ id: 'p3', text: null, group: null }), off], 4);
    expect([...page.element.querySelectorAll('app-post-state')].map((e) => e.textContent)).toEqual(['Hidden, to look at', 'Hidden by staff', 'On the site', 'Account not active']);
    expect(page.text).toContain('Photos without text');
  });
});

describe('one post, for staff', () => {
  const show = async (permissions: string[], p = post()): Promise<Opened> => {
    const page = await open(PostPage as Type<unknown>, { path: 'posts/:id', at: '/posts/p1', permissions });
    await page.answer('GET', '/admin/community/posts/p1', p);
    return page;
  };
  const ALL = ['COMMUNITY_VIEW', 'COMMUNITY_MODERATE'];

  it('shows the text as it was typed, never as HTML, and no button without the permission', async () => {
    const page = await show(['COMMUNITY_VIEW']);
    expect(page.text).toContain('Sunset in <b>Taghazout</b>');
    expect(page.controls('Hide')).toHaveLength(0);
    expect(page.controls('Open the account')).toHaveLength(0);
    expect(page.controls('See it on the site')[0].getAttribute('href')).toContain('/community/posts/p1');
    expect(page.controls('Surf')[0].getAttribute('href')).toBe('/posts?groupId=g1');
  });

  it('links what it is about to our pages, a trip to its page on the site', async () => {
    const tags = [
      { type: 'LANDMARK' as const, id: 'l1', title: 'Koutoubia', shareToken: null },
      { type: 'EXPERIENCE' as const, id: 'e1', title: 'A walk', shareToken: null },
      { type: 'ITINERARY' as const, id: 'i1', title: 'Ten days', shareToken: 'tok' },
    ];
    const page = await show(['COMMUNITY_VIEW', 'LANDMARKS_VIEW'], post({ tags }));
    expect(page.controls('Koutoubia')[0].getAttribute('href')).toBe('/landmarks/l1');
    expect(page.controls('A walk')).toHaveLength(0);
    expect(page.text).toContain('A walk');
    expect(page.controls('Ten days')[0].getAttribute('href')).toMatch(/\/trips\/tok$/);
  });

  it('hides it with a reason its author reads, changes the reason, and shows it again', async () => {
    const page = await show(ALL);
    await page.click('Hide');
    expect(page.text).toContain('The author reads this as you write it');
    await page.type('reason', ' This is an advertisement ');
    await page.click('Hide', 1);
    const sent = await page.answer('POST', '/admin/community/posts/p1/hide', post(byStaff));
    expect(sent.body).toEqual({ reason: 'This is an advertisement' });
    expect(page.text).toContain('Hidden by staff since');
    expect(page.controls('See it on the site')).toHaveLength(0);
    expect(page.controls('Change the reason')).toHaveLength(1);

    await page.click('Show again');
    await page.answer('POST', '/admin/community/posts/p1/unhide', post({ checkedAt: '2026-12-30T10:00:00Z' }));
    expect(page.text).not.toContain('Hidden by staff since');
    expect(page.text).toContain('reports no longer hide it by themselves');
  });

  it('says that its reports hid it, and lets staff keep it hidden with their own reason', async () => {
    const page = await show([...ALL, 'REPORTS_VIEW'], post(byReports));
    expect(page.text).toContain('Hidden automatically on');
    expect(page.text).not.toContain('Hidden by staff');
    expect(page.controls('See the reports waiting about this author’s posts')[0].getAttribute('href')).toBe('/reports?itemType=POST&ownerUserId=u1');
    await page.click('Keep it hidden');
    await page.type('reason', 'This is an advertisement');
    await page.click('Keep it hidden', 1);
    await page.answer('POST', '/admin/community/posts/p1/hide', post(byStaff));
    expect(page.text).toContain('Hidden by staff since');
    expect(page.text).not.toContain('Hidden automatically on');
  });

  it('keeps what was typed when it is refused', async () => {
    const page = await show(ALL);
    await page.click('Hide');
    await page.type('reason', 'Too long');
    await page.click('Hide', 1);
    await page.refuse('POST', '/admin/community/posts/p1/hide', 400, 'VALIDATION_ERROR', { fields: { reason: 'reason has at most 500 characters' } });
    expect(page.text).toContain('500 characters at most.');
    expect(page.field('reason').value).toBe('Too long');
  });

  it('goes back to the list when its author deleted it meanwhile', async () => {
    const page = await show(ALL);
    const said = vi.spyOn(TestBed.inject(Toasts), 'error');
    await page.click('Hide');
    await page.type('reason', 'Spam');
    await page.click('Hide', 1);
    await page.refuse('POST', '/admin/community/posts/p1/hide', 404, 'NOT_FOUND');
    expect(said).toHaveBeenCalledWith('POST.DELETED_MEANWHILE');
    expect(TestBed.inject(Location).path()).toBe('/posts');
  });

  it('says it no longer exists', async () => {
    const page = await open(PostPage as Type<unknown>, { path: 'posts/:id', at: '/posts/gone', permissions: ALL });
    await page.refuse('GET', '/admin/community/posts/gone', 404, 'NOT_FOUND');
    expect(page.text).toContain('This post no longer exists');
  });
});
