import { damerauLevenshtein } from './editDistance';

export type NumberMatchTier = 1 | 2 | 3 | 4;

export interface NumberMatch {
  tier: NumberMatchTier;
  approximate: boolean;
  highlightRanges: ReadonlyArray<readonly [number, number]>;
}

const U_DIGIT_RE = /^U\d/;
const SIX_DIGITS_RE = /^\d{6}$/;

/**
 * Determine whether a normalised company-number query should trigger company number mode.
 */
export function isCompanyNumberQuery(normalizedNumber: string): boolean {
  return U_DIGIT_RE.test(normalizedNumber) || SIX_DIGITS_RE.test(normalizedNumber);
}

/**
 * Match a normalised company-number query against a 21-character company number.
 * Tiers: 1 exact, 2 prefix, 3 last 6 digits, 4 Damerau-Levenshtein <= 2 (19..23 chars).
 */
export function matchCompanyNumber(
  queryNumber: string,
  companyNumber: string,
): NumberMatch | null {
  if (queryNumber.length === 0) {
    return null;
  }

  if (queryNumber === companyNumber) {
    return {
      tier: 1,
      approximate: false,
      highlightRanges: [[0, companyNumber.length]],
    };
  }

  if (companyNumber.startsWith(queryNumber)) {
    return {
      tier: 2,
      approximate: false,
      highlightRanges: [[0, queryNumber.length]],
    };
  }

  if (SIX_DIGITS_RE.test(queryNumber) && companyNumber.slice(-6) === queryNumber) {
    return {
      tier: 3,
      approximate: false,
      highlightRanges: [[Math.max(0, companyNumber.length - 6), companyNumber.length]],
    };
  }

  if (
    queryNumber.length >= 19 &&
    queryNumber.length <= 23 &&
    damerauLevenshtein(queryNumber, companyNumber) <= 2
  ) {
    return {
      tier: 4,
      approximate: true,
      highlightRanges: [[0, companyNumber.length]],
    };
  }

  return null;
}
