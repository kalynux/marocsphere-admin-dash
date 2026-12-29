import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { AdminReview } from '@core/models/admin';
import { ModerationService } from '@core/services/moderation.service';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { Stars } from './stars';

/** One review of an artisan or a guide. Staff hide it with a reason its author reads, or show it again. */
@Component({
  selector: 'app-review-card',
  imports: [RouterLink, TranslatePipe, WhenPipe, ReasonDialog, Stars],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = review();
    <article class="card">
      <div class="flex flex-wrap items-start justify-between gap-3" [class.opacity-70]="r.hiddenAt">
        <div class="min-w-0">
          <p class="flex flex-wrap items-center gap-2">
            <app-stars [rating]="r.rating" />
            @if (access.can('ACCOUNTS_VIEW')) {
              <a class="font-semibold hover:text-primary" [routerLink]="['/accounts', r.target.type === 'GUIDE' ? 'guides' : 'artisans', r.target.id]">{{ r.target.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
            } @else {
              <span class="font-semibold">{{ r.target.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span>
            }
            <span class="text-xs text-muted-foreground">{{ 'ROLES.' + r.target.type | translate }}</span>
          </p>
          <p class="mt-1 break-words text-xs text-muted-foreground">
            {{ 'REVIEWS.BY' | translate: { name: r.author?.name || ('COMMON.CLOSED_ACCOUNT' | translate), at: (r.createdAt | when) } }}
            @if (r.author && access.can('ACCOUNTS_VIEW')) { · <a class="hover:text-primary hover:underline" [routerLink]="['/accounts', 'clients', r.author.clientId]">{{ r.author.email || ('COMMON.OPEN_ACCOUNT' | translate) }}</a> }
          </p>
        </div>
        @if (access.can('REVIEWS_MODERATE')) {
          <div class="flex flex-wrap gap-2">
            @if (r.hiddenAt) {
              <button type="button" class="btn-ghost" (click)="hiding.set(true)">{{ 'LISTING.CHANGE_REASON' | translate }}</button>
              <button type="button" class="btn-secondary" [disabled]="busy()" (click)="unhide()">{{ 'REVIEWS.UNHIDE' | translate }}</button>
            } @else {
              <button type="button" class="btn-secondary" (click)="hiding.set(true)">{{ 'REVIEWS.HIDE' | translate }}</button>
            }
          </div>
        }
      </div>
      @if (r.comment) { <p class="mt-3 whitespace-pre-line break-words text-sm">{{ r.comment }}</p> }
      @if (r.hiddenAt) {
        <p class="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{{ 'REVIEWS.HIDDEN_ON' | translate: { at: (r.hiddenAt | when) } }}{{ r.hiddenReason ? ' — ' + r.hiddenReason : '' }}</p>
      }
    </article>
    @if (hiding()) {
      <app-reason-dialog title="REVIEWS.HIDE_TITLE" text="REVIEWS.HIDE_TEXT" action="REVIEWS.HIDE" hint="REVIEWS.AUTHOR_READS" [needsReason]="true" [busy]="busy()" (confirm)="hide($event)" (cancel)="hiding.set(false)" />
    }
  `,
})
export class ReviewCard {
  protected readonly access = inject(Access);
  private readonly moderation = inject(ModerationService);
  private readonly toasts = inject(Toasts);

  readonly review = input.required<AdminReview>();
  readonly changed = output<AdminReview>();
  /** The API refused: what is shown may be old (its author may have deleted it). */
  readonly stale = output<void>();

  protected readonly hiding = signal(false);
  protected readonly busy = signal(false);

  protected hide(reason: string): void {
    this.run(this.moderation.hide(this.review().id, reason), 'REVIEWS.HIDDEN_OK');
  }

  protected unhide(): void {
    this.run(this.moderation.unhide(this.review().id), 'REVIEWS.UNHIDDEN_OK');
  }

  private run(request: ReturnType<ModerationService['unhide']>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.hiding.set(false);
        this.toasts.success(done);
        this.changed.emit(updated);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.hiding.set(false);
        this.toasts.error(errorKey(e));
        this.stale.emit();
      },
    });
  }
}
