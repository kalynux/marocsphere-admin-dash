import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountService } from '@core/services/account.service';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';

/** Changing the password signs out every other browser; this one stays signed in. */
@Component({
  selector: 'app-password-form',
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card max-w-md space-y-4" (ngSubmit)="save()">
      <p class="text-sm text-muted-foreground">{{ 'PASSWORD.HINT' | translate }}</p>
      <div>
        <label class="label" for="current">{{ 'PASSWORD.CURRENT' | translate }}</label>
        <input id="current" name="current" type="password" class="input" autocomplete="current-password" [(ngModel)]="current" />
      </div>
      <div>
        <label class="label" for="next">{{ 'PASSWORD.NEW' | translate }}</label>
        <input id="next" name="next" type="password" class="input" autocomplete="new-password" minlength="8" maxlength="72" [(ngModel)]="next" />
        <p class="hint">{{ 'PASSWORD.RULE' | translate }}</p>
        @if (errors()['newPassword']) { <p class="field-error">{{ errors()['newPassword'] }}</p> }
      </div>
      <div>
        <label class="label" for="again">{{ 'PASSWORD.AGAIN' | translate }}</label>
        <input id="again" name="again" type="password" class="input" autocomplete="new-password" [(ngModel)]="again" />
        @if (again && again !== next) { <p class="field-error">{{ 'PASSWORD.MISMATCH' | translate }}</p> }
      </div>
      <div class="flex justify-end">
        <button type="submit" class="btn-primary" [disabled]="saving() || !current || next.length < 8 || next !== again">{{ (saving() ? 'COMMON.SAVING' : 'PASSWORD.SUBMIT') | translate }}</button>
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
  protected readonly errors = signal<Record<string, string>>({});

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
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
        this.toasts.error(errorKey(e));
      },
    });
  }
}
