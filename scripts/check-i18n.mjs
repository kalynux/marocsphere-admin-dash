// Checks the translations: the two languages have the same keys and the same {{params}}, every
// key the code names exists, and every key is used. Run in CI: `node scripts/check-i18n.mjs` (exit 1 on a problem).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const LANGS = ['fr', 'en'];
const I18N = join(ROOT, 'public/assets/i18n');
const SRC = join(ROOT, 'src/app');

/**
 * Keys built at run time (`'ORDER_STATUS.' + o.status`): the code cannot be read for them, so
 * each family lists its values here, from the API's enums.
 */
const family = (prefix, values, suffixes = ['']) => values.flatMap((v) => suffixes.map((s) => `${prefix}${v}${s}`));
const BOOKING_STATUSES = ['PENDING_PAYMENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'COMPLETED', 'NO_SHOW', 'REJECTED', 'EXPIRED', 'CANCELLED'];
const ORDER_STATUSES = ['AWAITING_PAYMENT', 'TO_SHIP', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'];
const SHIPMENT_STATUSES = ['LABEL_CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION', 'RETURNED'];
const PRODUCT_CATEGORIES = ['TEXTILES', 'HOME_DECOR', 'JEWELRY', 'POTTERY_CERAMICS', 'LEATHERWORK', 'METALWORK', 'WOODWORK', 'BEAUTY_WELLNESS', 'FOOD_SPICES', 'MUSICAL_INSTRUMENTS', 'CARPETS_RUGS', 'BASKETRY', 'OTHER'];
const EXPERIENCE_CATEGORIES = ['CULTURAL', 'ADVENTURE', 'CULINARY', 'NATURE', 'WELLNESS', 'HISTORICAL', 'OTHER'];
const CRAFTS = ['CARPETS', 'WEAVING', 'EMBROIDERY', 'POTTERY', 'ZELLIGE', 'LEATHERWORK', 'JEWELRY', 'WOODWORK', 'METALWORK', 'BASKETRY', 'MUSICAL_INSTRUMENTS', 'COSMETICS', 'FOOD', 'OTHER'];
const ROLES = ['CLIENT', 'ARTISAN', 'GUIDE', 'DMC', 'SUPPORT', 'ADMIN', 'ADMIN_DATA', 'SUPER_ADMIN', 'DEVELOPER'];
const KINDS = ['clients', 'artisans', 'guides', 'dmcs'];
const LANDMARK_CATEGORIES = ['MOSQUE', 'MADRASA', 'PALACE', 'KASBAH', 'MEDINA', 'SOUK', 'SQUARE', 'GARDEN', 'MUSEUM', 'MONUMENT', 'FORTIFICATION', 'ARCHAEOLOGICAL_SITE', 'RELIGIOUS_SITE', 'NATURAL_SITE', 'BEACH', 'OTHER'];
const PERMISSIONS = [
  'ACCOUNTS_VIEW', 'ACCOUNTS_EDIT', 'ACCOUNTS_SUSPEND', 'ACCOUNTS_CLOSE', 'GUIDES_CERTIFY',
  'SUPPORT_STAFF_VIEW', 'SUPPORT_STAFF_EDIT', 'SUPPORT_STAFF_SUSPEND', 'SUPPORT_STAFF_CLOSE',
  'DATA_STAFF_VIEW', 'DATA_STAFF_EDIT', 'DATA_STAFF_SUSPEND', 'DATA_STAFF_CLOSE',
  'ADMIN_STAFF_VIEW', 'ADMIN_STAFF_EDIT', 'ADMIN_STAFF_SUSPEND', 'ADMIN_STAFF_CLOSE',
  'SUPER_ADMIN_STAFF_VIEW', 'SUPER_ADMIN_STAFF_CREATE', 'SUPER_ADMIN_STAFF_MANAGE', 'DEVELOPER_STAFF_VIEW',
  'PERMISSIONS_VIEW', 'PERMISSIONS_MANAGE', 'AUDIT_VIEW',
  'BOOKINGS_VIEW', 'BOOKINGS_CANCEL', 'BOOKINGS_REFUND', 'REVIEWS_VIEW', 'REVIEWS_MODERATE',
  'CATALOG_VIEW', 'CATALOG_MODERATE', 'REPORTS_VIEW', 'REPORTS_HANDLE', 'REPORTED_CONVERSATIONS_VIEW',
  'COMMUNITY_VIEW', 'COMMUNITY_MODERATE', 'COMMUNITY_GROUPS_EDIT',
  'ORDERS_VIEW', 'ORDERS_CANCEL', 'ORDERS_REFUND', 'SHIPMENTS_MANAGE', 'PLATFORM_REVIEWS_MODERATE',
  'PAYMENTS_VIEW', 'EARNINGS_VIEW', 'PAYOUTS_VIEW', 'PAYOUTS_MANAGE',
  'LANDMARKS_VIEW', 'LANDMARKS_EDIT', 'LANDMARKS_IMPORT', 'COOPERATIVES_VIEW', 'COOPERATIVES_EDIT',
  'STATS_VIEW', 'PRICING_VIEW',
];
// The pricing lists' own values (docs/admin/price-predictions.md): shown translated, sent back as they are.
const PRICE_CATEGORIES = ['Restauration', 'Hebergement', 'Transport', 'Tourisme & Loisirs', 'Shopping'];
const PRICE_ITEMS = [
  'Meal, Inexpensive Restaurant', 'Meal for 2, Mid-range Restaurant, Three-course', 'Hotel (3 stars)', 'Hotel (5 stars)',
  'Taxi Start', 'Taxi 1km', 'Entrance Fee', 'Local Crafts',
];
const DYNAMIC = [
  ...family('PASSPORT_FACT.', ['MAKER', 'PLACE', 'MATERIAL', 'TECHNIQUE', 'WORK_TIME']),
  ...family('PARTNER_KIND.', ['HOST', 'AMBASSADOR', 'SHOWCASE', 'ANIMATOR', 'COOPERATIVE', 'AGENCY']),
  ...family('TODO.', ['REPORT', 'PARTNER_REPORT', 'ORDER_LATE', 'DELIVERY_FAILED', 'DEPARTURE_TO_READ', 'DEPARTURE_SHORT', 'DEPARTURE_WITHOUT_AGENCY', 'GUIDE_TO_CERTIFY', 'APPLICATION', 'LICENCE_TO_CHECK', 'ANIMATOR_TO_TRAIN', 'PARTNER_WITHOUT_LINK', 'PAYOUT'], ['', '_HELP']),
  ...family('PARTNER_HELP.', ['HOST', 'AMBASSADOR', 'SHOWCASE', 'ANIMATOR', 'COOPERATIVE', 'AGENCY']),
  ...family('SHARE_ROLE.', ['GUIDE', 'WORKSHOP', 'ANIMATOR', 'AGENCY', 'PROPOSER', 'PLATFORM']),
  ...family('KIND.', KINDS),
  ...family('ACCOUNTS.NEW_', KINDS.map((k) => k.toUpperCase())),
  ...family('ACCOUNTS.COL_', KINDS.map((k) => k.toUpperCase())),
  ...family('ACCOUNT_STATUS.', ['ENABLED', 'SUSPENDED', 'CLOSED']),
  ...family('CERTIFICATION.', ['PENDING', 'CERTIFIED', 'REJECTED']),
  ...family('ROLES.', ROLES),
  ...family('ROLE_HINT.', ['SUPPORT', 'ADMIN_DATA', 'ADMIN', 'SUPER_ADMIN']),
  ...family('BY_ROLE.', [...ROLES, 'SYSTEM']),
  ...family('STATS.', ['ARTISANS_LISTED', 'GUIDES_CERTIFIED', 'GUIDES_LISTED', 'PRODUCTS_PUBLISHED', 'EXPERIENCES_PUBLISHED', 'LANDMARKS', 'COOPERATIVES']),
  ...family('MONEY.', ['charged', 'refunded', 'commission', 'fees', 'net', 'paidOut']),
  ...family('MONEY.PRESET_', ['THIS_MONTH', 'LAST_MONTH', 'THIS_YEAR', 'LAST_YEAR']),
  ...family('MONEY.PERIOD_', ['MISSING', 'ORDER', 'TOO_LONG', 'YEAR']),
  ...family('MONEY.OWED_', ['HELD', 'AVAILABLE', 'IN_PAYOUT']),
  ...family('BREAKDOWN.', ['GUIDE_LANGUAGES', 'CLIENT_NATIONALITIES', 'ARTISAN_CRAFTS', 'PRODUCT_CATEGORIES', 'EXPERIENCE_CATEGORIES']),
  ...family('BOOKING_STATUS.', BOOKING_STATUSES),
  ...family('ORDER_STATUS.', ORDER_STATUSES),
  ...family('SHIPMENT_STATUS.', SHIPMENT_STATUSES),
  ...family('CRAFT.', CRAFTS),
  ...family('PRODUCT_CATEGORY.', PRODUCT_CATEGORIES),
  ...family('EXPERIENCE_CATEGORY.', EXPERIENCE_CATEGORIES),
  ...family('REPORT_ITEM.', ['PRODUCT', 'EXPERIENCE', 'ARTISAN', 'GUIDE', 'REVIEW', 'MESSAGE', 'POST', 'TRIP', 'TRIP_MESSAGE']),
  ...family('DEPARTURE_STATE.', ['PROPOSED', 'OPEN', 'CONFIRMED', 'CANCELLED', 'OVER']),
  ...family('DEPARTURES.CAUSE_', ['MINIMUM_NOT_REACHED', 'NOT_APPROVED', 'HOST', 'STAFF', 'HOST_LEFT']),
  ...family('DEPARTURES.SEAT_', ['JOINED', 'WAITING', 'LEFT', 'REMOVED']),
  ...family('TRIP_STATE.', ['ON_SITE', 'OFF_SITE', 'CLOSED', 'HIDDEN']),
  ...family('TRIP_MEMBER.', ['REQUESTED', 'INVITED', 'MEMBER', 'DECLINED', 'LEFT', 'REMOVED']),
  ...family('REPORT_REASON.', ['SCAM', 'FALSE_INFORMATION', 'COUNTERFEIT', 'OFFENSIVE', 'SEXUAL_OR_VIOLENT', 'PAYMENT_OUTSIDE', 'SPAM', 'OTHER']),
  ...family('POST_STATE.', ['ON_SITE', 'AUTHOR_OFF', 'HIDDEN', 'HIDDEN_BY_REPORTS']),
  ...family('POST_TAG.', ['LANDMARK', 'GUIDE', 'ARTISAN', 'EXPERIENCE', 'ITINERARY']),
  ...family('GROUP.IN_', ['FR', 'EN', 'AR']),
  ...family('REPORT_STATE.', ['ON_SITE', 'OFF_SITE', 'HIDDEN', 'DELETED']),
  ...family('REPORT_ACTION.', ['DISMISSED', 'HIDDEN', 'SUSPENDED']),
  ...family('LISTING_STATUS.', ['DRAFT', 'PUBLISHED', 'UNPUBLISHED']),
  ...family('SUSTAINABILITY.BADGE_', ['NONE', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'MASTER_ARTISAN']),
  ...family('SOURCED.', ['LOCAL', 'REGIONAL', 'NATIONAL', 'INTERNATIONAL', 'UNKNOWN']),
  ...family('ENERGY.', ['SOLAR', 'WIND', 'HYDRO', 'MIXED', 'FOSSIL']),
  ...family('PACKAGING.', ['ECO_FRIENDLY', 'RECYCLED', 'STANDARD', 'PLASTIC_HEAVY']),
  ...family('PRODUCTION_TYPE.', ['HANDMADE', 'MIXED', 'MACHINE_ASSISTED']),
  ...family('INBOX.VIEW_', ['QUEUE', 'MINE', 'CLOSED']),
  ...family('INBOX.EMPTY_', ['QUEUE', 'MINE', 'CLOSED']),
  ...family('BOOKINGS.FILTER_', ['ARTISAN', 'GUIDE', 'PROVIDER']),
  ...family('BOOKINGS.SORT_', ['newest', 'start_asc', 'start_desc']),
  ...family('OFFERING.', ['WORKSHOP', 'EXPERIENCE', 'GUIDE']),
  ...family('UNIT.', ['PERSON', 'HOUR']),
  ...family('PAYMENT_STATUS.', ['REQUIRES_PAYMENT', 'AUTHORIZED', 'CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED', 'FAILED']),
  ...family('ORDER_PAYMENT.', ['PENDING', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'FAILED', 'CANCELLED']),
  ...family('PURPOSE.', ['BOOKING', 'ORDER']),
  ...family('CAPTURE.', ['MANUAL', 'AUTOMATIC']),
  ...family('EARNING_STATUS.', ['HELD', 'RELEASED', 'PAID', 'REVERSED']),
  ...family('SOURCE.', ['BOOKING', 'ORDER', 'ADJUSTMENT']),
  ...family('PAYOUT_STATUS.', ['PENDING', 'PAID', 'FAILED']),
  ...family('SKIP_REASON.', ['PAYOUT_ACCOUNT_MISSING', 'PAYOUT_NOTHING_DUE']),
  ...family('REVIEW_STATUS.', ['PENDING', 'APPROVED', 'REJECTED']),
  ...family('LANDMARK_CATEGORY.', LANDMARK_CATEGORIES),
  ...family('PERMISSION_GROUP.', ['ACCOUNTS', 'STAFF', 'GOVERNANCE', 'OPERATIONS', 'CONTENT', 'ANALYTICS']),
  ...family('PERMISSION.', PERMISSIONS),
  ...family('PRICE_CATEGORY.', PRICE_CATEGORIES),
  ...family('PRICE_ITEM.', PRICE_ITEMS),
  ...family('COOPERATIVE.', ['KIND_REGISTRATION', 'KIND_LICENCE', 'KIND_LABEL', 'STATE_DECLARED', 'STATE_VERIFIED', 'STATE_EXPIRED', 'MISSING_CITY', 'MISSING_STORY']),
  ...family('PRICE_TIER.', ['Standard', 'Luxury']),
];

// The routes the audit log writes down (`actionName` in audit-page.ts): the writes of `/api/admin`, and two readings.
const EDITS = (name, extra = []) => [`POST_${name}`, `PUT_${name}_ID`, `DELETE_${name}_ID`, ...extra.map((e) => `POST_${name}_ID_${e}`)];
DYNAMIC.push(
  ...family('AUDIT_ACTION.', [
    ...['CLIENTS', 'ARTISANS', 'GUIDES', 'STAFF', 'SUPPORT_AGENTS'].flatMap((n) => EDITS(n, ['SUSPEND', 'REACTIVATE'])),
    ...EDITS('DMCS'), ...EDITS('LANDMARKS'), ...EDITS('COOPERATIVES', ['MERGE', 'LICENCES']),
    ...['PAGE', 'PUBLICATION', 'COVER', 'LICENCES_LICENCEID_VERIFICATION'].map((e) => `PUT_COOPERATIVES_ID_${e}`),
    ...['PUBLICATION', 'COVER', 'LICENCES_LICENCEID', 'LICENCES_LICENCEID_VERIFICATION'].map((e) => `DELETE_COOPERATIVES_ID_${e}`),
    'POST_LANDMARKS_IMPORT_CSV', 'PUT_STAFF_ID_PERMISSIONS', 'PUT_ACCOUNTS_ID_EMAIL_VERIFIED', 'DELETE_ACCOUNTS_ID_EMAIL_UNDELIVERABLE',
    ...['PRODUCTS', 'EXPERIENCES', 'REVIEWS'].flatMap((n) => [`POST_${n}_ID_HIDE`, `POST_${n}_ID_UNHIDE`]),
    'POST_DEPARTURES_ID_PAUSE', 'POST_DEPARTURES_ID_RESUME',
    'POST_NETWORK_PARTNERS', 'PUT_NETWORK_PARTNERS_ID', 'POST_NETWORK_PARTNERS_ID_KEY', 'POST_NETWORK_PARTNERS_ID_SUSPEND', 'POST_NETWORK_PARTNERS_ID_RESUME',
    'PUT_NETWORK_DEPARTURES_ID', 'POST_NETWORK_REPORTS_ID_CLOSE', 'POST_NETWORK_APPLICATIONS_ID_ACCEPT', 'DELETE_NETWORK_APPLICATIONS_ID',
    'POST_DEPARTURES', 'PUT_DEPARTURES_ID', 'POST_DEPARTURES_ID_APPROVE', 'POST_DEPARTURES_ID_CONFIRM', 'POST_DEPARTURES_ID_CANCEL', 'DELETE_DEPARTURES_ID_SEATS_SEATID',
    'POST_COMMUNITY_TRIPS_ID_HIDE', 'POST_COMMUNITY_TRIPS_ID_UNHIDE', 'POST_COMMUNITY_TRIPS_ID_INVITATIONS', 'DELETE_COMMUNITY_TRIPS_ID_MEMBERS_MEMBERID',
    'POST_COMMUNITY_POSTS_ID_HIDE', 'POST_COMMUNITY_POSTS_ID_UNHIDE', 'POST_COMMUNITY_GROUPS', 'PUT_COMMUNITY_GROUPS_ID',
    'POST_COMMUNITY_GROUPS_ID_ARCHIVE', 'POST_COMMUNITY_GROUPS_ID_RESTORE', 'PUT_COMMUNITY_GROUPS_ID_COVER', 'DELETE_COMMUNITY_GROUPS_ID_COVER',
    'GET_REPORT_CASES_ID', 'GET_REPORT_CASES_ID_MESSAGES', 'POST_REPORT_CASES_ID_DISMISS', 'POST_REPORT_CASES_ID_HIDE', 'POST_REPORT_CASES_ID_SUSPEND',
    'POST_PLATFORM_REVIEWS_ID_APPROVE', 'POST_PLATFORM_REVIEWS_ID_REJECT', 'DELETE_PLATFORM_REVIEWS_ID',
    'POST_RESERVATIONS_ID_CANCEL', 'POST_RESERVATIONS_ID_REFUND', 'POST_ORDERS_ID_CANCEL', 'POST_ORDERS_ID_REFUND', 'POST_SHIPMENTS_ID_REFRESH',
    'POST_PAYOUTS', 'POST_PAYOUTS_RUN', 'POST_PAYOUTS_ID_MARK_PAID', 'POST_PAYOUTS_ID_MARK_FAILED',
  ]),
);

function flatten(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else out.set(key, String(v));
  }
  return out;
}

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(html|ts)$/.test(name) && !name.endsWith('.spec.ts')) out.push(path);
  }
  return out;
}

