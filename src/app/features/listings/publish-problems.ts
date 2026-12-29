/** The API's sentences for what is missing to publish a listing (`publishProblems`), as our own texts. */
const KEYS: Record<string, string> = {
  'Enable the sale, the workshop, or both': 'PUBLISH_PROBLEM.NO_OPTION',
  'Give the HS code to ship the product abroad': 'PUBLISH_PROBLEM.HS_CODE',
  'Describe the product for customs, in English, to ship it abroad': 'PUBLISH_PROBLEM.CUSTOMS_DESCRIPTION',
  'Give the main material, in English, to ship the product abroad': 'PUBLISH_PROBLEM.CUSTOMS_MATERIAL',
  'Say in which city the experience takes place': 'PUBLISH_PROBLEM.CITY',
  'Say where the group meets': 'PUBLISH_PROBLEM.MEETING_POINT',
  'Set the duration': 'PUBLISH_PROBLEM.DURATION',
  'Set the maximum number of participants': 'PUBLISH_PROBLEM.MAX_PARTICIPANTS',
  'Set the price per person': 'PUBLISH_PROBLEM.PRICE_PER_PERSON',
};

/** The keys to translate. A sentence we do not know yet is kept: in English, it still says what is missing. */
export function problemKeys(sentences: string[]): string[] {
  return sentences.map((s) => KEYS[s] ?? s);
}
