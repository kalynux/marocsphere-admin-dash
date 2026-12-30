import { AccountStatus, Role } from './account';

export const REPORT_ITEM_TYPES = ['PRODUCT', 'EXPERIENCE', 'ARTISAN', 'GUIDE', 'REVIEW', 'MESSAGE', 'POST', 'TRIP', 'TRIP_MESSAGE'] as const;
export type ReportItemType = (typeof REPORT_ITEM_TYPES)[number];

export const REPORT_REASONS = ['SCAM', 'FALSE_INFORMATION', 'COUNTERFEIT', 'OFFENSIVE', 'SEXUAL_OR_VIOLENT', 'PAYMENT_OUTSIDE', 'SPAM', 'OTHER'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export interface ReportDecision {
  action: 'DISMISSED' | 'HIDDEN' | 'SUSPENDED';
  reason: string | null;
  byUserId: string;
  at: string;
}

export interface ReportCaseRow {
  id: string;
  itemType: ReportItemType;
  itemId: string;
  /** Products and experiences only. */
  title: string | null;
  owner: { userId: string; role: Role | null; name: string | null; status: AccountStatus | null };
  reportCount: number;
  reasons: ReportReason[];
  firstReportedAt: string;
  lastReportedAt: string;
  open: boolean;
  decision: ReportDecision | null;
}

/** Every report on one item, decided once for everybody who reported it. */
export interface ReportCase {
  id: string;
  itemType: ReportItemType;
  itemId: string;
  /** `null` for a message. A post still waiting may be `HIDDEN` already, by its reports. */
  itemState: 'ON_SITE' | 'OFF_SITE' | 'HIDDEN' | 'DELETED' | null;
  owner: { userId: string; role: Role | null; profileId: string | null; name: string | null; email: string | null; status: AccountStatus | null };
  /** The item's words as they were reported, one entry for each version. */
  copies: { title: string | null; text: string | null; rating: number | null }[];
  /** A private message this member may not read. */
  textWithheld: boolean;
  reportCount: number;
  reports: { reporter: { userId: string; role: Role; name: string | null; email: string | null }; reason: ReportReason; note: string | null; createdAt: string }[];
  firstReportedAt: string;
  lastReportedAt: string;
  open: boolean;
  decision: ReportDecision | null;
  erasedAt: string | null;
}

export interface ReportedMessage {
  id: string;
  senderRole: Role;
  senderUserId: string;
  senderName: string | null;
  body: string;
  /** The message the case is about. */
  reported: boolean;
  createdAt: string;
}
