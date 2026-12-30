import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { Shell } from './shell';

describe('the frame of the pages', () => {
  // The test browser keeps nothing: this one remembers English.
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => 'en', setItem: () => undefined }));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the language in use, and only what the permissions open', async () => {
    const page = await open(Shell as Type<unknown>, { path: 'home', permissions: ['BOOKINGS_VIEW'] });
    expect(page.element.querySelector('select')!.value).toBe('en');
    expect(page.controls('Bookings')).toHaveLength(1);
    expect(page.controls('Payouts')).toHaveLength(0);
  });

  it('opens one submenu at a time', async () => {
    const page = await open(Shell as Type<unknown>, { path: 'home', permissions: ['BOOKINGS_VIEW', 'ORDERS_VIEW', 'PAYMENTS_VIEW', 'EARNINGS_VIEW'] });
    const heads = () => [...page.element.querySelectorAll<HTMLButtonElement>('nav button')];
    const state = () => heads().map((b) => b.getAttribute('aria-expanded'));
    expect(state()).toEqual(['false', 'false']);
    heads()[0].click();
    await page.settle();
    expect(state()).toEqual(['true', 'false']);
    heads()[1].click();
    await page.settle();
    expect(state()).toEqual(['false', 'true']);
  });
});
