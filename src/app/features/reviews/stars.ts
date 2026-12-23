import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A rating as five stars, with the number for screen readers. */
@Component({
  selector: 'app-stars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="whitespace-nowrap text-amber-500" [attr.aria-label]="rating() + '/5'" role="img">{{ stars() }}</span>`,
})
export class Stars {
  readonly rating = input.required<number>();
  protected readonly stars = computed(() => '★'.repeat(Math.round(this.rating())) + '☆'.repeat(5 - Math.round(this.rating())));
}
