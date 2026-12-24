import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { Api } from '@core/api/api';

/** Nothing is charged or shipped on this deployment: every page must say so. */
export function isTestSite(simulated: readonly string[]): boolean {
  return simulated.includes('PAYMENTS') || simulated.includes('SHIPPING');
}

/**
 * The "test site" banner, on every page while the API runs its stand-ins (D-49): on a preview
 * (D-73) and on a laptop. Production refuses every stand-in, so it never shows there. Read once,
 * in the browser (`GET /api/public/platform`); when the API cannot be reached, nothing shows.
 */
@Component({
  selector: 'app-test-site-banner',
  imports: [TranslatePipe],
  template: `@if (show()) {
    <p class="test-site" role="note">{{ 'TEST_SITE.BANNER' | translate }}</p>
  }`,
  styles: `
    .test-site {
      margin: 0;
      padding: 8px 16px;
      border-bottom: 1px solid #fcd34d;
      background: #fef3c7;
      color: #451a03;
      font-size: 14px;
      line-height: 1.4;
      text-align: center;
    }
  `,
})
export class TestSiteBanner {
  protected readonly show = signal(false);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    inject(Api)
      .get<{ simulated: string[] | null }>('/public/platform')
      .subscribe({ next: (p) => this.show.set(isTestSite(p.simulated ?? [])), error: () => {} });
  }
}
