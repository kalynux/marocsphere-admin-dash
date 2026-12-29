import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Address } from '@core/models/account';
import { Message } from '../utils/message';
import { SayPipe } from './pipes';

/** An empty Moroccan address: pick-up addresses and workshop places must be in Morocco. */
export function emptyAddress(): Address {
  return { fullName: '', phone: '', line1: '', line2: null, city: '', postalCode: null, countryCode: 'MA' };
}

/**
 * The fields of a Moroccan address (a pick-up address, a workshop's meeting place). `errors` are
 * the API's field messages; `prefix` is the path the API names them under (`pickupAddress.`).
 */
@Component({
  selector: 'app-address-fields',
  imports: [FormsModule, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label class="label" [for]="id('name')">{{ 'ADDRESS.FULL_NAME' | translate }}</label>
        <input class="input" [id]="id('name')" maxlength="120" [ngModel]="value().fullName" (ngModelChange)="set('fullName', $event)" />
        @if (err('fullName')) { <p class="field-error">{{ err('fullName') | say }}</p> }
      </div>
      <div>
        <label class="label" [for]="id('phone')">{{ 'ADDRESS.PHONE' | translate }}</label>
        <input class="input" [id]="id('phone')" type="tel" maxlength="30" [ngModel]="value().phone" (ngModelChange)="set('phone', $event)" />
        @if (err('phone')) { <p class="field-error">{{ err('phone') | say }}</p> }
      </div>
      <div class="sm:col-span-2">
        <label class="label" [for]="id('line1')">{{ 'ADDRESS.LINE1' | translate }}</label>
        <input class="input" [id]="id('line1')" maxlength="200" [ngModel]="value().line1" (ngModelChange)="set('line1', $event)" />
        @if (err('line1')) { <p class="field-error">{{ err('line1') | say }}</p> }
      </div>
      <div class="sm:col-span-2">
        <label class="label" [for]="id('line2')">{{ 'ADDRESS.LINE2' | translate }}</label>
        <input class="input" [id]="id('line2')" maxlength="200" [ngModel]="value().line2 ?? ''" (ngModelChange)="set('line2', $event || null)" />
      </div>
      <div>
        <label class="label" [for]="id('city')">{{ 'ADDRESS.CITY' | translate }}</label>
        <input class="input" [id]="id('city')" maxlength="80" [ngModel]="value().city" (ngModelChange)="set('city', $event)" />
        @if (err('city')) { <p class="field-error">{{ err('city') | say }}</p> }
      </div>
      <div>
        <label class="label" [for]="id('postal')">{{ 'ADDRESS.POSTAL_CODE' | translate }}</label>
        <input class="input" [id]="id('postal')" maxlength="20" [ngModel]="value().postalCode ?? ''" (ngModelChange)="set('postalCode', $event || null)" />
        @if (err('postalCode')) { <p class="field-error">{{ err('postalCode') | say }}</p> }
      </div>
    </div>
    <p class="hint mt-2">{{ 'ADDRESS.MOROCCO_ONLY' | translate }}</p>
    @if (err('countryCode')) { <p class="field-error">{{ err('countryCode') | say }}</p> }
  `,
})
export class AddressFields {
  readonly value = model.required<Address>();
  readonly prefix = input('');
  readonly errors = input<Record<string, Message>>({});

  protected id(name: string): string {
    return `${this.prefix().replace(/\W/g, '-')}${name}`;
  }

  protected err(field: string): Message {
    return this.errors()[`${this.prefix()}${field}`] ?? '';
  }

  protected set<K extends keyof Address>(key: K, v: Address[K]): void {
    this.value.update((a) => ({ ...a, [key]: v }));
  }
}
