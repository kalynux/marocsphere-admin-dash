import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ListingImage } from '@core/models/listing';
import { Photo } from './photo';

/** The photos of a product, an experience or a post: one large and whole, the others to choose from. */
@Component({
  selector: 'app-gallery',
  imports: [TranslatePipe, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card block' },
  template: `
    <h2 class="section-title">{{ 'LISTING.PHOTOS' | translate }}</h2>
    @if (shown(); as s) {
      <app-photo class="mt-3 h-72 rounded-lg sm:h-96" [url]="s.url" [photo]="s.sizes" [alt]="name()" [first]="true" [whole]="true" sizes="(min-width: 1024px) 50vw, 100vw" />
    }
    @if (images().length > 1) {
      <div class="mt-3 flex flex-wrap gap-2">
        @for (i of images(); track i.id) {
          <button type="button" class="rounded-lg border-2" [class]="i.id === shown()!.id ? 'border-primary' : 'border-transparent'" [attr.aria-pressed]="i.id === shown()!.id" [attr.aria-label]="'LISTING.PHOTO' | translate: { n: $index + 1 }" (click)="chosen.set(i.id)">
            <app-photo class="h-14 w-14 rounded-md" [url]="i.url" [photo]="i.sizes" sizes="56px" />
          </button>
        }
      </div>
    }
  `,
})
export class Gallery {
  readonly images = input.required<ListingImage[]>();
  /** What the photos show, for a screen reader. */
  readonly name = input.required<string>();

  private readonly first = computed(() => (this.images().find((i) => i.cover) ?? this.images()[0])?.id ?? null);
  /** The photo shown large: the one chosen, or the cover; it starts again with other photos. */
  protected readonly chosen = linkedSignal(() => this.first());
  protected readonly shown = computed(() => this.images().find((i) => i.id === this.chosen()) ?? this.images()[0] ?? null);
}
