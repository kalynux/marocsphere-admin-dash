/** What waits for the member who asks (`docs/admin/statistics.md`), the most urgent first. */
export type TodoKind =
  | 'REPORT' | 'PARTNER_REPORT' | 'ORDER_LATE' | 'DELIVERY_FAILED' | 'DEPARTURE_TO_READ' | 'DEPARTURE_SHORT' | 'DEPARTURE_WITHOUT_AGENCY'
  | 'GUIDE_TO_CERTIFY' | 'APPLICATION' | 'LICENCE_TO_CHECK' | 'ANIMATOR_TO_TRAIN' | 'PARTNER_WITHOUT_LINK' | 'PAYOUT';

export interface NextDeparture {
  id: string;
  title: string;
  city: string;
  startDate: string;
  startTime: string;
  status: 'OPEN' | 'CONFIRMED';
  decideBy: string;
  peopleCount: number;
  minPeople: number;
  maxPeople: number;
  /** Its agency agreed to sell it at today's price. */
  sold: boolean;
  paused: boolean;
  /** False: its guide or cooperative has no public page, so no traveller finds it. */
  hostOnSite: boolean;
}

export interface Todo {
  generatedAt: string;
  items: { kind: TodoKind; count: number }[];
  /** Null: this member may not read the departures. */
  nextDepartures: NextDeparture[] | null;
}

/** Where each one is dealt with, and its icon. */
export const TODO_PLACES: Record<TodoKind, { path: string; query?: Record<string, string>; icon: string; urgent?: boolean }> = {
  REPORT: { path: '/reports', icon: 'flag', urgent: true },
  PARTNER_REPORT: { path: '/partners', icon: 'flag', urgent: true },
  ORDER_LATE: { path: '/orders', query: { status: 'TO_SHIP' }, icon: 'truck', urgent: true },
  DELIVERY_FAILED: { path: '/orders', query: { status: 'DELIVERY_FAILED' }, icon: 'truck', urgent: true },
  DEPARTURE_TO_READ: { path: '/departures', query: { status: 'PROPOSED' }, icon: 'calendar' },
  DEPARTURE_SHORT: { path: '/departures', query: { status: 'OPEN' }, icon: 'clock', urgent: true },
  DEPARTURE_WITHOUT_AGENCY: { path: '/departures', icon: 'card' },
  GUIDE_TO_CERTIFY: { path: '/accounts/guides', icon: 'shield' },
  APPLICATION: { path: '/partners', icon: 'inbox' },
  LICENCE_TO_CHECK: { path: '/partners', query: { kind: 'AGENCY' }, icon: 'shield' },
  ANIMATOR_TO_TRAIN: { path: '/partners', query: { kind: 'ANIMATOR' }, icon: 'users' },
  PARTNER_WITHOUT_LINK: { path: '/partners', icon: 'key' },
  PAYOUT: { path: '/payouts', query: { status: 'PENDING' }, icon: 'send' },
};
