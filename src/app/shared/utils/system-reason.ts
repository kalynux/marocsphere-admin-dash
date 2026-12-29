/**
 * The reasons the API writes itself in a history, a cancellation or a refund when nobody typed
 * one, as our own texts. A reason a person wrote is always shown as it was written.
 */
const KEYS: Record<string, string> = {
  'Cancelled by the client': 'SYSTEM_REASON.BY_CLIENT',
  'Completed automatically': 'SYSTEM_REASON.COMPLETED',
  'Label created': 'SYSTEM_REASON.LABEL_CREATED',
  'Not paid in time': 'SYSTEM_REASON.NOT_PAID',
  'Not shipped in time': 'SYSTEM_REASON.NOT_SHIPPED',
  'Paid after the checkout was cancelled': 'SYSTEM_REASON.PAID_AFTER_CANCEL',
  'Paid after the payment time ran out': 'SYSTEM_REASON.PAID_TOO_LATE',
  "Refunded in the payment provider's dashboard": 'SYSTEM_REASON.REFUNDED_AT_PROVIDER',
  'The booking was no longer waiting for payment': 'SYSTEM_REASON.NOT_WAITING',
  'The card was declined': 'SYSTEM_REASON.DECLINED',
  'The payment could not start': 'SYSTEM_REASON.PAYMENT_NOT_STARTED',
  'The payment failed': 'SYSTEM_REASON.PAYMENT_FAILED',
  'The payment was cancelled': 'SYSTEM_REASON.PAYMENT_CANCELLED',
  'The provider did not answer in time': 'SYSTEM_REASON.NO_ANSWER',
};

/** The key of a reason written by the API, or `null` for one a person wrote. */
export function systemReasonKey(reason: string): string | null {
  return KEYS[reason] ?? null;
}
