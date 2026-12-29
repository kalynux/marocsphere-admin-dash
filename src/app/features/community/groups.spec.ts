import { Location } from '@angular/common';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InterestGroup } from '@core/models/community';
import { Opened, open } from '../../testing/page';
import { GroupPage } from './group-page';
import { GroupsPage } from './groups-page';

const size = { url: 'https://img.test/surf.webp', width: 480, height: 270 };
const cover = { card: size, page: size, full: size };

const group = (change: Partial<InterestGroup> = {}): InterestGroup => ({
  id: 'g1',
  slug: 'surf',
  name: { fr: 'Vagues', en: 'Surf', ar: 'ركوب الأمواج' },
  description: { fr: 'Les vagues de Taghazout.', en: 'The waves of Taghazout.', ar: 'أمواج تاغازوت.' },
  cover: null,
  position: 10,
  memberCount: 12,
  postCount: 5,
  archivedAt: null,
  createdAt: '2026-12-29T10:00:00Z',
  updatedAt: '2026-12-29T10:00:00Z',
  ...change,
});
const archived = { archivedAt: '2026-12-30T08:00:00Z' };
const EDIT = ['COMMUNITY_VIEW', 'COMMUNITY_GROUPS_EDIT'];

describe('the interest groups', () => {
  it('lists them in the order of the API with their counts, the archived ones marked', async () => {
    const page = await open(GroupsPage as Type<unknown>, { path: 'groups', permissions: ['COMMUNITY_VIEW'] });
    await page.answer('GET', '/admin/community/groups', [group(), group({ id: 'g2', slug: 'ski', name: { fr: 'Ski', en: 'Skiing', ar: 'تزلج' }, ...archived })]);
    const rows = [...page.element.querySelectorAll('tbody tr')].map((r) => r.textContent?.replace(/\s+/g, ' ').trim());
    expect(rows).toEqual(['Surfsurf10125On the site', 'Skiingski10125Archived']);
    expect(page.controls('New group')).toHaveLength(0);
  });

  it('offers a new one to who may edit them, and says there is none', async () => {
    const page = await open(GroupsPage as Type<unknown>, { path: 'groups', permissions: EDIT });
    await page.answer('GET', '/admin/community/groups', []);
    expect(page.controls('New group')[0].getAttribute('href')).toBe('/groups/new');
    expect(page.text).toContain('No group yet.');
  });
});

describe('a new interest group', () => {
  const create = async (): Promise<Opened> => {
    const page = await open(GroupPage as Type<unknown>, { path: 'groups/new', permissions: EDIT });
    for (const [id, value] of [
      ['name-fr', 'Vagues '], ['name-en', 'Surf'], ['name-ar', 'ركوب الأمواج'],
      ['description-fr', 'Les vagues.'], ['description-en', 'The waves.'], ['description-ar', 'أمواج.'],
      ['slug', 'surf'], ['position', '90'],
    ]) await page.type(id, value);
    return page;
  };

  it('is written in three languages, Arabic from right to left, with an address given once', async () => {
    const page = await create();
    expect(['fr', 'en', 'ar'].map((l) => page.field('name-' + l).dir)).toEqual(['ltr', 'ltr', 'rtl']);
    expect(['fr', 'en', 'ar'].map((l) => page.field('description-' + l).getAttribute('lang'))).toEqual(['fr', 'en', 'ar']);
    expect(page.text).toContain('It is given once and cannot change later');
    await page.click('Create the group');
    const sent = await page.answer('POST', '/admin/community/groups', group());
    expect(sent.body).toEqual({
      slug: 'surf',
      name: { fr: 'Vagues', en: 'Surf', ar: 'ركوب الأمواج' },
      description: { fr: 'Les vagues.', en: 'The waves.', ar: 'أمواج.' },
      position: 90,
    });
    expect(TestBed.inject(Location).path()).toBe('/groups/g1');
  });

  it('says what is wrong under each field, in our own words', async () => {
    const page = await create();
    await page.click('Create the group');
    await page.refuse('POST', '/admin/community/groups', 400, 'VALIDATION_ERROR', {
      fields: { slug: 'slug is made of small letters, digits and single hyphens', 'name.ar': 'The name in Arabic is required', 'description.fr': 'At most 400 characters' },
    });
    const under = (id: string) => page.field(id).parentElement?.querySelector('.field-error')?.textContent;
    expect(under('slug')).toContain('Small letters without accents');
    expect(under('name-ar')).toBe('Fill this in.');
    expect(under('description-fr')).toBe('400 characters at most.');
    expect(under('name-fr')).toBeUndefined();
    expect(page.field('name-en').value).toBe('Surf');
  });

  it.each(['1.5', 'first'])('never sends a place that is not a whole number: %s', async (position) => {
    const page = await create();
    await page.type('position', position);
    await page.click('Create the group');
    page.notAsked('POST', '/admin/community/groups');
    expect(page.text).toContain('Type a whole number');
  });

  it('opens the archived group that already has the address', async () => {
    const page = await create();
    await page.click('Create the group');
    await page.refuse('POST', '/admin/community/groups', 409, 'GROUP_EXISTS');
    expect(page.text).toContain('Another group already has this address');
    await page.answer('GET', '/admin/community/groups', [group(archived)]);
    expect(page.text).toContain('The archived group “Surf” already has this address: restore it');
    expect(page.controls('Open that group')[0].getAttribute('href')).toBe('/groups/g1');
  });
});

