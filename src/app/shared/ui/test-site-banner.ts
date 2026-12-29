import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Platform } from '@core/services/platform.service';

/** Nothing is charged or shipped on this deployment: every page must say so. */
export function isTestSite(simulated: ReadonlySet<string>): boolean {
  return simulated.has('PAYMENTS') || simulated.has('SHIPPING');
}

/**
 * The "test site" banner, on every page while the API runs its stand-ins (D-49): on a preview
 * (D-73) and on a laptop. Production refuses every stand-in, so it never shows there.
 */
@Component({
  selector: 'app-test-site-banner',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (show()) {
    <p class="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950" role="note">{{ 'TEST_SITE.BANNER' | translate }}</p>
  }`,
})
export class TestSiteBanner {
  private readonly platform = inject(Platform);
  protected readonly show = computed(() => isTestSite(this.platform.simulated()));
}
