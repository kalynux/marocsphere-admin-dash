/** Badge colours by status (Tailwind classes). Status colours come with their label, never alone. */

const GREY = 'bg-muted text-muted-foreground';
const AMBER = 'bg-amber-100 text-amber-800';
const GREEN = 'bg-emerald-100 text-emerald-800';
const BLUE = 'bg-sky-100 text-sky-800';
const RED = 'bg-red-100 text-red-800';

export function accountStatusClasses(status: string): string {
  return status === 'ENABLED' ? GREEN : status === 'SUSPENDED' ? AMBER : GREY;
}

/** A product's or an experience's status; `HIDDEN` and `OWNER_NOT_SHOWN` come beside it. */
export function listingStatusClasses(status: string): string {
  switch (status) {
    case 'PUBLISHED':
      return GREEN;
    case 'HIDDEN':
      return RED;
    case 'UNPUBLISHED':
    case 'OWNER_NOT_SHOWN':
      return AMBER;
    default:
      return GREY;
  }
}

/** Whether visitors see a post, and what keeps it off the site. */
export function postStateClasses(state: 'ON_SITE' | 'AUTHOR_OFF' | 'HIDDEN' | 'HIDDEN_BY_REPORTS'): string {
  return state === 'ON_SITE' ? GREEN : state === 'HIDDEN' ? RED : AMBER;
}

export function departureStateClasses(state: string): string {
  return state === 'CONFIRMED' ? GREEN : state === 'CANCELLED' ? RED : state === 'PROPOSED' ? AMBER : GREY;
}

export function groupStateClasses(archived: boolean): string {
  return archived ? GREY : GREEN;
}

/** Where a reported item stands. */
export function reportStateClasses(state: string): string {
  return state === 'ON_SITE' ? GREEN : state === 'HIDDEN' ? RED : GREY;
}

/** What was decided about a reported item. */
export function reportActionClasses(action: string): string {
  return action === 'DISMISSED' ? GREY : action === 'HIDDEN' ? AMBER : RED;
}

export function bookingStatusClasses(status: string): string {
  switch (status) {
    case 'PENDING_PAYMENT':
    case 'AWAITING_CONFIRMATION':
      return AMBER;
    case 'CONFIRMED':
      return BLUE;
    case 'COMPLETED':
      return GREEN;
    case 'REJECTED':
    case 'CANCELLED':
    case 'NO_SHOW':
      return RED;
    default:
      return GREY;
  }
}

export function orderStatusClasses(status: string): string {
  switch (status) {
    case 'AWAITING_PAYMENT':
    case 'TO_SHIP':
      return AMBER;
    case 'SHIPPED':
      return BLUE;
    case 'DELIVERED':
      return GREEN;
    case 'DELIVERY_FAILED':
    case 'RETURNED':
    case 'CANCELLED':
      return RED;
    default:
      return GREY;
  }
}

export function shipmentStatusClasses(status: string): string {
  switch (status) {
    case 'DELIVERED':
      return GREEN;
    case 'EXCEPTION':
    case 'RETURNED':
      return RED;
    case 'LABEL_CREATED':
      return GREY;
    default:
      return BLUE;
  }
}

export function paymentStatusClasses(status: string): string {
  switch (status) {
    case 'CAPTURED':
    case 'PAID':
      return GREEN;
    case 'AUTHORIZED':
    case 'REQUIRES_PAYMENT':
    case 'PENDING':
      return AMBER;
    case 'PARTIALLY_REFUNDED':
    case 'REFUNDED':
      return BLUE;
    case 'FAILED':
      return RED;
    default:
      return GREY;
  }
}

export function earningStatusClasses(status: string): string {
  switch (status) {
    case 'HELD':
      return AMBER;
    case 'RELEASED':
      return BLUE;
    case 'PAID':
      return GREEN;
    case 'REVERSED':
    case 'FAILED':
      return RED;
    default:
      return GREY;
  }
}

export function reviewStatusClasses(status: string): string {
  return status === 'APPROVED' ? GREEN : status === 'PENDING' ? AMBER : RED;
}

export function certificationClasses(status: string): string {
  return status === 'CERTIFIED' ? GREEN : status === 'PENDING' ? AMBER : RED;
}
