import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { CooperativePage } from './cooperative-page';

const PATH = '/admin/cooperatives/c1';
const licence = (over = {}) => ({ id: 'l1', kind: 'LABEL', name: 'Fair label', number: null, issuer: null, expiresOn: null, state: 'DECLARED', verifiedAt: null, verifiedByUserId: null, ...over });
const sheet = (over = {}) => ({ id: 'c1', name: 'Atlas Weavers', city: 'Azilal', createdByUserId: null, artisanCount: 2, createdAt: '2026-12-01T10:00:00Z', page: null, cover: null, licences: [], publishedAt: null, missing: ['story'], ...over });
const show = async (coop: object, permissions = ['COOPERATIVES_VIEW', 'COOPERATIVES_EDIT']) => {
  const page = await open(CooperativePage as Type<unknown>, { path: 'cooperatives/:id', at: '/cooperatives/c1', permissions });
  await page.answer('GET', PATH, coop);
  return page;
};

describe('the page of a cooperative', () => {
  it('cannot be published while something is missing, and says what', async () => {
    const page = await show(sheet());
    expect((page.controls('Publish on the site')[0] as HTMLButtonElement).disabled).toBe(true);
    expect(page.text).toContain('Its story, in the three languages');
  });

  it('sends what was typed, and keeps a number it cannot read on the screen', async () => {
    const page = await show(sheet());
    await page.type('story-fr', ' Histoire ');
    await page.type('year', 'abc');
    await page.click('Save');
    page.notAsked('PUT', PATH + '/page');
    expect(page.field('year').value).toBe('abc');
    await page.type('year', '1998');
    page.field('craft-WEAVING').click();
    await page.click('Save');
    const sent = await page.refuse('PUT', PATH + '/page', 400, 'VALIDATION_ERROR', { fields: { 'story.en': 'The story in English is required' } });
    expect(sent.body).toEqual({ story: { fr: 'Histoire', en: '', ar: '' }, crafts: ['WEAVING'], foundedYear: 1998, memberCount: null, phone: null, email: null, website: null, location: null });
    expect(page.text).toContain('Fill this in.');
  });

  it('verifies a paper only after asking whether it was read', async () => {
    const page = await show(sheet({ licences: [licence()] }));
    await page.click('Mark as verified');
    page.notAsked('PUT', PATH + '/licences/l1/verification');
    expect(page.text).toContain('Have you read');
    await page.click('Mark as verified', 1);
    await page.answer('PUT', PATH + '/licences/l1/verification', sheet({ licences: [licence({ state: 'VERIFIED', verifiedAt: '2026-12-30T10:00:00Z' })] }));
    expect(page.controls('Take back')).toHaveLength(1);
  });

  it('keeps what is being typed when a licence is added', async () => {
    const page = await show(sheet());
    await page.type('story-fr', 'En cours');
    await page.type('lname', 'Fair label');
    await page.click('Add');
    await page.answer('POST', PATH + '/licences', sheet({ licences: [licence()] }));
    expect(page.field<HTMLTextAreaElement>('story-fr').value).toBe('En cours');
    expect(page.field('lname').value).toBe('');
  });

  it('offers nothing to change to someone who may only look', async () => {
    const page = await show(sheet({ licences: [licence()], missing: [] }), ['COOPERATIVES_VIEW']);
    expect(page.element.querySelectorAll('button')).toHaveLength(0);
  });
});
