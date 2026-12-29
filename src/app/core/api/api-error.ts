import { HttpErrorResponse } from '@angular/common/http';

/** Field path → message, from `400 VALIDATION_ERROR` (`details.fields`). */
export type FieldErrors = Record<string, string>;

/**
 * An error the API answered with (`{ success: false, error: { code, … } }`), or a network
 * failure (`code: 'NETWORK_ERROR'`, `status: 0`). Switch on `code`, never on `message`.
 */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details: Record<string, unknown> | null = null,
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** The per-field messages of a validation error, or an empty object. */
  get fields(): FieldErrors {
    const fields = this.details?.['fields'];
    return fields && typeof fields === 'object' ? (fields as FieldErrors) : {};
  }

  /** After `429 RATE_LIMITED`: the seconds to wait before trying again. */
  get retryAfterSeconds(): number | null {
    const seconds = this.code === 'RATE_LIMITED' ? this.details?.['retryAfterSeconds'] : null;
    return typeof seconds === 'number' && seconds > 0 ? seconds : null;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { requestId?: string; error?: { code?: string; message?: string; details?: Record<string, unknown> } }
        | null;
      if (body && typeof body === 'object' && body.error?.code) {
        return new ApiError(
          body.error.code,
          body.error.message ?? body.error.code,
          error.status,
          body.error.details ?? null,
          body.requestId ?? error.headers?.get('X-Request-Id') ?? null,
        );
      }
      if (error.status === 0) {
        return new ApiError('NETWORK_ERROR', 'The server could not be reached', 0);
      }
      return new ApiError(
        'HTTP_' + error.status,
        error.message,
        error.status,
        null,
        error.headers?.get('X-Request-Id') ?? null,
      );
    }
    return new ApiError('UNKNOWN', error instanceof Error ? error.message : String(error), 0);
  }
}
