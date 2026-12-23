import { ApiError } from '@core/api/api-error';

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

/** The field messages of a `400 VALIDATION_ERROR` (the API's English sentences), or `{}`. */
export function fieldErrors(e: unknown): Record<string, string> {
  const error = ApiError.from(e);
  return error.code === 'VALIDATION_ERROR' ? error.fields : {};
}

/** The permission a `403` names (`details.permission`), or `''`. */
export function missingPermission(e: unknown): string {
  const p = ApiError.from(e).details?.['permission'];
  return typeof p === 'string' ? p : '';
}
