import {
  addressLines,
  formatDate,
  formatDateTime,
  formatDuration,
  formatMad,
  fromCentimes,
  fullName,
  localeOf,
  numberOrNull,
  splitList,
  textOrNull,
  toCentimes,
} from './format';

const spaces = (s: string) => s.replace(/\s/g, ' ');

describe('localeOf', () => {
  it('maps each interface language to its locale, French by default', () => {
    expect(localeOf('en')).toBe('en-GB');
    expect(localeOf('ar')).toBe('ar-MA');
    expect(localeOf('fr')).toBe('fr-FR');
    expect(localeOf(undefined)).toBe('fr-FR');
  });
});

describe('toCentimes', () => {
  it('reads what a staff member types', () => {
    expect(toCentimes('450')).toBe(45000);
    expect(toCentimes('450,5')).toBe(45050);
    expect(toCentimes(' 1 200.75 ')).toBe(120075);
    expect(toCentimes(12)).toBe(1200);
    expect(toCentimes('0.1')).toBe(10);
  });

  it('refuses what is not an amount', () => {
    expect(toCentimes('')).toBeNull();
    expect(toCentimes('-5')).toBeNull();
    expect(toCentimes('4.505')).toBeNull();
    expect(toCentimes('abc')).toBeNull();
    expect(toCentimes(null)).toBeNull();
  });
});

describe('fromCentimes', () => {
  it('gives the text of an amount field', () => {
    expect(fromCentimes(45000)).toBe('450');
    expect(fromCentimes(45050)).toBe('450.50');
    expect(fromCentimes(5)).toBe('0.05');
    expect(fromCentimes(null)).toBe('');
  });

  it('round-trips with toCentimes', () => {
    for (const c of [0, 5, 99, 100, 45050, 123456]) expect(toCentimes(fromCentimes(c))).toBe(c);
  });
});

describe('formatMad', () => {
  it('shows centimes as MAD, decimals only when needed', () => {
    expect(spaces(formatMad(45050))).toBe('450,50 MAD');
    expect(spaces(formatMad(1234500))).toBe('12 345 MAD');
    expect(formatMad(45000, 'en-GB')).toBe('450 MAD');
    expect(formatMad(null)).toBe('');
  });
});

describe('dates and times', () => {
  it('shows a time in the zone given', () => {
    expect(formatDateTime('2027-01-10T09:30:00Z', 'fr-FR', 'UTC')).toContain('09:30');
    expect(formatDateTime('2027-01-10T09:30:00Z', 'fr-FR', 'Asia/Tokyo')).toContain('18:30');
  });

  it('keeps a plain date on its day whatever the zone', () => {
    expect(formatDate('2027-03-01', 'en-GB', 'Pacific/Kiritimati')).toContain('1 Mar');
    expect(formatDate('2027-03-01', 'en-GB', 'Pacific/Pago_Pago')).toContain('1 Mar');
  });

  it('returns nothing for a missing or broken value', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDate('not a date')).toBe('');
  });
});

describe('small helpers', () => {
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(90)).toBe('1 h 30');
    expect(formatDuration(65)).toBe('1 h 05');
    expect(formatDuration(0)).toBe('');
  });

  it('joins names and reads fields', () => {
    expect(fullName('Amina', null)).toBe('Amina');
    expect(splitList('argile,  émail\n\n bois ,')).toEqual(['argile', 'émail', 'bois']);
    expect(numberOrNull('')).toBeNull();
    expect(numberOrNull('12.5')).toBe(12.5);
    expect(numberOrNull('x')).toBeNull();
    expect(textOrNull('  ')).toBeNull();
    expect(textOrNull(' a ')).toBe('a');
  });
});

describe('addressLines', () => {
  it('leaves out what is missing', () => {
    expect(addressLines({ fullName: null, line1: '3 Derb Jdid', line2: '', postalCode: null, city: 'Safi', countryCode: 'MA', phone: '+212600000000' })).toEqual(['3 Derb Jdid', 'Safi, MA', '+212600000000']);
  });
});
