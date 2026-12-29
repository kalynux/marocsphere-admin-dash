import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** The frame of the pages outside the dashboard: the logo, a title and one card. */
@Component({
  selector: 'app-auth-card',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen items-center justify-center px-4 py-10">
      <div class="w-full max-w-sm">
        <div class="mb-6 text-center">
          <img src="pics/LOGOPRINCIPALE.png" alt="MarocSphere" class="mx-auto h-14 w-14 object-contain" />
          <h1 class="mt-3 text-2xl font-bold">{{ title() | translate }}</h1>
          @if (subtitle()) { <p class="mt-1 text-sm text-muted-foreground">{{ subtitle() | translate }}</p> }
        </div>
        <div class="card"><ng-content /></div>
      </div>
    </main>
  `,
})
export class AuthCard {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
