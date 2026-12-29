import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { LandmarkPage } from './landmark-page';

describe('a new landmark', () => {
  const form = async () => {
    const page = await open(LandmarkPage as Type<unknown>, { path: 'landmarks/new', permissions: ['LANDMARKS_VIEW', 'LANDMARKS_EDIT'] });
    await page.answer('GET', '/public/landmarks/zones', [{ zone: 'Fès', count: 3 }]);
    for (const [id, value] of Object.entries({ name: 'Bou Inania', zone: 'Fès', lat: '34,06', lng: '-4.98' })) await page.type(id, value);
    return page;
  };

  it('suggests the zones already used', async () => {
    const page = await form();
    expect(page.element.querySelector('datalist option')?.getAttribute('value')).toBe('Fès');
  });

  it('never saves an amount it cannot read as free', async () => {
    const page = await form();
    await page.type('fee', '70 dh');
    await page.click('Save');
    page.notAsked('POST', '/admin/landmarks');
    expect(page.text).toContain('Type an amount between 0 and 100,000 MAD');
    await page.type('fee', '70,50');
    await page.click('Save');
    const sent = await page.refuse('POST', '/admin/landmarks', 409, 'LANDMARK_EXISTS');
    expect(sent.body).toMatchObject({ entryFee: 7050, latitude: 34.06 });
    expect(page.text).toContain('A landmark already has this name in this zone.');
  });
});
