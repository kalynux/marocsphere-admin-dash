import { entryOf, visibleNav } from './nav';

const paths = (held: string[], role: Parameters<typeof visibleNav>[1]) =>
  visibleNav(new Set(held), role).flatMap((s) => s.items.map((i) => i.path));

describe('visibleNav', () => {
  it('shows the overview to everyone', () => {
    expect(paths([], 'ADMIN_DATA')).toEqual(['/']);
  });

  it('shows the inbox to SUPPORT only, whatever they hold', () => {
    expect(paths([], 'SUPPORT')).toContain('/inbox');
    expect(paths(['ACCOUNTS_VIEW', 'BOOKINGS_VIEW'], 'SUPER_ADMIN')).not.toContain('/inbox');
  });

  it('follows the permissions', () => {
    const p = paths(['ACCOUNTS_VIEW', 'SUPPORT_STAFF_VIEW', 'ORDERS_VIEW'], 'SUPPORT');
    expect(p).toEqual(['/', '/inbox', '/accounts/clients', '/accounts/artisans', '/accounts/guides', '/accounts/dmcs', '/team', '/orders', '/shipments']);
  });

  it('opens the posts and the groups with one permission, the reports with another', () => {
    expect(paths(['COMMUNITY_VIEW'], 'ADMIN_DATA')).toEqual(['/', '/departures', '/trips', '/groups', '/posts']);
    expect(paths(['REPORTS_VIEW', 'COMMUNITY_MODERATE', 'COMMUNITY_GROUPS_EDIT'], 'ADMIN')).toEqual(['/', '/reports']);
  });

  it('hides what the owner turned off, whatever the permissions', () => {
    const items = visibleNav(new Set(['PRICING_VIEW', 'AUDIT_VIEW']), 'ADMIN', new Set(['ASSISTANT', 'PRICE_PREDICTIONS'])).flatMap((s) => s.items);
    expect(items.map((i) => i.path)).toEqual(['/', '/audit']);
  });

  it('knows the entry of an address', () => {
    const nav = visibleNav(new Set(['COOPERATIVES_VIEW']), 'ADMIN');
    expect(['/', '/partners/p1', '/partners/results', '/partners?kind=AGENCY', '/profile'].map((url) => entryOf(nav, url))).toEqual(['/', '/partners', '/partners/results', '/partners', null]);
  });

  it('drops sections left empty', () => {
    const sections = visibleNav(new Set(['PRICING_VIEW']), 'ADMIN_DATA');
    expect(sections.map((s) => s.label)).toEqual([null, 'NAV.SECTION_INSIGHTS']);
  });
});
