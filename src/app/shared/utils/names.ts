/** Names of languages and countries in the interface language, from their codes. */

export function languageName(code: string | null | undefined, lang: string): string {
  return displayName(code, lang, 'language');
}

export function countryName(code: string | null | undefined, lang: string): string {
  return displayName(code, lang, 'region');
}

function displayName(code: string | null | undefined, lang: string, type: 'language' | 'region'): string {
  if (!code) return '';
  try {
    return new Intl.DisplayNames([lang || 'fr'], { type }).of(type === 'region' ? code.toUpperCase() : code) ?? code;
  } catch {
    return code;
  }
}
