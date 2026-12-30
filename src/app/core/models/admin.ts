import { PhotoSizes } from './listing';
import { Address, ManagedAccount, Role, StaffRole } from './account';

// ── Marketplace accounts ────────────────────────────────────────────────────

/** The four kinds of marketplace account an admin manages (`/api/admin/<kind>`). */
export const ACCOUNT_KINDS = ['clients', 'artisans', 'guides', 'dmcs'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export interface ClientProfile {
  id: string;
  account: ManagedAccount;
  addresses: Address[];
  createdAt: string;
}

export interface CooperativeRef {
  id: string;
  name: string;
  city: string | null;
}

/** Where travellers may come; `shownAt` is null while only the partner and staff see it. */
export interface VisitPoint {
  latitude: number;
  longitude: number;
  directions: string | null;
  hours: string | null;
  shownAt: string | null;
}

/** What an artisan does: one code of the API's list, shown translated (`CRAFT.`). */
export const CRAFTS = [
  'CARPETS',
  'WEAVING',
  'EMBROIDERY',
  'POTTERY',
  'ZELLIGE',
  'LEATHERWORK',
  'JEWELRY',
  'WOODWORK',
  'METALWORK',
  'BASKETRY',
  'MUSICAL_INSTRUMENTS',
  'COSMETICS',
  'FOOD',
  'OTHER',
] as const;

export interface ArtisanProfile {
  id: string;
  account: ManagedAccount;
  craftCategory: string;
  bio: string | null;
  city: string | null;
  cooperative: CooperativeRef | null;
  independent: boolean;
  exportEligible: boolean;
  pickupAddress: Address | null;
  dmcId: string | null;
  ratingAverage: number;
  ratingCount: number;
  visitPoint: VisitPoint | null;
  createdAt: string;
}

export interface ArtisanProfileRequest {
  craftCategory: string;
  bio: string | null;
  city: string | null;
  cooperativeId: string | null;
  cooperativeName: string | null;
  exportEligible: boolean;
  pickupAddress: Address | null;
}

export const CERTIFICATIONS = ['PENDING', 'CERTIFIED', 'REJECTED'] as const;
export type Certification = (typeof CERTIFICATIONS)[number];

interface PrivateTour {
  enabled: boolean;
  /** For the whole group; `null` until it is set, like the hours. */
  pricePerHour: number | null;
  minHours: number | null;
  maxHours: number | null;
  minNoticeHours: number | null;
}

export interface GuideProfile {
  id: string;
  account: ManagedAccount;
  bio: string | null;
  city: string | null;
  languages: string[];
  specialties: string[];
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  certificationStatus: Certification;
  certificationScore: number | null;
  available: boolean;
  listed: boolean;
  dmcId: string | null;
  privateTour: PrivateTour;
  ratingAverage: number;
  ratingCount: number;
  visitPoint: VisitPoint | null;
  createdAt: string;
}

export interface GuideProfileRequest {
  bio: string | null;
  city: string | null;
  languages: string[];
  specialties: string[];
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  available: boolean;
}

export interface DmcProfile {
  id: string;
  account: ManagedAccount;
  companyName: string;
  coverageArea: string | null;
  createdAt: string;
}

export type AnyProfile = ClientProfile | ArtisanProfile | GuideProfile | DmcProfile;

// ── Staff ───────────────────────────────────────────────────────────────────

export interface StaffMember {
  /** The account id (`users`): staff have no profile, except SUPPORT. */
  id: string;
  role: StaffRole;
  level: number | null;
  account: ManagedAccount;
}

export interface SupportAgent {
  /** The support profile id, not the account id. */
  id: string;
  account: ManagedAccount;
  specialty: string | null;
  coverageArea: string | null;
  createdAt: string;
}

export const PERMISSION_GROUPS = ['ACCOUNTS', 'STAFF', 'GOVERNANCE', 'OPERATIONS', 'CONTENT', 'ANALYTICS'] as const;

export interface PermissionRow {
  code: string;
  group: (typeof PERMISSION_GROUPS)[number];
  write: boolean;
  byDefault: boolean;
  granted: boolean;
  revoked: boolean;
  effective: boolean;
  grantable: boolean;
}

export interface PermissionMatrix {
  member: StaffMember;
  editable: boolean;
  permissions: PermissionRow[];
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: { id: string; role: Role; firstName: string | null; lastName: string | null; email: string } | null;
  method: string;
  route: string;
  targetId: string | null;
  pathVariables: Record<string, string> | null;
  permissions: string[];
  status: number;
  requestId: string | null;
  details: Record<string, unknown> | null;
}

// ── Statistics and prices ───────────────────────────────────────────────────

export interface RoleCount {
  role: Role;
  total: number;
  enabled: number;
  suspended: number;
  newLast30Days: number;
}

export interface Bar {
  key: string;
  count: number;
}

export interface Stats {
  generatedAt: string;
  accounts: RoleCount[];
  marketplace: {
    artisansListed: number;
    guidesCertified: number;
    guidesListed: number;
    productsPublished: number;
    experiencesPublished: number;
    landmarks: number;
    cooperatives: number;
  };
  bookings: { total: number; byStatus: Record<string, number> };
  breakdowns: {
    guideLanguages: Bar[];
    artisanCrafts: Bar[];
    clientNationalities: Bar[];
    productCategories: Bar[];
    experienceCategories: Bar[];
  };
}

/** Centimes, but the two counts. `net` is the commission less the fees: it can be negative. */
export interface MoneyFigures {
  payments: number;
  charged: number;
  shipping: number;
  refunded: number;
  commission: number;
  fees: number;
  /** Payments whose fee is not known: they are not in `fees`. */
  paymentsWithoutFee: number;
  net: number;
  paidOut: number;
}

export interface BestSeller {
  /** The artisan's or guide's profile id. */
  id: string;
  /** `null` once the account is closed. */
  name: string | null;
  count: number;
  sales: number;
  commission: number;
}

export interface MoneyStats {
  generatedAt: string;
  from: string;
  to: string;
  totals: MoneyFigures;
  months: { month: string; figures: MoneyFigures }[];
  /** The state of now, whatever the period. */
  owed: { held: number; available: number; inPayout: number };
  orders: { total: number; byStatus: Record<string, number> };
  bookings: { total: number; byStatus: Record<string, number> };
  topArtisans: BestSeller[];
  topGuides: BestSeller[];
}

export interface PricingCategory {
  name: string;
  items: string[];
}

export interface PriceMonth {
  month: string;
  price: number | null;
  confidence: number | null;
  region: string | null;
}

export interface PriceEvolution {
  city: string;
  category: string;
  item: string;
  tier: string;
  referencePrice: number;
  currency: string;
  months: PriceMonth[];
}

// ── Bookings ────────────────────────────────────────────────────────────────

export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'NO_SHOW',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
/** A booking an admin may cancel (it still holds its time). */
export const ACTIVE_BOOKING: BookingStatus[] = ['PENDING_PAYMENT', 'AWAITING_CONFIRMATION', 'CONFIRMED'];
/** A booking that may get a refund once closed, if it was charged. */
export const REFUNDABLE_BOOKING: BookingStatus[] = ['COMPLETED', 'NO_SHOW', 'CANCELLED'];

export const OFFERING_TYPES = ['WORKSHOP', 'EXPERIENCE', 'GUIDE'] as const;

export interface PersonRef {
  profileId: string;
  userId: string;
  name: string | null;
  email: string;
}

export interface StatusChange {
  from: string | null;
  to: string;
  at: string;
  byUserId: string | null;
  byRole: string;
  reason: string | null;
}

export interface BookingPayment {
  id: string;
  provider: string;
  providerIntentId: string | null;
  status: string;
  amount: number;
  amountCaptured: number;
  amountRefunded: number;
  captureBefore: string | null;
}

export interface AdminBooking {
  id: string;
  reference: string;
  offeringType: (typeof OFFERING_TYPES)[number];
  offeringId: string;
  status: BookingStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  participants: number;
  hours: number | null;
  snapshot: {
    title: string;
    unitPrice: number;
    unit: 'PERSON' | 'HOUR';
    durationMinutes: number | null;
    meetingPoint: string | null;
    meetingAddress: Address | null;
    city: string | null;
  };
  amount: number;
  currency: string;
  commissionPercent: number | null;
  client: PersonRef;
  providerType: 'ARTISAN' | 'GUIDE';
  provider: PersonRef;
  message: string | null;
  paymentDueBy: string | null;
  confirmBy: string | null;
  captureBefore: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  cancelledBy: string | null;
  refundAmount: number | null;
  payment: BookingPayment | null;
  statusHistory: StatusChange[] | null;
  createdAt: string;
  updatedAt: string;
}

// ── Orders and parcels ──────────────────────────────────────────────────────

export const ORDER_STATUSES = ['AWAITING_PAYMENT', 'TO_SHIP', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const REFUNDABLE_ORDER: OrderStatus[] = ['SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'];
export const SHIPMENT_STATUSES = ['LABEL_CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION', 'RETURNED'] as const;

export interface TrackingEvent {
  status: string;
  at: string;
  description: string | null;
  location: string | null;
}

export interface Refund {
  id: string;
  amount: number;
  reason: string | null;
  at: string;
}

/** A refund of an order: `atProvider` when it was made in Stripe's own dashboard. */
export interface OrderRefund {
  amount: number;
  reason: string | null;
  at: string;
  byUserId: string | null;
  atProvider: boolean;
}

export interface AdminOrder {
  id: string;
  reference: string;
  checkoutId: string;
  artisan: { id: string; firstName: string | null; lastName: string | null; city: string | null; cooperativeName: string | null };
  client: { id: string; userId: string; firstName: string | null; lastName: string | null } | null;
  items: { productId: string; name: string; imageUrl: string | null; unitPrice: number; quantity: number; lineTotal: number }[];
  itemsSubtotal: number;
  shippingFee: number;
  total: number;
  currency: string;
  commissionPercent: number | null;
  shippingAddress: Address | null;
  shipping: { carrier: string; service: string; estimatedDays: number | null; international: boolean } | null;
  status: OrderStatus;
  paymentStatus: string;
  paymentDueBy: string | null;
  paidAt: string | null;
  shipBy: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  tracking: {
    carrier: string;
    service: string;
    trackingNumber: string;
    status: string;
    events: TrackingEvent[];
    pickupDate: string | null;
  } | null;
  refundedAmount: number;
  cancellationReason: string | null;
  cancelledBy: string | null;
  statusHistory: StatusChange[] | null;
  refunds: OrderRefund[] | null;
  paymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Shipment {
  id: string;
  orderId: string;
  orderReference: string;
  carrier: string;
  service: string;
  trackingNumber: string;
  status: string;
  events: TrackingEvent[];
  international: boolean;
  parcel: { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number } | null;
  from: { countryCode: string; city: string | null; postalCode: string | null } | null;
  to: { countryCode: string; city: string | null; postalCode: string | null } | null;
  pickupReference: string | null;
  pickupDate: string | null;
  lastPolledAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

// ── Money ───────────────────────────────────────────────────────────────────

export const PAYMENT_STATUSES = ['REQUIRES_PAYMENT', 'AUTHORIZED', 'CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED', 'FAILED'] as const;

export interface AdminPayment {
  id: string;
  purpose: 'BOOKING' | 'ORDER';
  purposeId: string;
  clientId: string | null;
  provider: string;
  providerIntentId: string | null;
  amount: number;
  currency: string;
  captureMethod: 'MANUAL' | 'AUTOMATIC';
  status: string;
  captureBefore: string | null;
  amountCaptured: number;
  /** When the client was charged; `null` while nothing was. */
  capturedAt: string | null;
  amountRefunded: number;
  refundable: number;
  refunds: Refund[];
  failureReason: string | null;
  fee: { amount: number; currency: string; exchangeRate: number | null } | null;
  createdAt: string;
  updatedAt: string;
}

export const EARNING_STATUSES = ['HELD', 'RELEASED', 'PAID', 'REVERSED'] as const;
export const BENEFICIARY_TYPES = ['ARTISAN', 'GUIDE'] as const;
export type BeneficiaryType = (typeof BENEFICIARY_TYPES)[number];

export interface Earning {
  id: string;
  beneficiaryType: BeneficiaryType;
  beneficiaryId: string;
  sourceType: 'BOOKING' | 'ORDER' | 'ADJUSTMENT';
  reservationId: string | null;
  orderId: string | null;
  reference: string | null;
  adjusts: string | null;
  currency: string;
  gross: number;
  commissionPercent: number;
  commission: number;
  net: number;
  refunded: number;
  status: string;
  holdUntil: string | null;
  payoutId: string | null;
  releasedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface Due {
  beneficiaryType: BeneficiaryType;
  beneficiaryId: string;
  beneficiaryName: string | null;
  currency: string;
  amount: number;
  earnings: number;
  hasAccount: boolean;
}

export const PAYOUT_STATUSES = ['PENDING', 'PAID', 'FAILED'] as const;

export interface Payout {
  id: string;
  reference: string;
  beneficiaryType: BeneficiaryType;
  beneficiaryId: string;
  beneficiaryName: string | null;
  amount: number;
  currency: string;
  earningIds: string[];
  account: { holderName: string; bankName: string; rib: string | null; ribLast4: string; masked: boolean; updatedAt: string | null } | null;
  status: (typeof PAYOUT_STATUSES)[number];
  bankReference: string | null;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
  failedAt: string | null;
}

export interface PayoutRun {
  created: Payout[];
  skipped: { beneficiaryType: BeneficiaryType; beneficiaryId: string; beneficiaryName: string | null; amount: number; reason: string }[];
}

// ── Reviews ─────────────────────────────────────────────────────────────────

export interface AdminReview {
  id: string;
  target: { type: 'ARTISAN' | 'GUIDE'; id: string; name: string | null };
  author: { clientId: string; userId: string; name: string | null; email: string } | null;
  rating: number;
  comment: string | null;
  hiddenAt: string | null;
  hiddenReason: string | null;
  hiddenBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const PLATFORM_REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

export interface AdminPlatformReview {
  id: string;
  userId: string;
  authorName: string | null;
  email: string;
  role: Role;
  rating: number;
  comment: string;
  status: (typeof PLATFORM_REVIEW_STATUSES)[number];
  moderatedAt: string | null;
  moderatedBy: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Content ─────────────────────────────────────────────────────────────────

export const LANDMARK_CATEGORIES = [
  'MOSQUE',
  'MADRASA',
  'PALACE',
  'KASBAH',
  'MEDINA',
  'SOUK',
  'SQUARE',
  'GARDEN',
  'MUSEUM',
  'MONUMENT',
  'FORTIFICATION',
  'ARCHAEOLOGICAL_SITE',
  'RELIGIOUS_SITE',
  'NATURAL_SITE',
  'BEACH',
  'OTHER',
] as const;

export interface LandmarkRequest {
  name: string;
  category: string;
  zone: string;
  latitude: number;
  longitude: number;
  entryFee: number;
  unesco: boolean;
  description: string | null;
  historicalPeriod: string | null;
  architecturalNotes: string | null;
  intangibleHeritage: string | null;
}

export interface Landmark extends LandmarkRequest {
  id: string;
  currency: string;
  priceCategory: 'FREE' | 'LOW' | 'MEDIUM' | 'HIGH';
  createdAt: string;
  updatedAt: string;
}

export interface ImportResult {
  rows: number;
  created: number;
  updated: number;
  unchanged: number;
}

export const LICENCE_KINDS = ['REGISTRATION', 'LICENCE', 'LABEL'] as const;
export type LicenceKind = (typeof LICENCE_KINDS)[number];

export interface CooperativeLicence {
  id: string;
  kind: LicenceKind;
  name: string;
  number: string | null;
  issuer: string | null;
  /** A day, without a time. */
  expiresOn: string | null;
  /** `VERIFIED` once staff read the paper itself. */
  state: 'DECLARED' | 'VERIFIED' | 'EXPIRED';
  verifiedAt: string | null;
  verifiedByUserId: string | null;
}

interface CooperativeStory {
  fr: string;
  en: string;
  ar: string;
}

/** Replaces the whole page: what is left out is cleared. */
export interface CooperativePageRequest {
  story: CooperativeStory | null;
  crafts: string[];
  foundedYear: number | null;
  memberCount: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  location: { latitude: number | null; longitude: number | null } | null;
}

/** One cooperative with its page; `missing` is what it needs before it can be published. */
export interface CooperativeSheet extends Cooperative {
  page: {
    story: CooperativeStory | null;
    crafts: string[] | null;
    foundedYear: number | null;
    memberCount: number | null;
    contact: { phone: string | null; email: string | null; website: string | null } | null;
    location: { latitude: number; longitude: number } | null;
  } | null;
  cover: PhotoSizes | null;
  licences: CooperativeLicence[];
  publishedAt: string | null;
  missing: string[];
}

export interface Cooperative {
  /** Since when its page is on the site; absent from an older API. */
  publishedAt?: string | null;
  id: string;
  name: string;
  city: string | null;
  createdByUserId: string | null;
  artisanCount: number;
  createdAt: string;
}

// ── Support inbox ───────────────────────────────────────────────────────────

export const INBOX_VIEWS = ['QUEUE', 'MINE', 'CLOSED'] as const;
export type InboxView = (typeof INBOX_VIEWS)[number];

export interface SupportConversation {
  id: string;
  requester: { role: Role; userId: string; name: string | null; email: string };
  agent: { id: string; userId: string; name: string | null } | null;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastMessageFromSupport: boolean;
  unread: number;
  open: boolean;
  closedAt: string | null;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderRole: string;
  senderName: string | null;
  mine: boolean;
  body: string;
  createdAt: string;
}
