import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Texts } from '@core/models/community';
import { formatDate, formatDateTime, formatDuration, formatMad, formatWait, localeOf } from '../utils/format';
import { Message, messageText } from '../utils/message';
import { systemReasonKey } from '../utils/system-reason';

// Impure: they follow the interface language, which can change while a page is open.

abstract class LocalePipe {
  private readonly translate = inject(TranslateService);
  protected get locale(): string {
    return localeOf(this.translate.getCurrentLang());
  }
}

/** Centimes as MAD: `{{ 45000 | mad }}` → `450 MAD`. */
@Pipe({ name: 'mad', pure: false })
export class MadPipe extends LocalePipe implements PipeTransform {
  transform(centimes: number | null | undefined, currency?: string): string {
    return formatMad(centimes, this.locale, currency);
  }
}

/** A quantity, at most two decimals: `{{ 1850.5 | num }}` → `1 850,5`. */
@Pipe({ name: 'num', pure: false })
export class NumPipe extends LocalePipe implements PipeTransform {
  transform(value: number): string {
    return new Intl.NumberFormat(this.locale, { maximumFractionDigits: 2 }).format(value);
  }
}

/** A date and time in Morocco: `{{ r.startAt | when }}`. */
@Pipe({ name: 'when', pure: false })
export class WhenPipe extends LocalePipe implements PipeTransform {
  transform(iso: string | null | undefined, zone?: string): string {
    return formatDateTime(iso, this.locale, zone || undefined);
  }
}

/** A day: `{{ e.createdAt | day }}`, `{{ '2027-01-14' | day }}`. */
@Pipe({ name: 'day', pure: false })
export class DayPipe extends LocalePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return formatDate(iso, this.locale);
  }
}

/** Seconds to wait, in words: `{{ 230 | wait }}` → `4 minutes`. */
@Pipe({ name: 'wait', pure: false })
export class WaitPipe extends LocalePipe implements PipeTransform {
  transform(seconds: number): string {
    return formatWait(seconds, this.locale);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number | null | undefined): string {
    return formatDuration(minutes);
  }
}

/** A text staff wrote for the public site, in the interface language: `{{ g.name | local }}`. */
@Pipe({ name: 'local', pure: false })
export class LocalPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  transform(texts: Texts): string {
    return this.translate.getCurrentLang() === 'en' ? texts.en : texts.fr;
  }
}

/** A message with its values, in the interface language: `{{ errors()['city'] | say }}`. */
@Pipe({ name: 'say', pure: false })
export class SayPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  transform(message: Message | null | undefined): string {
    return messageText(message, this.translate);
  }
}

/** A reason, translated when the API wrote it and as it is when a person did: `{{ o.cancellationReason | reason }}`. */
@Pipe({ name: 'reason', pure: false })
export class ReasonPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  transform(reason: string): string {
    const key = systemReasonKey(reason);
    return key ? (this.translate.instant(key) as string) : reason;
  }
}

/**
 * A value from the API shown in the interface language when a translation exists, as it is
 * otherwise: `{{ item | label: 'PRICE_ITEM.' }}`. For lists whose values must be sent back unchanged.
 */
@Pipe({ name: 'label', pure: false })
export class LabelPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  transform(value: string | null | undefined, prefix: string): string {
    return value ? labelOf(this.translate, prefix, value) : '';
  }
}

export function labelOf(translate: TranslateService, prefix: string, value: string): string {
  const key = prefix + value;
  const text = translate.instant(key);
  return text && text !== key ? text : value;
}
