import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ApiError } from './api-error';

describe('ApiError.from', () => {
  it('reads the API error envelope', () => {
    const err = ApiError.from(
      new HttpErrorResponse({
        status: 400,
        error: {
          success: false,
          requestId: 'req-1',
          error: { code: 'VALIDATION_ERROR', message: 'Bad', statusCode: 400, details: { fields: { email: 'Required' } } },
        },
      }),
    );
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.status).toBe(400);
    expect(err.requestId).toBe('req-1');
    expect(err.fields).toEqual({ email: 'Required' });
  });

  it('calls an unreachable server a network error', () => {
    expect(ApiError.from(new HttpErrorResponse({ status: 0 })).code).toBe('NETWORK_ERROR');
  });

  it('keeps the status and request id of a response without the envelope', () => {
    const err = ApiError.from(
      new HttpErrorResponse({ status: 502, headers: new HttpHeaders({ 'X-Request-Id': 'req-2' }), error: '<html>' }),
    );
    expect(err.code).toBe('HTTP_502');
    expect(err.requestId).toBe('req-2');
    expect(err.isUnauthorized).toBe(false);
  });

  it('returns an ApiError as it is', () => {
    const original = new ApiError('X', 'x', 401);
    expect(ApiError.from(original)).toBe(original);
    expect(original.isUnauthorized).toBe(true);
  });
});
