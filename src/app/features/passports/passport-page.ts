import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Passport } from '@core/models/passport';
import { PassportsService } from '@core/services/passports.service';
import { environment } from '@env/environment';
import { Icon } from '@shared/ui/icon';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { PASSPORT_ERRORS, PassportForm } from './passport-form';
import { ProductChoice } from './product-choice';
import { qrLabel } from './qr-label';

/** One passport (`/passports/new?productId=` writes one; without a product, it is chosen first): its sheet, its page on the site, the label to print. */
@Component({
  selector: 'app-passport-page',
  imports: [RouterLink, TranslatePipe, Icon, PassportForm, ProductChoice, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/passports" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'PASSPORTS.TITLE' | translate }}</a>
    @if (isNew()) {
      <h1 class="page-title mt-2">{{ 'PASSPORTS.NEW' | translate }}</h1>
      <p class="mb-5 mt-1 max-w-2xl text-sm text-muted-foreground">{{ 'PASSPORTS.NEW_HELP' | translate }}</p>
      @if (productId(); as product) { <app-passport-form [productId]="product" (saved)="opened($event)" /> }
      @else { <app-product-choice (chosen)="about($event)" /> }
    } @else if (shown(); as p) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words" dir="auto">{{ 'PASSPORTS.NUMBER' | translate: { number: p.number } }} · {{ p.name }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ (p.publishedAt ? 'PASSPORTS.ON_SITE' : 'PASSPORTS.OFF_SITE') | translate }} · <a class="text-primary hover:underline" [routerLink]="['/products', p.product.id]" dir="auto">{{ p.product.name }}</a>@if (p.artisan?.name) { · {{ p.artisan?.name }} }</p>
        </div>
        @if (canEdit()) {
          @if (p.publishedAt) { <button type="button" class="btn-danger" [disabled]="busy()" (click)="move(false)">{{ 'PASSPORTS.WITHDRAW' | translate }}</button> }
          @else { <button type="button" class="btn-primary" [disabled]="busy() || !p.complete" (click)="move(true)">{{ 'PASSPORTS.PUBLISH' | translate }}</button> }
        }
      </div>
      @if (!p.complete) { <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'PASSPORTS.ERROR_INCOMPLETE' | translate }}</p> }
      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 lg:col-span-2">
          @if (canEdit()) { <app-passport-form [passport]="p" (saved)="shown.set($event)" /> }
          @else {
            <dl class="card space-y-3 text-sm">@for (f of p.facts; track f.kind) { <div><dt class="text-muted-foreground">{{ 'PASSPORT_FACT.' + f.kind | translate }}</dt><dd class="font-semibold" dir="auto">{{ f.value }}</dd></div> }</dl>
          }
        </div>
        <section class="card space-y-3 self-start text-sm">
          <h2 class="section-title">{{ 'PASSPORTS.LABEL' | translate }}</h2>
          <img [src]="label()" [alt]="address()" class="w-full max-w-56 border border-border" />
          <p class="break-all text-muted-foreground">{{ address() }}</p>
          <a class="btn-secondary" [href]="label()" [download]="'passport-' + p.number + '.svg'"><app-icon name="print" [size]="16" /> {{ 'PASSPORTS.DOWNLOAD' | translate }}</a>
          <p class="text-muted-foreground">{{ 'PASSPORTS.LABEL_HINT' | translate }}</p>
          @if (p.publishedAt) { <a class="inline-block font-semibold text-primary hover:underline" [href]="address()" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a> }
        </section>
      </div>
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="PASSPORTS.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PassportPage {
  private readonly passports = inject(PassportsService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly access = inject(Access);

  /** The router gives `undefined` on `/new`, never the default value. */
  readonly id = input<string, string | undefined>('new', { transform: (id) => id ?? 'new' });
  readonly productId = input<string>();

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => (params === 'new' ? of(null) : this.passports.one(params)) });
  protected readonly shown = linkedSignal<Passport | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => !!this.res.error() && ApiError.from(this.res.error()).status === 404);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  protected readonly address = computed(() => `${environment.siteUrl}/passport/${this.shown()?.number}`);
  protected readonly label = computed(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrLabel(this.address(), `MarocSphere ${this.shown()?.number}`))}`);
  protected readonly busy = signal(false);

  protected about(productId: string): void {
    void this.router.navigate(['/passports/new'], { queryParams: { productId } });
  }

  protected opened(p: Passport): void {
    void this.router.navigate(['/passports', p.id], { replaceUrl: true });
  }

  protected move(onSite: boolean): void {
    const p = this.shown();
    if (!p || this.busy()) return;
    this.busy.set(true);
    (onSite ? this.passports.publish(p.id) : this.passports.withdraw(p.id)).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.shown.set(done);
        this.toasts.success(onSite ? 'PASSPORTS.ON_SITE' : 'PASSPORTS.OFF_SITE');
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toasts.error(errorKey(err, PASSPORT_ERRORS));
      },
    });
  }
}
