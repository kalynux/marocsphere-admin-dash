import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { formatDate, formatDateTime, formatDuration, formatMad, formatTime, localeOf } from '../utils/format';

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
  transform(centimes: number | null | undefined): string {
    return formatMad(centimes, this.locale);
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

/** A time of day in Morocco: `{{ r.endAt | clock }}`. */
@Pipe({ name: 'clock', pure: false })
export class ClockPipe extends LocalePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return formatTime(iso, this.locale);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number | null | undefined): string {
    return formatDuration(minutes);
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
    if (!value) return '';
    const key = prefix + value;
    const text = this.translate.instant(key);
    return text && text !== key ? text : value;
  }
}
