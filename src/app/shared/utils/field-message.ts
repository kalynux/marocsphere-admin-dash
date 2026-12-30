import { Message } from './message';

/** What an API sentence looks like, and our key for it; the named groups become the text's values. */
export type SentencePattern = [RegExp, string];

/** The first pattern a sentence follows, as our own text. */
export function matchSentence(patterns: SentencePattern[], sentence: string): Message | null {
  for (const [pattern, key] of patterns) {
    const found = pattern.exec(sentence);
    if (found) return found.groups ? { key, params: { ...found.groups } } : key;
  }
  return null;
}

/** The API's English sentences for a wrong field (`details.fields`), read here in order. */
const FIELDS: SentencePattern[] = [
  [/^At most (?<centimes>\d+) can be refunded$/, 'FIELD.REFUND_MAX'],
  [/^Say why/, 'FIELD.REASON'],
  [/\bis required\b/, 'FIELD.REQUIRED'],
  [/^slug is made of/, 'FIELD.SLUG'],
  [/^phone is not a phone number$/, 'FIELD.PHONE'],
  [/^website starts with/, 'FIELD.WEBSITE'],
  [/^The point must be in Morocco$/, 'FIELD.POINT'],
  [/^foundedYear is (?:1900 or later|not a year)$/, 'FIELD.YEAR'],
  [/^[Ee]mail is not valid$/, 'FIELD.EMAIL'],
  [/^No (?:cooperative|DMC) with this id$/, 'FIELD.GONE'],
  [/^Not one of GET |^Not an item of this category$/, 'FIELD.NOT_IN_LIST'],
  [/must contain letters$/, 'FIELD.LETTERS'],
  [/at most (?<max>\d+) bytes/, 'FIELD.BYTES_MAX'],
  [/(?<min>\d+) to (?<max>\d+) characters/, 'FIELD.LENGTH_RANGE'],
  [/at most (?<max>\d+) characters/i, 'FIELD.LENGTH_MAX'],
  [/at least (?<min>\d+) characters/, 'FIELD.LENGTH_MIN'],
  [/is too long$/, 'FIELD.TOO_LONG'],
  [/cannot be negative$/, 'FIELD.NOT_NEGATIVE'],
  [/in Morocco \(MA\)$/, 'FIELD.MOROCCO'],
  [/2-letter ISO code/, 'FIELD.COUNTRY'],
  [/must be a tag like/, 'FIELD.LANGUAGE'],
  [/^to (?:is|must) not (?:be )?before from$/, 'PRICING.ORDER_INVALID'],
  [/^At most 36 months/, 'PRICING.LENGTH_INVALID'],
  [/\d+ centimes$/, 'PRICING.REFERENCE_INVALID'],
  [/is yyyy-MM$/, 'FIELD.MONTH'],
  [/at most (?<max>\d+) MAD$/, 'FIELD.AMOUNT_MAX'],
  [/(?:is|between) (?<min>-?\d+) (?:to|and) (?<max>\d+)$/, 'FIELD.RANGE'],
  [/at most (?<max>\d+)/i, 'FIELD.MAX'],
];

/** One of those sentences in our own words. One we do not know is kept: in English, it still says what is wrong. */
export function fieldMessage(sentence: string): Message {
  return matchSentence(FIELDS, sentence) ?? sentence;
}
