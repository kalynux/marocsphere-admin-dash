import { Component, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { LanguageService } from '@core/i18n/language.service';
import { Session } from '@core/auth/session';
import { TestSiteBanner } from '@shared/ui/test-site-banner';
import { ToastHost } from '@shared/ui/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TestSiteBanner, ToastHost],
  template: `<app-test-site-banner /><router-outlet /><app-toasts />`,
})
export class App {
  constructor() {
    inject(LanguageService);
    const session = inject(Session);
    const router = inject(Router);
    // A session that ends while the app is open (a 401: expired, revoked, signed out elsewhere):
    // back to the login. The first check is the guards' job.
    let was = session.status();
    effect(() => {
      const now = session.status();
      if (was === 'signed-in' && now === 'signed-out' && !router.url.startsWith('/login')) {
        router.navigate(['/login'], {
          queryParams: { next: router.url === '/' ? null : router.url },
        });
      }
      was = now;
    });
  }
}
