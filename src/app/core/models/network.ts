/** The partners around a departure (`docs/admin/network.md`). Amounts in centimes. */
export const PARTNER_KINDS = ['HOST', 'AMBASSADOR', 'SHOWCASE', 'ANIMATOR', 'COOPERATIVE', 'AGENCY'] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];
export const SHARE_ROLES = ['GUIDE', 'WORKSHOP', 'ANIMATOR', 'AGENCY', 'PROPOSER', 'PLATFORM'] as const;
export type ShareRole = (typeof SHARE_ROLES)[number];

/** `licence…`: an agency's. `trainedOn`: an animator's. */
export interface PartnerRequest {
  name: string;
  city: string;
  contact: string | null;
  licenceNumber: string | null;
  licenceVerifiedOn: string | null;
  trainedOn: string | null;
}

export interface Partner extends PartnerRequest {
  id: string;
  kind: PartnerKind;
  code: string;
  /** Its page on the site, for a cooperative. */
  cooperativeId: string | null;
  hasLink: boolean;
  linkMadeAt: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
}

/** Someone asks to work with MarocSphere: erased once answered. */
export interface PartnerApplication {
  id: string;
  kind: PartnerKind;
  name: string;
  city: string;
  contact: string;
  licenceNumber: string | null;
  message: string | null;
  createdAt: string;
}

export interface PriceShare {
  role: ShareRole;
  amount: number;
  per: 'GROUP' | 'PERSON';
  /** They agreed that travellers read it. */
  shown: boolean;
  paidOn?: string | null;
}

export interface DealRequest {
  agencyId: string | null;
  animatorId: string | null;
  shares: PriceShare[];
}

interface Balance {
  people: number;
  income: number;
  paidOut: number;
  /** Below 0: the price is too low. */
  left: number;
}

export interface Deal {
  agency: Partner | null;
  animator: Partner | null;
  /** The agency agreed to sell it, at today's price and shares. */
  accepted: boolean;
  shares: PriceShare[];
  atMinimum: Balance;
  atMaximum: Balance;
  commissionsAllowed: boolean;
  seats: { seatId: string; proposerName: string | null; present: number | null; review: { rating: number; text: string | null; priceAsShown: boolean } | null }[];
  receipts: { id: string; number: string; people: number; total: number; cancelledAt: string | null; cancelReason: string | null }[];
}

export interface PartnerReport {
  id: string;
  partnerId: string;
  partnerName: string | null;
  partnerKind: PartnerKind | null;
  departureId: string;
  departureTitle: string | null;
  departureDate: string | null;
  departurePaused: boolean;
  text: string;
  createdAt: string;
  closedAt: string | null;
  answer: string | null;
}

export interface NetworkResults {
  departures: number;
  guaranteed: number;
  cancelled: number;
  people: number;
  present: number;
  sharesToPay: number;
  sharesPaid: number;
  receipts: number;
  received: number;
  reviews: number;
  averageRating: number | null;
  priceDifferences: number;
  openReports: number;
  passports: number;
  partners: { id: string; name: string; kind: PartnerKind; departures: number; people: number; present: number }[];
}
