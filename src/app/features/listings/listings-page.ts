import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { EXPERIENCE_CATEGORIES, LISTING_STATUSES, ListingKind, ListingRow, PRODUCT_CATEGORIES, isProduct, listingName, listingOwner } from '@core/models/listing';
import { ListingsService } from '@core/services/listings.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { Photo } from '@shared/ui/photo';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { ListingState } from './listing-state';

/** Every product of the artisans, or every experience of the guides (`kind`, from the route), drafts included. */
@Component({
  selector: 'app-listings-page',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, FilterChip, Icon, ListingState, MadPipe, Pager, Photo, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ (products() ? 'LISTINGS.PRODUCTS' : 'LISTINGS.EXPERIENCES') | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ (products() ? 'LISTINGS.PRODUCTS_SUBTITLE' : 'LISTINGS.EXPERIENCES_SUBTITLE') | translate }}</p>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select class="input w-auto" [ngModel]="status() ?? ''" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'LISTINGS.STATUS' | translate">
        <option value="">{{ 'LISTINGS.ANY_STATUS' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'LISTING_STATUS.' + s | translate }}</option> }
      </select>
      <select class="input w-auto" [ngModel]="hidden() ?? ''" (ngModelChange)="set({ hidden: $event })" [attr.aria-label]="'LISTINGS.MODERATION' | translate">
        <option value="">{{ 'LISTINGS.HIDDEN_OR_NOT' | translate }}</option>
        <option value="true">{{ 'LISTINGS.ONLY_HIDDEN' | translate }}</option>
        <option value="false">{{ 'LISTINGS.NOT_HIDDEN' | translate }}</option>
      </select>
      <select id="category" class="input w-auto max-w-full" [ngModel]="category() ?? ''" (ngModelChange)="set({ category: $event })" [attr.aria-label]="'LISTINGS.CATEGORY' | translate">
        <option value="">{{ 'LISTINGS.ANY_CATEGORY' | translate }}</option>
        @for (c of categories(); track c) { <option [value]="c">{{ categoryKey() + c | translate }}</option> }
      </select>
      <form class="flex gap-2 sm:ms-auto" (ngSubmit)="set({ q: text.trim() })" role="search">
        <input name="q" class="input w-56" [placeholder]="'LISTINGS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'LISTINGS.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    @if (artisanId() || guideId()) {
      <div class="mt-3">
        @if (artisanId()) { <app-filter-chip label="LISTINGS.FILTER_ARTISAN" [value]="artisanId()!" (clear)="set({ artisanId: '' })" /> }
        @if (guideId()) { <app-filter-chip label="LISTINGS.FILTER_GUIDE" [value]="guideId()!" (clear)="set({ guideId: '' })" /> }
      </div>
    }

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" [message]="filtered() ? 'LISTINGS.NO_MATCH' : products() ? 'LISTINGS.NO_PRODUCTS' : 'LISTINGS.NO_EXPERIENCES'" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ (products() ? 'LISTINGS.COL_PRODUCT' : 'LISTINGS.COL_EXPERIENCE') | translate }}</th>
                <th>{{ (products() ? 'ROLES.ARTISAN' : 'ROLES.GUIDE') | translate }}</th>
                <th class="text-end">{{ 'LISTINGS.COL_PRICE' | translate }}</th>
                <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (l of list.items(); track l.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/' + kind(), l.id]">
                  <td class="cell-title">
                    <div class="flex items-center gap-3">
                      <app-photo class="h-14 w-14 shrink-0 rounded-lg" [url]="l.coverUrl" [photo]="l.coverSizes" sizes="56px" />
                      <div>
                        <a [routerLink]="['/' + kind(), l.id]" class="font-semibold hover:text-primary">{{ nameOf(l) }}</a>
                        <p class="text-xs text-muted-foreground">{{ categoryKey() + l.category | translate }} · {{ l.createdAt | day }}</p>
                      </div>
                    </div>
                  </td>
                  <td [attr.data-label]="(products() ? 'ROLES.ARTISAN' : 'ROLES.GUIDE') | translate">
                    {{ ownerName(l) || ('COMMON.CLOSED_ACCOUNT' | translate) }}
                    @if (ownerOf(l)?.city; as city) { <p class="text-xs text-muted-foreground">{{ city }}</p> }
                  </td>
                  <td [attr.data-label]="'LISTINGS.COL_PRICE' | translate" class="whitespace-nowrap text-end tabular-nums">
                    @if (isProduct(l)) {
                      @if (l.sale?.enabled) { <p>{{ l.sale?.price | mad }}</p> }
                      @if (l.workshop?.enabled) { <p>{{ 'LISTINGS.PER_PERSON' | translate: { price: (l.workshop?.pricePerPerson | mad) } }}</p> }
                    } @else if (l.pricePerPerson !== null) {
                      {{ 'LISTINGS.PER_PERSON' | translate: { price: (l.pricePerPerson | mad) } }}
                    }
                  </td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate"><app-listing-state [item]="l" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class ListingsPage {
  private readonly listings = inject(ListingsService);
  private readonly router = inject(Router);

  readonly kind = input.required<ListingKind>();
  readonly status = input<string>();
  readonly hidden = input<string>();
  readonly category = input<string>();
  readonly artisanId = input<string>();
  readonly guideId = input<string>();
  readonly q = input<string>();

  protected readonly products = computed(() => this.kind() === 'products');
  protected readonly categories = computed<readonly string[]>(() => (this.products() ? PRODUCT_CATEGORIES : EXPERIENCE_CATEGORIES));
  protected readonly categoryKey = computed(() => (this.products() ? 'PRODUCT_CATEGORY.' : 'EXPERIENCE_CATEGORY.'));
  private readonly filters = computed(() => ({
    status: this.status(),
    hidden: this.hidden(),
    category: this.category(),
    ...(this.products() ? { artisanId: this.artisanId() } : { guideId: this.guideId() }),
    q: this.q(),
  }));
  protected readonly filtered = computed(() => Object.values(this.filters()).some(Boolean));
  protected readonly statuses = LISTING_STATUSES;
  protected readonly isProduct = isProduct;
  protected readonly nameOf = listingName;
  protected readonly ownerOf = listingOwner;
  protected text = '';
  protected readonly list = new PagedList<ListingRow>(
    (q) => this.listings.list(this.kind(), q),
    () => this.filters(),
  );

  constructor() {
    effect(() => {
      this.kind();
      this.filters();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected ownerName(l: ListingRow): string {
    const owner = listingOwner(l);
    return fullName(owner?.firstName, owner?.lastName);
  }
}
