import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ManagedAccount } from '@core/models/account';
import { AccountsService } from '@core/services/accounts.service';
import { DayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';

/**
 * What staff should know about someone's address: confirmed or not (`confirmable`: clients,
 * artisans and guides), and the warning when the mail server refused it. Those who may edit the
 * account confirm it by hand, or have mails sent to it again.
 */
@Component({
  selector: 'app-account-email',
  imports: [TranslatePipe, DayPipe, ReasonDialog, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let a = account();
    @if (a.emailUndeliverableAt) {
      <div class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
        <p class="break-words font-semibold">{{ 'ACCOUNT_EMAIL.UNDELIVERABLE' | translate: { email: a.email, at: (a.emailUndeliverableAt | when) } }}</p>
        <p class="mt-1">{{ (a.emailUndeliverableReason === 'ADDRESS_REFUSED' ? 'ACCOUNT_EMAIL.ADDRESS_REFUSED' : 'ACCOUNT_EMAIL.OTHER_REASON') | translate }}</p>
        @if (editable()) { <button type="button" class="btn-ghost mt-2" [disabled]="busy()" (click)="sendAgain()">{{ 'ACCOUNT_EMAIL.SEND_AGAIN' | translate }}</button> }
      </div>
    }
    @if (confirmable()) {
      <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        @if (a.emailVerifiedAt) {
          <span class="text-muted-foreground">{{ 'ACCOUNT_EMAIL.CONFIRMED' | translate: { date: (a.emailVerifiedAt | day) } }}</span>
        } @else {
          <span class="font-medium text-amber-900">{{ 'ACCOUNT_EMAIL.NOT_CONFIRMED' | translate }}</span>
          @if (editable()) { <button type="button" class="font-semibold text-primary hover:underline" (click)="asking.set(true)">{{ 'ACCOUNT_EMAIL.CONFIRM' | translate }}</button> }
        }
      </p>
    }
    @if (asking()) {
      <app-reason-dialog title="ACCOUNT_EMAIL.CONFIRM_TITLE" text="ACCOUNT_EMAIL.CONFIRM_TEXT" [params]="{ email: a.email }" action="ACCOUNT_EMAIL.CONFIRM" [busy]="busy()" (confirm)="confirm()" (cancel)="asking.set(false)" />
    }
  `,
})
export class AccountEmail {
  private readonly accounts = inject(AccountsService);
  private readonly toasts = inject(Toasts);

  readonly account = input.required<ManagedAccount>();
  /** Whether the member may edit this account. */
  readonly editable = input(false);
  readonly confirmable = input(false);
  readonly changed = output<ManagedAccount>();
  /** The API refused: the account shown is old (closed meanwhile). */
  readonly stale = output<void>();

  protected readonly asking = signal(false);
  protected readonly busy = signal(false);

  protected confirm(): void {
    this.run(this.accounts.confirmEmail(this.account().userId), 'ACCOUNT_EMAIL.CONFIRMED_OK');
  }

  protected sendAgain(): void {
    this.run(this.accounts.sendMailsAgain(this.account().userId), 'ACCOUNT_EMAIL.SEND_AGAIN_OK');
  }

  private run(request: Observable<ManagedAccount>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (account) => {
        this.busy.set(false);
        this.asking.set(false);
        this.toasts.success(done);
        this.changed.emit(account);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.asking.set(false);
        this.toasts.error(errorKey(e));
        this.stale.emit();
      },
    });
  }
}
