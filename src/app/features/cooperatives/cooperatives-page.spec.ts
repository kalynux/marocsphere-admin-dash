import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { CooperativesPage } from './cooperatives-page';

const coop = (id: string, name: string, artisanCount = 2) => ({ id, name, city: null, createdByUserId: null, artisanCount, createdAt: '2026-12-01T10:00:00Z' });

describe('the cooperatives', () => {
  it('asks before merging into the one that has the name, and says which disappears', async () => {
    const page = await open(CooperativesPage as Type<unknown>, { path: 'cooperatives', permissions: ['COOPERATIVES_VIEW', 'COOPERATIVES_EDIT'] });
    await page.answer('GET', '/admin/cooperatives', [coop('c1', 'Atlas Weavers')], 1);
    page.element.querySelector<HTMLElement>('[aria-label="Edit"]')!.click();
    await page.settle();
    await page.type('cname', 'Atlas');
    await page.click('Save');
    await page.refuse('PUT', '/admin/cooperatives/c1', 409, 'COOPERATIVE_NAME_TAKEN', { existingId: 'c2' });
    await page.click('Merge into it');
    page.notAsked('POST', '/admin/cooperatives/c1/merge');
    expect(page.text).toContain('“Atlas Weavers” disappears for good');
  });

  it('offers nothing to change to someone who may only look', async () => {
    const page = await open(CooperativesPage as Type<unknown>, { path: 'cooperatives', permissions: ['COOPERATIVES_VIEW'] });
    await page.answer('GET', '/admin/cooperatives', [coop('c1', 'Atlas Weavers')], 1);
    expect(page.element.querySelectorAll('td button')).toHaveLength(0);
  });
});
