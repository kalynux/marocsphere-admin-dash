import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { PassportPage } from '../passports/passport-page';
import { PartnerPage } from './partner-page';

/** Opened by the router, which gives no `id` on `/new`: the form must show, not wait for ever. */
describe('the pages that create', () => {
  for (const [path, page] of [['partners/new', PartnerPage], ['passports/new', PassportPage]] as const) {
    it(`shows the form of ${path}`, async () => {
      const opened = await open(page as Type<unknown>, { path, permissions: ['COOPERATIVES_VIEW', 'COOPERATIVES_EDIT'] });
      expect(opened.element.querySelector('form')).not.toBeNull();
    });
  }
});
