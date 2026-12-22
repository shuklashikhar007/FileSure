const STOP_WORDS = new Set(['private', 'limited']);

/**
 * Normalise a company name or search query according to spec 4.1:
 * lowercase, & -> and, punctuation -> spaces, pvt -> private, ltd -> limited, collapse spaces.
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Return true if the normalised text is non-empty and consists solely of "private" / "limited".
 */
export function isStopWordsOnlyQuery(normalized: string): boolean {
  if (normalized.length === 0) {
    return false;
  }
  const words = normalized.split(' ');
  return words.every((word) => STOP_WORDS.has(word));
}

/**
 * Split normalised text into words, optionally keeping "private" and "limited".
 */
export function tokenize(normalized: string, includeStopWords: boolean): string[] {
  if (normalized.length === 0) {
    return [];
  }
  const words = normalized.split(' ');
  if (includeStopWords) {
    return words;
  }
  return words.filter((word) => !STOP_WORDS.has(word));
}

/**
 * Normalise a company number query by removing spaces and hyphens and uppercasing.
 */
export function normalizeCompanyNumber(input: string): string {
  return input.replace(/[-\s]+/g, '').toUpperCase();
}
