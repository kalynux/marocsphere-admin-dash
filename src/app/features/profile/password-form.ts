import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { STAFF_PASSWORD_MIN } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';

/** Changing the password signs out every other browser; this one stays signed in. */
@Component({
  selector: 'app-password-form',
  imports: [FormsModule, TranslatePipe, WaitNotice, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card max-w-md space-y-4" (ngSubmit)="save()">
      <p class="text-sm text-muted-foreground">{{ 'PASSWORD.HINT' | translate }}</p>
      <div>
        <label class="label" for="current">{{ 'PASSWORD.CURRENT' | translate }}</label>
        <input id="current" name="current" type="password" class="input" autocomplete="current-password" [(ngModel)]="current" />
        @if (wrong()) { <p class="field-error" role="alert">{{ 'ERRORS.WRONG_PASSWORD' | translate }}</p> }
      </div>
      <div>
        <label class="label" for="next">{{ 'PASSWORD.NEW' | translate }}</label>
        <input id="next" name="next" type="password" class="input" autocomplete="new-password" maxlength="72" [(ngModel)]="next" />
        <p class="hint">{{ 'PASSWORD.RULE' | translate: { min } }}</p>
        @if (errors()['newPassword']) { <p class="field-error">{{ errors()['newPassword'] | say }}</p> }
      </div>
      <div>
        <label class="label" for="again">{{ 'PASSWORD.AGAIN' | translate }}</label>
        <input id="again" name="again" type="password" class="input" autocomplete="new-password" [(ngModel)]="again" />
        @if (again && again !== next) { <p class="field-error">{{ 'PASSWORD.MISMATCH' | translate }}</p> }
      </div>
      <app-wait-notice [seconds]="cooldown.left()" />
      <div class="flex justify-end">
        <button type="submit" class="btn-primary" [disabled]="saving() || cooldown.left() > 0 || !current || next.length < min || next !== again">{{ (saving() ? 'COMMON.SAVING' : 'PASSWORD.SUBMIT') | translate }}</button>
      </div>
    </form>
  `,
})
export class PasswordForm {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected current = '';
  protected next = '';
  protected again = '';
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly wrong = signal(false);
  protected readonly min = STAFF_PASSWORD_MIN;
  protected readonly cooldown = new Cooldown();

  protected save(): void {
    if (this.saving() || this.cooldown.left() > 0 || this.next.length < this.min || this.next !== this.again) return;
    this.saving.set(true);
    this.wrong.set(false);
    this.errors.set({});
    this.account.changePassword(this.current, this.next).subscribe({
      next: () => {
        this.saving.set(false);
        this.current = this.next = this.again = '';
        this.toasts.success('PASSWORD.CHANGED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.current = '';
        this.errors.set(fieldErrors(e));
        if (this.cooldown.startFrom(e)) return;
        if (ApiError.from(e).code === 'AUTH_WRONG_PASSWORD') this.wrong.set(true);
        else this.toasts.error(errorKey(e));
      },
    });
  }
}
