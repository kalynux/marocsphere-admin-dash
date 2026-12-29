import { ApiError } from '@core/api/api-error';
import { fieldMessage } from './field-message';
import { Message } from './message';

/**
 * The translation key of a failure. Codes the pages handle themselves come first in `known`
 * (a map from error code to key); then the generic ones.
 */
export function errorKey(e: unknown, known: Record<string, string> = {}): string {
  const error = ApiError.from(e);
  if (known[error.code]) return known[error.code];
  switch (error.code) {
    case 'NETWORK_ERROR':
      return 'ERRORS.NETWORK';
    case 'CONFLICT':
      return 'ERRORS.CONFLICT';
    case 'VALIDATION_ERROR':
    case 'REQUEST_MALFORMED':
      return 'ERRORS.VALIDATION';
    case 'NOT_FOUND':
      return 'ERRORS.NOT_FOUND';
    case 'AUTH_FORBIDDEN':
      return 'ERRORS.FORBIDDEN';
    case 'AUTH_WRONG_PASSWORD':
      return 'ERRORS.WRONG_PASSWORD';
    case 'AUTH_EMAIL_TAKEN':
      return 'ERRORS.EMAIL_TAKEN';
    case 'ACCOUNT_CLOSED':
      return 'ERRORS.ACCOUNT_CLOSED';
    case 'RATE_LIMITED':
      return 'ERRORS.RATE_LIMITED';
    case 'UPLOAD_TOO_LARGE':
      return 'ERRORS.TOO_LARGE';
    case 'STORAGE_UNAVAILABLE':
    case 'PAYMENT_UNAVAILABLE':
    case 'SHIPPING_UNAVAILABLE':
    case 'PRICING_UNAVAILABLE':
      return 'ERRORS.UNAVAILABLE';
    default:
      return 'ERRORS.GENERIC';
  }
}

/** The field messages of a `400 VALIDATION_ERROR` in our own words (shown with the `say` pipe), or `{}`. */
export function fieldErrors(e: unknown): Record<string, Message> {
  const error = ApiError.from(e);
  if (error.code !== 'VALIDATION_ERROR') return {};
  return Object.fromEntries(Object.entries(error.fields).map(([field, sentence]) => [field, fieldMessage(sentence)]));
}
