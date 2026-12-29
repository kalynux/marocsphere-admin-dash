import { HttpErrorResponse } from '@angular/common/http';
import { errorKey, fieldErrors } from './errors';

function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return new HttpErrorResponse({
    status,
    error: { success: false, requestId: 'r', error: { code, message: code, statusCode: status, details } },
  });
}

describe('errorKey', () => {
  it('prefers the codes a page knows', () => {
    expect(errorKey(apiError(409, 'BOOKING_INVALID_STATUS'), { BOOKING_INVALID_STATUS: 'BOOKING.ERROR_STATUS' })).toBe('BOOKING.ERROR_STATUS');
  });

  it('maps generic codes', () => {
    expect(errorKey(new HttpErrorResponse({ status: 0 }))).toBe('ERRORS.NETWORK');
    expect(errorKey(apiError(409, 'AUTH_EMAIL_TAKEN'))).toBe('ERRORS.EMAIL_TAKEN');
    expect(errorKey(apiError(503, 'PRICING_UNAVAILABLE'))).toBe('ERRORS.UNAVAILABLE');
    expect(errorKey(apiError(500, 'SOMETHING_NEW'))).toBe('ERRORS.GENERIC');
  });
});

describe('fieldErrors', () => {
  it('reads field messages of a validation error only, in our own words', () => {
    expect(fieldErrors(apiError(400, 'VALIDATION_ERROR', { fields: { 'account.email': 'Email is not valid' } }))).toEqual({ 'account.email': 'FIELD.EMAIL' });
    expect(fieldErrors(apiError(409, 'CONFLICT', { fields: { x: 'y' } }))).toEqual({});
  });
});
