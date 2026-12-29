import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { InterestGroup } from '@core/models/community';
import { CommunityService } from '@core/services/community.service';
import { Photo } from '@shared/ui/photo';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';

/** What the API takes. */
const MAX_BYTES = 10 * 1024 * 1024;

const REFUSED: Record<string, string> = {
  UPLOAD_NOT_AN_IMAGE: 'GROUP.COVER_NOT_IMAGE',
  UPLOAD_IMAGE_UNREADABLE: 'GROUP.COVER_UNREADABLE',
  UPLOAD_IMAGE_TOO_MANY_PIXELS: 'GROUP.COVER_TOO_MANY_PIXELS',
  UPLOAD_TOO_LARGE: 'GROUP.COVER_TOO_LARGE',
  UPLOAD_BUSY: 'GROUP.COVER_BUSY',
};

/** The cover photo of a group: sent on its own, apart from the form, and seen on the site at once. */
@Component({
  selector: 'app-group-cover',
  imports: [TranslatePipe, Photo, ReasonDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card block' },
  template: `
    <h2 class="section-title">{{ 'GROUP.COVER' | translate }}</h2>
    <app-photo class="mt-3 aspect-video rounded-lg" [url]="group().cover?.page?.url ?? null" [photo]="group().cover" [alt]="'GROUP.COVER' | translate" [first]="true" sizes="(min-width: 1024px) 33vw, 100vw" />
    @if (!group().cover) { <p class="hint">{{ 'GROUP.NO_COVER' | translate }}</p> }
    @if (canEdit()) {
      <div class="mt-3 flex flex-wrap gap-2">
        <label class="btn-secondary cursor-pointer focus-within:ring-2 focus-within:ring-ring" [class.opacity-50]="busy()">
          {{ (busy() ? 'GROUP.COVER_SENDING' : group().cover ? 'GROUP.COVER_REPLACE' : 'GROUP.COVER_ADD') | translate }}
          <input id="cover" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" aria-describedby="cover-hint" [disabled]="busy()" (change)="send($event)" />
        </label>
        @if (group().cover) { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="removing.set(true)">{{ 'GROUP.COVER_REMOVE' | translate }}</button> }
      </div>
      <p id="cover-hint" class="hint">{{ 'GROUP.COVER_HINT' | translate }}</p>
      @if (refused()) { <p class="field-error" role="alert">{{ refused() | translate }}</p> }
    }
    @if (removing()) {
      <app-reason-dialog title="GROUP.COVER_REMOVE_TITLE" text="GROUP.COVER_REMOVE_TEXT" action="GROUP.COVER_REMOVE" [danger]="true" [busy]="busy()" (confirm)="remove()" (cancel)="removing.set(false)" />
    }
  `,
})
export class GroupCover {
  private readonly community = inject(CommunityService);
  private readonly toasts = inject(Toasts);

  readonly group = input.required<InterestGroup>();
  readonly canEdit = input.required<boolean>();
  readonly changed = output<InterestGroup>();

  protected readonly busy = signal(false);
  protected readonly removing = signal(false);
  protected readonly refused = signal('');

  protected send(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    // The same file may be chosen again after a refusal.
    field.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) this.refused.set('GROUP.COVER_TOO_LARGE');
    else this.run(this.community.setGroupCover(this.group().id, file), 'GROUP.COVER_SAVED');
  }

  protected remove(): void {
    this.run(this.community.removeGroupCover(this.group().id), 'GROUP.COVER_REMOVED');
  }

  private run(change: Observable<InterestGroup>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    change.subscribe({
      next: (g) => {
        this.busy.set(false);
        this.removing.set(false);
        this.changed.emit(g);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.removing.set(false);
        this.refused.set(errorKey(e, REFUSED));
      },
    });
  }
}
