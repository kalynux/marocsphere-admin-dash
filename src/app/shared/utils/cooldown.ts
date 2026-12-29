import { DestroyRef, inject, signal } from '@angular/core';
import { ApiError } from '@core/api/api-error';

/**
 * The wait the API asks for after too many tries (`429 RATE_LIMITED`): seconds left, counted down
 * while the page is open. The button stays disabled until it is over; nothing is sent by itself.
 * Create it in an injection context.
 */
export class Cooldown {
  readonly left = signal(0);
  private until = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  /** Starts the wait `e` names; false when it is another error (or names no wait). */
  startFrom(e: unknown): boolean {
    const seconds = ApiError.from(e).retryAfterSeconds;
    if (!seconds) return false;
    this.clear();
    this.until = Date.now() + seconds * 1000;
    this.left.set(seconds);
    this.timer = setInterval(() => {
      const left = Math.ceil((this.until - Date.now()) / 1000);
      if (left > 0) this.left.set(left);
      else this.clear();
    }, 1000);
    return true;
  }

  clear(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.left.set(0);
  }
}
