import { TranslateService } from '@ngx-translate/core';
import { formatMad, localeOf } from './format';

/** A text for the screen: a translation key, with its values when it has some. */
export type Message = string | { key: string; params: Record<string, unknown> };

/**
 * The words of a message in the interface language; a text that is no key is shown as it is.
 * An amount given as `centimes` reaches the text as `{{amount}}`.
 */
export function messageText(message: Message | null | undefined, translate: TranslateService): string {
  if (!message) return '';
  if (typeof message === 'string') return translate.instant(message) as string;
  const { centimes, ...params } = message.params;
  if (centimes !== undefined) params['amount'] = formatMad(Number(centimes), localeOf(translate.getCurrentLang()));
  return translate.instant(message.key, params) as string;
}
