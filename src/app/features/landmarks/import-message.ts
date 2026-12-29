import { SentencePattern, fieldMessage, matchSentence } from '@shared/utils/field-message';
import { Message } from '@shared/utils/message';

/** What is wrong on a line of an imported file: in which column when the API says it, and why. */
export interface ImportProblem {
  column?: string;
  message: Message;
}

/** The names of the request's fields that are not the file's column names. */
const COLUMNS: Record<string, string> = {
  entryFee: 'entry_price_mad',
  historicalPeriod: 'historical_period',
  architecturalNotes: 'architectural_notes',
  intangibleHeritage: 'intangible_heritage',
};

const LINES: SentencePattern[] = [
  [/^The file is empty/, 'LANDMARKS.CSV_EMPTY'],
  [/^The file has a header but no landmark$/, 'LANDMARKS.CSV_NO_LINE'],
  [/^Missing columns: (?<columns>.+)$/, 'LANDMARKS.CSV_COLUMNS'],
  [/^At most (?<max>\d+) landmarks per file/, 'LANDMARKS.CSV_TOO_MANY'],
  [/^Same name and zone as line (?<line>\d+)$/, 'LANDMARKS.CSV_TWICE'],
];

/** `latitude: "north" is not a number`: a value of the file that cannot be read. */
const VALUES: SentencePattern[] = [
  [/^"(?<value>.*)" is not one of \[(?<list>.+)\]$/s, 'LANDMARKS.CSV_NOT_ONE_OF'],
  [/^"(?<value>.*)" is not a number$/s, 'LANDMARKS.CSV_NOT_NUMBER'],
  [/^"(?<value>.*)" has more than 2 decimals$/s, 'LANDMARKS.CSV_DECIMALS'],
  [/^"(?<value>.*)" is not an amount in MAD$/s, 'LANDMARKS.CSV_NOT_AMOUNT'],
  [/^"(?<value>.*)" is not true or false$/s, 'LANDMARKS.CSV_NOT_BOOLEAN'],
];

/**
 * The API's sentence for a line, in our own words: several wrong fields come joined by "; ".
 * What we do not know is kept as it is.
 */
export function importProblems(sentence: string): ImportProblem[] {
  const line = matchSentence(LINES, sentence);
  if (line) return [{ message: line }];
  const colon = sentence.indexOf(': ');
  const value = matchSentence(VALUES, sentence.slice(colon + 2));
  if (value) return [{ column: sentence.slice(0, colon), message: value }];
  return sentence.split('; ').map((part) => {
    const message = fieldMessage(part);
    const field = part.slice(0, part.indexOf(' '));
    return message === part ? { message } : { column: COLUMNS[field] ?? field, message };
  });
}
