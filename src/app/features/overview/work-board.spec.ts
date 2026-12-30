import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { OverviewPage } from './overview-page';

const departure = { id: 'd1', title: 'Les potiers', city: 'Safi', startDate: '2027-01-24', startTime: '09:00', status: 'OPEN', decideBy: '2027-01-17', peopleCount: 1, minPeople: 3, maxPeople: 10, sold: false, paused: false, hostOnSite: false };

describe('what waits for the team', () => {
  const show = async (todo: object, permissions = ['COMMUNITY_VIEW']) => {
    const page = await open(OverviewPage as Type<unknown>, { path: '', at: '/', permissions });
    await page.answer('GET', '/admin/stats/todo', { generatedAt: '2026-12-30T10:00:00Z', nextDepartures: null, items: [], ...todo });
    return page;
  };

  it('opens the place where each thing is dealt with', async () => {
    const page = await show({ items: [{ kind: 'LICENCE_TO_CHECK', count: 2 }, { kind: 'SOMETHING_NEW', count: 9 }], nextDepartures: [departure] });
    expect(page.element.querySelector('a[href="/partners?kind=AGENCY"]')?.textContent).toContain('Licences to check');
    for (const text of ['Les potiers', 'No agency', 'Travellers do not see it', '1 of 10 joined', '2 more needed by']) expect(page.text).toContain(text);
    expect(page.text).not.toContain('SOMETHING_NEW');
  });

  it('says when nothing waits, and asks for no result without the right', async () => {
    const page = await show({});
    expect(page.text).toContain('Nothing waits');
    page.notAsked('GET', '/admin/network/results');
  });
});
