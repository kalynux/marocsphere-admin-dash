import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { nationalityOf, textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';

/** Name, phone, nationality and the language of the emails and notifications. The email has its own form. */
@Component({
  selector: 'app-account-form',
  imports: [FormsModule, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card max-w-2xl space-y-4" (ngSubmit)="save()">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="first">{{ 'ACCOUNT.FIRST_NAME' | translate }}</label>
          <input id="first" name="first" class="input" maxlength="80" autocomplete="given-name" [(ngModel)]="form.firstName" />
          @if (err('firstName')) { <p class="field-error">{{ err('firstName') | say }}</p> }
        </div>
        <div>
          <label class="label" for="last">{{ 'ACCOUNT.LAST_NAME' | translate }}</label>
          <input id="last" name="last" class="input" maxlength="80" autocomplete="family-name" [(ngModel)]="form.lastName" />
          @if (err('lastName')) { <p class="field-error">{{ err('lastName') | say }}</p> }
        </div>
        <div>
          <label class="label" for="phone">{{ 'ACCOUNT.PHONE' | translate }}</label>
          <input id="phone" name="phone" type="tel" class="input" maxlength="30" autocomplete="tel" [(ngModel)]="form.phone" />
          @if (err('phone')) { <p class="field-error">{{ err('phone') | say }}</p> }
        </div>
        <div>
          <label class="label" for="nat">{{ 'ACCOUNT.NATIONALITY' | translate }}</label>
          <input id="nat" name="nat" class="input" maxlength="80" [(ngModel)]="form.nationality" placeholder="MA" />
          <p class="hint">{{ 'ACCOUNT.NATIONALITY_HINT' | translate }}</p>
          @if (err('nationality')) { <p class="field-error">{{ err('nationality') | say }}</p> }
        </div>
        <div>
          <label class="label" for="lang">{{ 'ACCOUNT.LANGUAGE' | translate }}</label>
          <select id="lang" name="lang" class="input" [(ngModel)]="form.preferredLanguage">
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
            <option value="es">Español</option>
          </select>
          <p class="hint">{{ 'ACCOUNT.LANGUAGE_HINT' | translate }}</p>
        </div>
      </div>
      <div class="flex justify-end">
        <button type="submit" class="btn-primary" [disabled]="saving() || !form.firstName.trim() || !form.lastName.trim()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
      </div>
    </form>
  `,
})
export class AccountForm {
  private readonly session = inject(Session);
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  private readonly user = this.session.user();
  protected form = {
    firstName: this.user?.firstName ?? '',
    lastName: this.user?.lastName ?? '',
    phone: this.user?.phone ?? '',
    nationality: this.user?.nationality ?? '',
    preferredLanguage: this.user?.preferredLanguage ?? 'fr',
  };
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.errors.set({});
    this.account
      .update({
        firstName: this.form.firstName.trim(),
        lastName: this.form.lastName.trim(),
        phone: textOrNull(this.form.phone),
        nationality: nationalityOf(this.form.nationality),
        preferredLanguage: this.form.preferredLanguage,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toasts.success('COMMON.SAVED');
        },
        error: (e: unknown) => {
          this.saving.set(false);
          this.errors.set(fieldErrors(e));
          this.toasts.error(errorKey(e));
        },
      });
  }
}
