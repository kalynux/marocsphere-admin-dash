import { fieldMessage } from './field-message';

/** The sentences as the API writes them (its request records and services), for the forms of this app. */
describe('fieldMessage', () => {
  it.each([
    ['First name is required', 'FIELD.REQUIRED'],
    ['latitude is required', 'FIELD.REQUIRED'],
    ['from is required (yyyy-MM)', 'FIELD.REQUIRED'],
    ['The name in Arabic is required', 'FIELD.REQUIRED'],
    ['slug is made of small letters, digits and single hyphens', 'FIELD.SLUG'],
    ['Email is not valid', 'FIELD.EMAIL'],
    ['Address line 1 is too long', 'FIELD.TOO_LONG'],
    ['Say why: the client reads it', 'FIELD.REASON'],
    ['Say why: the artisan or guide reads it', 'FIELD.REASON'],
    ['Say why: the author reads it', 'FIELD.REASON'],
    ['No cooperative with this id', 'FIELD.GONE'],
    ['No DMC with this id', 'FIELD.GONE'],
    ['Name must contain letters', 'FIELD.LETTERS'],
    ['Cooperative name must contain letters', 'FIELD.LETTERS'],
    ['Years of experience cannot be negative', 'FIELD.NOT_NEGATIVE'],
    ['entryFee cannot be negative', 'FIELD.NOT_NEGATIVE'],
    ['The pick-up address must be in Morocco (MA)', 'FIELD.MOROCCO'],
    ['Country must be a 2-letter ISO code, like MA or FR', 'FIELD.COUNTRY'],
    ['Language must be a tag like fr, en or ar', 'FIELD.LANGUAGE'],
    ['Not one of GET /api/admin/pricing/cities', 'FIELD.NOT_IN_LIST'],
    ['Not an item of this category', 'FIELD.NOT_IN_LIST'],
    ['from is yyyy-MM', 'FIELD.MONTH'],
    ['to is not before from', 'PRICING.ORDER_INVALID'],
    ['to must not be before from', 'PRICING.ORDER_INVALID'],
    ['At most 36 months', 'PRICING.LENGTH_INVALID'],
    ['At most 36 months at once', 'PRICING.LENGTH_INVALID'],
    ['referencePrice is 1 to 100000000 centimes', 'PRICING.REFERENCE_INVALID'],
  ])('%s', (sentence, key) => expect(fieldMessage(sentence)).toBe(key));

  it.each([
    ['At most 45000 can be refunded', 'FIELD.REFUND_MAX', { centimes: '45000' }],
    ['Password must be 8 to 72 characters', 'FIELD.LENGTH_RANGE', { min: '8', max: '72' }],
    ['Password must be at most 72 bytes', 'FIELD.BYTES_MAX', { max: '72' }],
    ['A staff password is at least 12 characters', 'FIELD.LENGTH_MIN', { min: '12' }],
    ['reason must be at most 500 characters', 'FIELD.LENGTH_MAX', { max: '500' }],
    ['reason has at most 500 characters', 'FIELD.LENGTH_MAX', { max: '500' }],
    ['At most 60 characters', 'FIELD.LENGTH_MAX', { max: '60' }],
    ['zone is at most 80 characters', 'FIELD.LENGTH_MAX', { max: '80' }],
    ['entryFee is at most 100000 MAD', 'FIELD.AMOUNT_MAX', { max: '100000' }],
    ['latitude is -90 to 90', 'FIELD.RANGE', { min: '-90', max: '90' }],
    ['Score is 0 to 5', 'FIELD.RANGE', { min: '0', max: '5' }],
    ['from must be between 2000 and 2100', 'FIELD.RANGE', { min: '2000', max: '2100' }],
    ['Years of experience is at most 80', 'FIELD.MAX', { max: '80' }],
    ['At most 10 languages', 'FIELD.MAX', { max: '10' }],
  ])('%s', (sentence, key, params) => expect(fieldMessage(sentence)).toEqual({ key, params }));

  it('keeps a sentence it does not know', () => {
    expect(fieldMessage('Something nobody wrote yet.')).toBe('Something nobody wrote yet.');
  });
});
