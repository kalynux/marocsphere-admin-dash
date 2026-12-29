import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from './icon';
import { Toasts } from './toast';

/** Copies a value (a RIB, a reference): typing it again is how transfers go wrong. Nothing is kept. */
@Component({
  selector: 'app-copy',
  imports: [TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="ms-1 rounded p-1 align-middle text-muted-foreground hover:text-foreground" [title]="'COMMON.COPY' | translate" [attr.aria-label]="('COMMON.COPY' | translate) + ' : ' + (label() | translate)" (click)="copy()">
      <app-icon name="copy" [size]="16" />
    </button>
  `,
})
export class CopyButton {
  private readonly toasts = inject(Toasts);

  readonly value = input.required<string>();
  /** What is copied, for a screen reader (a translation key). */
  readonly label = input.required<string>();

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.value());
      this.toasts.success('COMMON.COPIED');
    } catch {
      // The browser refused: the text is on the page and can be selected.
      this.toasts.error('COMMON.COPY_FAILED');
    }
  }
}
