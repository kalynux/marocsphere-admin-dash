import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { TEAM_VIEW } from '@core/auth/nav';
import { ListingKind, StaffExperience, StaffListing, StaffProduct, isProduct, listingName, listingOwner } from '@core/models/listing';
import { ListingsService } from '@core/services/listings.service';
import { Icon } from '@shared/ui/icon';
import { Photo } from '@shared/ui/photo';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fullName } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { ExperienceDetails } from './experience-details';
import { ListingState } from './listing-state';
import { ProductDetails } from './product-details';
import { problemKeys } from './publish-problems';

/**
 * One product or one experience (`kind`, from the route), as its owner wrote it. Staff hide it
 * with a reason its owner reads, change that reason, or show it again.
 */
@Component({
  selector: 'app-listing-page',
  imports: [RouterLink, TranslatePipe, ExperienceDetails, Icon, ListingState, Photo, ProductDetails, ReasonDialog, StateView, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a [routerLink]="'/' + kind()" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <app-icon name="arrowLeft" [size]="16" /> {{ (products() ? 'LISTINGS.PRODUCTS' : 'LISTINGS.EXPERIENCES') | translate }}
    </a>
    @if (item(); as l) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words">{{ nameOf(l) }}</h1>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <app-listing-state [item]="l" [deleted]="!!l.deletedAt" />
            <span class="text-sm text-muted-foreground">{{ (l.onMarketplace ? 'LISTING.VISIBLE' : 'LISTING.NOT_VISIBLE') | translate }}</span>
          </div>
        </div>
        @if (!l.deletedAt && access.can('CATALOG_MODERATE')) {
          <div class="flex flex-wrap gap-2">
            @if (l.hiddenAt) {
              <button type="button" class="btn-ghost" (click)="ask()">{{ 'LISTING.CHANGE_REASON' | translate }}</button>
              <button type="button" class="btn-secondary" [disabled]="busy()" (click)="unhide()">{{ 'LISTING.UNHIDE' | translate }}</button>
            } @else {
              <button type="button" class="btn-danger" (click)="ask()">{{ 'LISTING.HIDE' | translate }}</button>
            }
          </div>
        }
      </div>

      @if (l.deletedAt) {
        <p class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{{ (products() ? 'LISTING.DELETED_BY_ARTISAN' : 'LISTING.DELETED_BY_GUIDE') | translate: { at: (l.deletedAt | when) } }}</p>
      }
      @if (l.hiddenAt) {
        <div class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900">
          <p class="font-semibold">{{ 'LISTING.HIDDEN_SINCE' | translate: { at: (l.hiddenAt | when) } }}</p>
          <p class="mt-1 whitespace-pre-line break-words">{{ l.hiddenReason }}</p>
          @if (l.hiddenBy && access.canAny(...teamView)) {
            <a class="mt-1 inline-block font-semibold hover:underline" [routerLink]="['/team', l.hiddenBy]">{{ 'LISTING.HIDDEN_BY' | translate }}</a>
          }
        </div>
      }
      @if (ownerNotShown()) {
        <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ (products() ? 'LISTING.ARTISAN_NOT_SHOWN_TEXT' : 'LISTING.GUIDE_NOT_SHOWN_TEXT') | translate }}</p>
      }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          @if (l.images.length) {
            <section class="card">
              <h2 class="section-title">{{ 'LISTING.PHOTOS' | translate }}</h2>
              <app-photo class="mt-3 h-72 rounded-lg sm:h-96" [url]="shown()!.url" [photo]="shown()!.sizes" [alt]="nameOf(l)" [first]="true" [whole]="true" sizes="(min-width: 1024px) 50vw, 100vw" />
              @if (l.images.length > 1) {
                <div class="mt-3 flex flex-wrap gap-2">
                  @for (i of l.images; track i.id) {
                    <button type="button" class="rounded-lg border-2" [class]="i.id === shown()!.id ? 'border-primary' : 'border-transparent'" [attr.aria-pressed]="i.id === shown()!.id" [attr.aria-label]="'LISTING.PHOTO' | translate: { n: $index + 1 }" (click)="photo.set(i.id)">
                      <app-photo class="h-14 w-14 rounded-md" [url]="i.url" [photo]="i.sizes" sizes="56px" />
                    </button>
                  }
                </div>
              }
            </section>
          } @else {
            <p class="card text-sm text-muted-foreground">{{ (l.deletedAt ? 'LISTING.PHOTOS_ERASED' : 'LISTING.NO_PHOTOS') | translate }}</p>
          }
          @if (asProduct(); as p) { <app-product-details [product]="p" /> }
          @if (asExperience(); as e) { <app-experience-details [experience]="e" /> }
        </div>

        <div class="space-y-6">
          <section class="card">
            <h2 class="section-title">{{ (products() ? 'ROLES.ARTISAN' : 'ROLES.GUIDE') | translate }}</h2>
            @if (owner(); as o) {
              <p class="mt-2 font-medium">{{ fullName(o.firstName, o.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              <p class="text-sm text-muted-foreground">{{ o.city }}{{ asProduct()?.artisan?.cooperativeName ? ' · ' + asProduct()!.artisan!.cooperativeName : '' }}</p>
              @if (asExperience()?.guide; as g) {
                <p class="text-sm text-muted-foreground">{{ 'ACCOUNT.RATING' | translate: { average: g.ratingAverage, count: g.ratingCount } }}</p>
              }
              @if (access.can('ACCOUNTS_VIEW')) {
                <a class="mt-2 block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', products() ? 'artisans' : 'guides', o.id]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
              }
              <a class="mt-1 block text-sm font-semibold text-primary hover:underline" [routerLink]="'/' + kind()" [queryParams]="products() ? { artisanId: o.id } : { guideId: o.id }">{{ (products() ? 'LISTING.ALL_PRODUCTS' : 'LISTING.ALL_EXPERIENCES') | translate }}</a>
            } @else {
              <p class="mt-2 text-sm text-muted-foreground">{{ 'COMMON.CLOSED_ACCOUNT' | translate }}</p>
            }
          </section>
          <section class="card">
            <h2 class="section-title">{{ 'LISTING.DATES' | translate }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.CREATED' | translate }}</dt><dd>{{ l.createdAt | when }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.UPDATED' | translate }}</dt><dd>{{ l.updatedAt | when }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.PUBLISHED' | translate }}</dt><dd>{{ (l.publishedAt | when) || ('LISTING.NEVER' | translate) }}</dd></div>
              @if (asExperience(); as e) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.SESSIONS' | translate }}</dt><dd class="tabular-nums">{{ e.bookingsCount }}</dd></div> }
            </dl>
          </section>
          @if (l.publishProblems.length && !l.deletedAt) {
            <section class="card">
              <h2 class="section-title">{{ 'LISTING.MISSING' | translate }}</h2>
              <p class="hint">{{ (l.status === 'PUBLISHED' ? 'LISTING.MISSING_PUBLISHED' : 'LISTING.MISSING_HINT') | translate }}</p>
              <ul class="mt-2 list-disc space-y-1 ps-5 text-sm" lang="en">
                @for (problem of problemKeys(l.publishProblems); track problem) { <li>{{ problem | translate }}</li> }
              </ul>
            </section>
          }
        </div>
      </div>

      @if (asking()) {
        <app-reason-dialog
          [title]="l.hiddenAt ? 'LISTING.CHANGE_REASON' : 'LISTING.HIDE_TITLE'"
          [text]="l.hiddenAt ? 'LISTING.CHANGE_REASON_TEXT' : 'LISTING.HIDE_TEXT'"
          [action]="l.hiddenAt ? 'LISTING.CHANGE_REASON' : 'LISTING.HIDE'"
          [hint]="products() ? 'LISTING.ARTISAN_READS' : 'LISTING.GUIDE_READS'"
          [needsReason]="true"
          [danger]="!l.hiddenAt"
          [error]="refused()"
          [busy]="busy()"
          (confirm)="hide($event)"
          (cancel)="asking.set(false)"
        />
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="LISTING.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class ListingPage {
  protected readonly access = inject(Access);
  private readonly listings = inject(ListingsService);
  private readonly toasts = inject(Toasts);

  readonly kind = input.required<ListingKind>();
  readonly id = input.required<string>();

  protected readonly res = rxResource({
    params: () => ({ kind: this.kind(), id: this.id() }),
    stream: ({ params }) => this.listings.get(params.kind, params.id),
  });
  protected readonly item = linkedSignal<StaffListing | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  protected readonly products = computed(() => this.kind() === 'products');
  protected readonly asProduct = computed<StaffProduct | null>(() => {
    const l = this.item();
    return l && isProduct(l) ? l : null;
  });
  protected readonly asExperience = computed<StaffExperience | null>(() => {
    const l = this.item();
    return l && !isProduct(l) ? l : null;
  });
  protected readonly owner = computed(() => {
    const l = this.item();
    return l ? listingOwner(l) : null;
  });
  protected readonly ownerNotShown = computed(() => {
    const l = this.item();
    return !!l && !l.deletedAt && l.status === 'PUBLISHED' && !(isProduct(l) ? l.artisanEnabled : l.guideListed);
  });

  /** The photo shown large: the one chosen, or the cover. */
  protected readonly photo = linkedSignal<string, string | null>({ source: this.id, computation: () => null });
  protected readonly shown = computed(() => {
    const images = this.item()?.images ?? [];
    return images.find((i) => i.id === this.photo()) ?? images.find((i) => i.cover) ?? images[0] ?? null;
  });

  protected readonly asking = signal(false);
  protected readonly busy = signal(false);
  protected readonly problemKeys = problemKeys;
  protected readonly refused = signal<Message>('');
  protected readonly nameOf = listingName;
  protected readonly fullName = fullName;
  protected readonly teamView = TEAM_VIEW;

  protected ask(): void {
    this.refused.set('');
    this.asking.set(true);
  }

  protected hide(reason: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    const changing = !!this.item()?.hiddenAt;
    this.listings.hide(this.kind(), this.id(), reason).subscribe({
      next: (l) => this.done(l, changing ? 'LISTING.REASON_CHANGED' : 'LISTING.HIDDEN_OK'),
      error: (e: unknown) => {
        const wrong = fieldErrors(e)['reason'];
        if (wrong) {
          this.busy.set(false);
          this.refused.set(wrong);
        } else this.failed(e);
      },
    });
  }

  protected unhide(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.listings.unhide(this.kind(), this.id()).subscribe({
      next: (l) => this.done(l, l.onMarketplace ? 'LISTING.SHOWN_OK' : 'LISTING.SHOWN_NOT_VISIBLE'),
      error: (e: unknown) => this.failed(e),
    });
  }

  private done(l: StaffListing, message: string): void {
    this.busy.set(false);
    this.asking.set(false);
    this.item.set(l);
    this.toasts.success(message);
  }

  /**
   * A conflict means it was deleted, or changed at the same moment (an edit, a sale): it is read
   * again. Deleted: the page says so. Otherwise the dialog stays open with the reason, to try again.
   */
  private failed(e: unknown): void {
    if (ApiError.from(e).code !== 'CONFLICT') {
      this.busy.set(false);
      this.asking.set(false);
      this.toasts.error(errorKey(e));
      this.res.reload();
      return;
    }
    this.listings.get(this.kind(), this.id()).subscribe({
      next: (l) => {
        this.busy.set(false);
        this.item.set(l);
        if (l.deletedAt) {
          this.asking.set(false);
          this.toasts.error('LISTING.DELETED_MEANWHILE');
        } else if (this.asking()) this.refused.set('LISTING.CHANGED_MEANWHILE');
        else this.toasts.error('LISTING.CHANGED_MEANWHILE');
      },
      error: (again: unknown) => {
        this.busy.set(false);
        this.asking.set(false);
        this.toasts.error(errorKey(again));
      },
    });
  }
}