const params = (text) => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort().join(',');

const problems = [];
const tables = Object.fromEntries(LANGS.map((l) => [l, flatten(JSON.parse(readFileSync(join(I18N, `${l}.json`), 'utf8')))]));
const reference = tables.fr;

for (const lang of LANGS.slice(1)) {
  for (const key of reference.keys()) if (!tables[lang].has(key)) problems.push(`${lang}: missing ${key}`);
  for (const key of tables[lang].keys()) if (!reference.has(key)) problems.push(`fr: missing ${key} (in ${lang})`);
  for (const [key, text] of tables[lang]) {
    if (reference.has(key) && params(text) !== params(reference.get(key))) {
      problems.push(`${lang}: ${key} has {{${params(text)}}}, fr has {{${params(reference.get(key))}}}`);
    }
  }
}

// A quoted string made of upper-case words joined by dots is a translation key.
const KEY = /['"`]([A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)+)['"`]/g;
const used = new Map();
for (const file of files(SRC)) {
  for (const m of readFileSync(file, 'utf8').matchAll(KEY)) {
    // `'CART.STATUS_' + status`: the start of a family listed in DYNAMIC.
    if (!m[1].endsWith('_') && !used.has(m[1])) used.set(m[1], file.slice(SRC.length + 1));
  }
}
for (const key of DYNAMIC) if (!used.has(key)) used.set(key, '(built at run time)');
for (const [key, where] of used) {
  if (!reference.has(key)) problems.push(`fr: missing ${key}, used in ${where}`);
}
// A key nothing names is dead text that still has to be translated three times.
for (const key of reference.keys()) if (!used.has(key)) problems.push(`fr: ${key} is not used by the code`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} translation problem(s).`);
  process.exit(1);
}
console.log(`Translations OK: ${reference.size} keys in ${LANGS.join(', ')}, ${used.size} used by the code.`);
