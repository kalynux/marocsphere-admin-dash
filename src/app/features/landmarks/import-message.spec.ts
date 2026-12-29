import { importProblems } from './import-message';

/** The sentences as the API writes them (LandmarkCsv, and the import of LandmarkService). */
describe('importProblems', () => {
  it.each([
    ['The file is empty: the first line must name the columns', 'LANDMARKS.CSV_EMPTY'],
    ['The file has a header but no landmark', 'LANDMARKS.CSV_NO_LINE'],
    ['Missing columns: latitude, longitude', { key: 'LANDMARKS.CSV_COLUMNS', params: { columns: 'latitude, longitude' } }],
    ['At most 5000 landmarks per file: split it', { key: 'LANDMARKS.CSV_TOO_MANY', params: { max: '5000' } }],
    ['Same name and zone as line 4', { key: 'LANDMARKS.CSV_TWICE', params: { line: '4' } }],
  ])('about the file or the whole line: %s', (sentence, message) => expect(importProblems(sentence)).toEqual([{ message }]));

  it.each([
    ['category: "CASTLE" is not one of [MOSQUE, MADRASA]', 'category', 'LANDMARKS.CSV_NOT_ONE_OF', { value: 'CASTLE', list: 'MOSQUE, MADRASA' }],
    ['latitude: "a; b" is not a number', 'latitude', 'LANDMARKS.CSV_NOT_NUMBER', { value: 'a; b' }],
    ['entry_price_mad: "1.234" has more than 2 decimals', 'entry_price_mad', 'LANDMARKS.CSV_DECIMALS', { value: '1.234' }],
    ['entry_price_mad: "free" is not an amount in MAD', 'entry_price_mad', 'LANDMARKS.CSV_NOT_AMOUNT', { value: 'free' }],
    ['unesco: "maybe" is not true or false', 'unesco', 'LANDMARKS.CSV_NOT_BOOLEAN', { value: 'maybe' }],
  ])('about a value that cannot be read: %s', (sentence, column, key, params) => {
    expect(importProblems(sentence)).toEqual([{ column, message: { key, params } }]);
  });

  it('about several fields, each under the name of its column', () => {
    expect(importProblems('entryFee cannot be negative; latitude is -90 to 90; name is required')).toEqual([
      { column: 'entry_price_mad', message: 'FIELD.NOT_NEGATIVE' },
      { column: 'latitude', message: { key: 'FIELD.RANGE', params: { min: '-90', max: '90' } } },
      { column: 'name', message: 'FIELD.REQUIRED' },
    ]);
  });

  it('keeps a sentence it does not know', () => {
    expect(importProblems('Something new: with a detail')).toEqual([{ message: 'Something new: with a detail' }]);
  });
});
