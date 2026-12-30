import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FACT_KINDS, Passport, PassportRequest } from '@core/models/passport';
import { PassportsService } from '@core/services/passports.service';
import { SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';

export const PASSPORT_ERRORS: Record<string, string> = {
  PASSPORT_INCOMPLETE: 'PASSPORTS.ERROR_INCOMPLETE',
  NOT_FOUND: 'PASSPORTS.ERROR_PRODUCT',
};

/** The sheet filled in with the artisan: what they say, and what the team saw. */
@Component({
  selector: 'app-passport-form',
  imports: [FormsModule, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="space-y-6" (ngSubmit)="submit()">
      <section class="card space-y-4">
        <div>
          <label class="label" for="name">{{ 'PASSPORTS.NAME' | translate }}</label>
          <input id="name" name="name" class="input" maxlength="80" required dir="auto" [(ngModel)]="name" />
          @if (err('name')) { <p class="field-error">{{ err('name') | say }}</p> }
        </div>
        <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="unique" [(ngModel)]="uniquePiece" /> {{ 'PASSPORTS.UNIQUE' | translate }}</label>
      </section>

      <section class="card">
        <h2 class="section-title">{{ 'PASSPORTS.FACTS' | translate }}</h2>
        <p class="hint">{{ 'PASSPORTS.FACTS_HINT' | translate }}</p>
        @for (f of facts; track f.kind) {
          <fieldset class="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-4">
            <legend class="sr-only">{{ 'PASSPORT_FACT.' + f.kind | translate }}</legend>
            <div class="sm:col-span-2">
              <label class="label" [for]="'value-' + f.kind">{{ 'PASSPORT_FACT.' + f.kind | translate }}</label>
              <input [id]="'value-' + f.kind" [name]="'value-' + f.kind" class="input" maxlength="200" dir="auto" [ngModel]="f.value" (ngModelChange)="write(f, $event)" />
            </div>
            <div>
              <label class="label" [for]="'declared-' + f.kind">{{ 'PASSPORTS.DECLARED_ON' | translate }}</label>
              <input [id]="'declared-' + f.kind" [name]="'declared-' + f.kind" class="input" type="date" [max]="today" [required]="!!f.value.trim()" [(ngModel)]="f.declaredOn" />
            </div>
            <div>
              <label class="label" [for]="'verified-' + f.kind">{{ 'PASSPORTS.VERIFIED_ON' | translate }}</label>
              <input [id]="'verified-' + f.kind" [name]="'verified-' + f.kind" class="input" type="date" [max]="today" [(ngModel)]="f.verifiedOn" />
            </div>
          </fieldset>
        }
        @if (factsError()) { <p class="field-error">{{ factsError() | say }}</p> }
        <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'PASSPORTS.NEVER' | translate }}</p>
      </section>

      <section class="card space-y-4">
        <div>
          <label class="label" for="words">{{ 'PASSPORTS.WORDS' | translate }}</label>
          <textarea id="words" name="words" class="input" rows="3" maxlength="500" dir="auto" [(ngModel)]="words"></textarea>
          @if (err('words')) { <p class="field-error">{{ err('words') | say }}</p> }
        </div>
        <div>
          <label class="label" for="agreed">{{ 'PASSPORTS.AGREED_ON' | translate }}</label>
          <input id="agreed" name="agreed" class="input sm:w-56" type="date" [max]="today" [(ngModel)]="nameAgreedOn" />
          <p class="hint">{{ 'PASSPORTS.AGREED_HINT' | translate }}</p>
          @if (err('nameAgreedOn')) { <p class="field-error">{{ err('nameAgreedOn') | say }}</p> }
        </div>
      </section>
      <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'COMMON.SAVE' | translate }}</button>
    </form>
  `,
})
export class PassportForm implements OnInit {
  private readonly passports = inject(PassportsService);
  private readonly toasts = inject(Toasts);

  readonly passport = input<Passport | null>(null);
  /** The product of a new one. */
  readonly productId = input('');
  readonly saved = output<Passport>();

  protected readonly today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca' }).format(new Date());
  protected name = '';
  protected uniquePiece = false;
  protected words = '';
  protected nameAgreedOn = '';
  protected facts = FACT_KINDS.map((kind) => ({ kind, value: '', declaredOn: '', verifiedOn: '', was: '' }));
  private readonly errors = signal<Record<string, Message>>({});
  protected readonly saving = signal(false);

  ngOnInit(): void {
    const p = this.passport();
    if (!p) return;
    this.name = p.name;
    this.uniquePiece = p.uniquePiece;
    this.words = p.words ?? '';
    this.nameAgreedOn = p.nameAgreedOn ?? '';
    this.facts = FACT_KINDS.map((kind) => {
      const f = p.facts.find((one) => one.kind === kind);
      return { kind, value: f?.value ?? '', declaredOn: f?.declaredOn ?? '', verifiedOn: f?.verifiedOn ?? '', was: f?.value ?? '' };
    });
  }

  /** Other words are no longer what the team saw. */
  protected write(fact: (typeof this.facts)[number], value: string): void {
    fact.value = value;
    if (fact.was && value.trim() !== fact.was) fact.verifiedOn = '';
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected factsError(): Message {
    return Object.entries(this.errors()).find(([path]) => path.startsWith('facts'))?.[1] ?? '';
  }

  protected submit(): void {
    if (this.saving()) return;
    const facts = this.facts.filter((f) => f.value.trim());
    if (facts.some((f) => !f.declaredOn)) {
      this.errors.set({ facts: 'PASSPORTS.DECLARED_MISSING' });
      return;
    }
    const body: PassportRequest = {
      name: this.name.trim(),
      uniquePiece: this.uniquePiece,
      facts: facts.map((f) => ({ kind: f.kind, value: f.value.trim(), declaredOn: f.declaredOn, verifiedOn: f.verifiedOn || null })),
      words: textOrNull(this.words),
      nameAgreedOn: this.nameAgreedOn || null,
    };
    const p = this.passport();
    this.saving.set(true);
    this.errors.set({});
    (p ? this.passports.update(p.id, body) : this.passports.create(this.productId(), body)).subscribe({
      next: (done) => {
        this.saving.set(false);
        this.toasts.success('COMMON.SAVED');
        this.saved.emit(done);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errors.set(Object.fromEntries(Object.entries(fieldErrors(err)).map(([path, message]) => [path.replace(/^passport\./, ''), message])));
        this.toasts.error(errorKey(err, PASSPORT_ERRORS));
      },
    });
  }
}
