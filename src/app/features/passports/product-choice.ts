import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ListingRow, listingName, listingOwner } from '@core/models/listing';
import { ListingsService } from '@core/services/listings.service';
import { Icon } from '@shared/ui/icon';
import { StateView } from '@shared/ui/state';
import { errorKey } from '@shared/utils/errors';
import { fullName } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';

/** The product a new passport tells about: a passport always belongs to one. */
@Component({
  selector: 'app-product-choice',
  imports: [FormsModule, TranslatePipe, Icon, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card max-w-2xl">
      <h2 class="section-title">{{ 'PASSPORTS.WHICH_PRODUCT' | translate }}</h2>
      <form class="mt-3 flex gap-2" role="search" (ngSubmit)="q.set(text.trim())">
        <input id="product-search" name="q" class="input" maxlength="100" [placeholder]="'LISTINGS.SEARCH' | translate" [attr.aria-label]="'LISTINGS.SEARCH' | translate" [(ngModel)]="text" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
      @if (res.isLoading()) { <app-state kind="loading" /> }
      @else if (res.error()) { <app-state kind="error" [message]="errorKey(res.error())" (retry)="res.reload()" /> }
      @else {
        <ul class="mt-3 divide-y divide-border">
          @for (p of valueOf(res)?.items; track p.id) {
            <li><button type="button" class="w-full rounded px-2 py-3 text-start text-sm hover:bg-muted" (click)="chosen.emit(p.id)">
              <span class="font-semibold text-primary" dir="auto">{{ name(p) }}</span>@if (who(p); as who) { <span class="text-muted-foreground"> · {{ who }}</span> }
            </button></li>
          } @empty { <li><app-state kind="empty" message="LISTINGS.NO_MATCH" /></li> }
        </ul>
      }
    </section>
  `,
})
export class ProductChoice {
  private readonly listings = inject(ListingsService);

  readonly chosen = output<string>();

  protected text = '';
  protected readonly q = signal('');
  protected readonly res = rxResource({ params: () => this.q(), stream: ({ params }) => this.listings.list('products', { q: params || undefined, limit: 20 }) });
  protected readonly name = listingName;
  protected who(p: ListingRow): string {
    const o = listingOwner(p);
    return o ? fullName(o.firstName, o.lastName) : '';
  }
  protected readonly errorKey = errorKey;
  protected readonly valueOf = valueOf;
}
