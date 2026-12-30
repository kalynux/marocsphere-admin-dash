import { StaffRole } from '../models/account';
import { Feature } from '../services/platform.service';

/** The permissions that let someone see the team page: any `*_STAFF_VIEW`. */
export const TEAM_VIEW = [
  'SUPPORT_STAFF_VIEW',
  'DATA_STAFF_VIEW',
  'ADMIN_STAFF_VIEW',
  'SUPER_ADMIN_STAFF_VIEW',
  'DEVELOPER_STAFF_VIEW',
] as const;

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** Shown when one of them is held; none means everyone. */
  any?: readonly string[];
  /** Shown to this role only (the support inbox, outside the matrix). */
  role?: StaffRole;
  /** Hidden while the owner has turned this off, whatever the member holds. */
  feature?: Feature;
  exact?: boolean;
}

export interface NavSection {
  label: string | null;
  items: NavItem[];
}

/** The menu, by section. What a member sees is {@link visibleNav}. */
export const NAV: NavSection[] = [
  {
    label: null,
    items: [
      { path: '/', label: 'NAV.OVERVIEW', icon: 'home', exact: true },
      { path: '/inbox', label: 'NAV.INBOX', icon: 'inbox', role: 'SUPPORT' },
    ],
  },
  {
    label: 'NAV.SECTION_DEPARTURES',
    items: [
      { path: '/departures', label: 'DEPARTURES.TITLE', icon: 'calendar', any: ['COMMUNITY_VIEW'] },
      { path: '/partners', label: 'NETWORK.TITLE', icon: 'users', any: ['COOPERATIVES_VIEW'], exact: true },
      { path: '/partners/results', label: 'NETWORK.RESULTS', icon: 'chart', any: ['COOPERATIVES_VIEW'] },
      { path: '/cooperatives', label: 'NAV.COOPERATIVES', icon: 'building', any: ['COOPERATIVES_VIEW'] },
      { path: '/passports', label: 'PASSPORTS.TITLE', icon: 'key', any: ['COOPERATIVES_VIEW'] },
    ],
  },
  {
    label: 'NAV.SECTION_COMMUNITY',
    items: [
      { path: '/trips', label: 'NAV.TRIPS', icon: 'map', any: ['COMMUNITY_VIEW'] },
      { path: '/groups', label: 'NAV.GROUPS', icon: 'heart', any: ['COMMUNITY_VIEW'] },
      { path: '/posts', label: 'NAV.POSTS', icon: 'image', any: ['COMMUNITY_VIEW'] },
    ],
  },
  {
    label: 'NAV.SECTION_PEOPLE',
    items: [
      { path: '/accounts', label: 'NAV.ACCOUNTS', icon: 'user', any: ['ACCOUNTS_VIEW'] },
      { path: '/team', label: 'NAV.TEAM', icon: 'shield', any: TEAM_VIEW },
    ],
  },
  {
    label: 'NAV.SECTION_OPERATIONS',
    items: [
      { path: '/bookings', label: 'NAV.BOOKINGS', icon: 'calendar', any: ['BOOKINGS_VIEW'] },
      { path: '/orders', label: 'NAV.ORDERS', icon: 'bag', any: ['ORDERS_VIEW'] },
      { path: '/shipments', label: 'NAV.SHIPMENTS', icon: 'truck', any: ['ORDERS_VIEW'] },
      { path: '/products', label: 'NAV.PRODUCTS', icon: 'box', any: ['CATALOG_VIEW'] },
      { path: '/experiences', label: 'NAV.EXPERIENCES', icon: 'map', any: ['CATALOG_VIEW'] },
    ],
  },
  {
    label: 'NAV.SECTION_MONEY',
    items: [
      { path: '/payments', label: 'NAV.PAYMENTS', icon: 'card', any: ['PAYMENTS_VIEW'] },
      { path: '/earnings', label: 'NAV.EARNINGS', icon: 'wallet', any: ['EARNINGS_VIEW'] },
      { path: '/payouts', label: 'NAV.PAYOUTS', icon: 'send', any: ['PAYOUTS_VIEW'] },
    ],
  },
  {
    label: 'NAV.SECTION_MODERATION',
    items: [
      { path: '/reports', label: 'NAV.REPORTS', icon: 'flag', any: ['REPORTS_VIEW'] },
      { path: '/reviews', label: 'NAV.REVIEWS', icon: 'star', any: ['REVIEWS_VIEW'] },
      { path: '/platform-reviews', label: 'NAV.PLATFORM_REVIEWS', icon: 'chat', any: ['PLATFORM_REVIEWS_MODERATE'] },
    ],
  },
  {
    label: 'NAV.SECTION_CONTENT',
    items: [{ path: '/landmarks', label: 'NAV.LANDMARKS', icon: 'landmark', any: ['LANDMARKS_VIEW'] }],
  },
  {
    label: 'NAV.SECTION_INSIGHTS',
    items: [
      { path: '/pricing', label: 'NAV.PRICING', icon: 'chart', any: ['PRICING_VIEW'], feature: 'PRICE_PREDICTIONS' },
      { path: '/audit', label: 'NAV.AUDIT', icon: 'list', any: ['AUDIT_VIEW'] },
    ],
  },
];

/** The sections and items this member may open; empty sections are left out. */
export function visibleNav(held: ReadonlySet<string>, role: StaffRole | null, disabled: ReadonlySet<string> = new Set()): NavSection[] {
  return NAV.map((section) => ({
    label: section.label,
    items: section.items.filter((item) => {
      if (item.feature && disabled.has(item.feature)) return false;
      if (item.role) return item.role === role;
      return !item.any || item.any.some((p) => held.has(p));
    }),
  })).filter((section) => section.items.length > 0);
}
