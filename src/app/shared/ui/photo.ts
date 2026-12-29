import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { PhotoSizes } from '@core/models/listing';
import { Icon } from './icon';

/**
 * A photo of a product, an experience, a post or a group. The browser gets the widths the API made and takes the
 * smallest one that is sharp enough for `sizes`, the photo's width on the page. Without a photo,
 * or when it fails, a plain picture stands in.
 */
@Component({
  selector: 'app-photo',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block overflow-hidden bg-muted' },
  template: `
    @if (url() && !failed()) {
      <img
        [src]="url()"
        [attr.srcset]="srcset()"
        [attr.sizes]="srcset() ? sizes() : null"
        [attr.width]="photo()?.card?.width"
        [attr.height]="photo()?.card?.height"
        [attr.loading]="first() ? null : 'lazy'"
        [attr.fetchpriority]="first() ? 'high' : null"
        [alt]="alt()"
        class="h-full w-full"
        [class]="whole() ? 'object-contain' : 'object-cover'"
        (error)="failed.set(true)"
      />
    } @else {
      <span class="flex h-full w-full items-center justify-center text-muted-foreground"><app-icon name="image" /></span>
    }
  `,
})
export class Photo {
  /** The address alone (`url`, `coverUrl`); `null` shows the stand-in. */
  readonly url = input.required<string | null>();
  readonly photo = input<PhotoSizes | null>(null);
  /** Empty when the name is written beside it. */
  readonly alt = input('');
  /** How wide it is on the page (`56px`, `(min-width: 1024px) 50vw, 100vw`). */
  readonly sizes = input('100vw');
  /** The photo people wait for: not lazy. */
  readonly first = input(false);
  /** The whole photo, not cropped to its frame. */
  readonly whole = input(false);

  protected readonly failed = linkedSignal<string | null, boolean>({ source: this.url, computation: () => false });
  protected readonly srcset = computed(() => {
    const p = this.photo();
    if (!p) return null;
    const byWidth = new Map([p.full, p.page, p.card].map((s) => [s.width, s.url]));
    return [...byWidth]
      .sort(([a], [b]) => a - b)
      .map(([width, url]) => `${url} ${width}w`)
      .join(', ');
  });
}
