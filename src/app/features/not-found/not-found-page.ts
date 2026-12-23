import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="py-20 text-center">
      <p class="text-5xl font-bold text-primary">404</p>
      <h1 class="mt-3 text-xl font-semibold">{{ 'NOT_FOUND.TITLE' | translate }}</h1>
      <p class="mt-2 text-sm text-muted-foreground">{{ 'NOT_FOUND.TEXT' | translate }}</p>
      <a routerLink="/" class="btn-primary mt-6">{{ 'NOT_FOUND.HOME' | translate }}</a>
    </div>
  `,
})
export class NotFoundPage {}