describe('one interest group', () => {
  const show = async (permissions = EDIT, g = group()): Promise<Opened> => {
    const page = await open(GroupPage as Type<unknown>, { path: 'groups/:id', at: '/groups/g1', permissions });
    await page.answer('GET', '/admin/community/groups/g1', g);
    return page;
  };
  const choose = async (page: Opened, file: File): Promise<void> => {
    const field = page.field('cover');
    Object.defineProperty(field, 'files', { value: [file], configurable: true });
    field.dispatchEvent(new Event('change'));
    await page.settle();
  };
  const jpeg = new File(['x'], 'surf.jpg', { type: 'image/jpeg' });

  it('is read only without the permission', async () => {
    const page = await show(['COMMUNITY_VIEW']);
    expect(page.element.querySelector('fieldset')?.disabled).toBe(true);
    for (const label of ['Save', 'Archive', 'Remove']) expect(page.controls(label)).toHaveLength(0);
    expect(page.element.querySelector('#cover')).toBeNull();
  });

  it('changes its words and its place, never its address', async () => {
    const page = await show();
    expect(page.element.querySelector('#slug')).toBeNull();
    expect(page.text).toContain('/community/groups/surf');
    await page.type('name-en', 'Surfing');
    await page.click('Save');
    const sent = await page.answer('PUT', '/admin/community/groups/g1', group({ name: { ...group().name, en: 'Surfing' } }));
    expect(sent.body).toEqual({ name: { ...group().name, en: 'Surfing' }, description: group().description, position: 10 });
    expect(page.element.querySelector('h1')?.textContent).toBe('Surfing');
  });

  it('says what archiving does before it archives, and restores', async () => {
    const page = await show();
    await page.click('Archive');
    expect(page.text).toContain('Its posts stay in the general feed, without its name. Nothing is erased');
    page.notAsked('POST', '/admin/community/groups/g1/archive');
    await page.click('Archive', 1);
    await page.answer('POST', '/admin/community/groups/g1/archive', group(archived));
    expect(page.text).toContain('it is no longer on the site');
    expect(page.controls('See it on the site')).toHaveLength(0);
    await page.click('Restore');
    await page.answer('POST', '/admin/community/groups/g1/restore', group());
    expect(page.text).not.toContain('it is no longer on the site');
  });

  it('sends its cover apart, without losing what is being typed, and removes it', async () => {
    const page = await show();
    await page.type('name-en', 'Not saved yet');
    await choose(page, jpeg);
    const sent = await page.answer('PUT', '/admin/community/groups/g1/cover', group({ cover }));
    expect((sent.body as FormData).get('file')).toBeInstanceOf(File);
    expect(page.element.querySelector('app-group-cover img')?.getAttribute('src')).toBe(size.url);
    expect(page.field('name-en').value).toBe('Not saved yet');

    await page.click('Remove');
    await page.click('Remove', 1);
    await page.answer('DELETE', '/admin/community/groups/g1/cover', group());
    expect(page.element.querySelector('app-group-cover img')).toBeNull();
  });

  it.each([
    [400, 'UPLOAD_NOT_AN_IMAGE', 'not a JPEG, PNG or WebP'],
    [400, 'UPLOAD_IMAGE_UNREADABLE', 'cannot be read'],
    [400, 'UPLOAD_IMAGE_TOO_MANY_PIXELS', 'too many pixels'],
    [413, 'UPLOAD_TOO_LARGE', 'over 10 MB'],
    [503, 'UPLOAD_BUSY', 'try again in a minute'],
    [503, 'STORAGE_UNAVAILABLE', 'unavailable for a moment'],
  ])('says why a cover was refused: %i %s', async (status, code, text) => {
    const page = await show();
    await choose(page, jpeg);
    await page.refuse('PUT', '/admin/community/groups/g1/cover', status, code);
    expect(page.element.querySelector('app-group-cover .field-error')?.textContent).toContain(text);
  });

  it('does not send a file that is too large', async () => {
    const page = await show();
    const large = new File(['x'], 'large.jpg');
    Object.defineProperty(large, 'size', { value: 11 * 1024 * 1024 });
    await choose(page, large);
    page.notAsked('PUT', '/admin/community/groups/g1/cover');
    expect(page.text).toContain('over 10 MB');
  });

  it('says it does not exist', async () => {
    const page = await open(GroupPage as Type<unknown>, { path: 'groups/:id', at: '/groups/gone', permissions: EDIT });
    await page.refuse('GET', '/admin/community/groups/gone', 404, 'NOT_FOUND');
    expect(page.text).toContain('This group does not exist.');
  });
});
