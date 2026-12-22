import { describe, expect, it } from 'vitest';
import { damerauLevenshtein } from './editDistance';
import { isCompanyNumberQuery, matchCompanyNumber } from './numberMode';

describe('damerauLevenshtein', () => {
  it('counts insert, delete, substitute, and adjacent swap as 1 edit', () => {
    expect(damerauLevenshtein('abc', 'abc')).toBe(0);
    expect(damerauLevenshtein('abc', 'ab')).toBe(1);
    expect(damerauLevenshtein('abc', 'abcd')).toBe(1);
    expect(damerauLevenshtein('abc', 'axc')).toBe(1);
    expect(damerauLevenshtein('abc', 'acb')).toBe(1);
    expect(damerauLevenshtein('U91543WB1991PTC100441', 'U91543WB1991PTC100411')).toBe(1);
    expect(damerauLevenshtein('U91543WB1991PTC100411', 'U91543WB1991PTC100141')).toBe(1);
  });
});

describe('isCompanyNumberQuery', () => {
  it('triggers on U plus a digit or exactly 6 digits', () => {
    expect(isCompanyNumberQuery('U91543WB1991PTC100411')).toBe(true);
    expect(isCompanyNumberQuery('U9')).toBe(true);
    expect(isCompanyNumberQuery('100411')).toBe(true);
    expect(isCompanyNumberQuery('10041')).toBe(false);
    expect(isCompanyNumberQuery('1004112')).toBe(false);
    expect(isCompanyNumberQuery('UNITED')).toBe(false);
    expect(isCompanyNumberQuery('L91543WB1991PTC100411')).toBe(false);
  });
});

describe('matchCompanyNumber', () => {
  const target = 'U91543WB1991PTC100411';

  it('matches exact (tier 1)', () => {
    expect(matchCompanyNumber('U91543WB1991PTC100411', target)).toEqual({
      tier: 1,
      approximate: false,
      highlightRanges: [[0, 21]],
    });
  });

  it('matches prefix (tier 2)', () => {
    expect(matchCompanyNumber('U91543WB', target)).toEqual({
      tier: 2,
      approximate: false,
      highlightRanges: [[0, 8]],
    });
  });

  it('matches last 6 digits (tier 3)', () => {
    expect(matchCompanyNumber('100411', target)).toEqual({
      tier: 3,
      approximate: false,
      highlightRanges: [[15, 21]],
    });
    expect(matchCompanyNumber('999999', target)).toBeNull();
  });

  it('matches 19 to 23 chars within Damerau-Levenshtein distance 2 (tier 4, approximate)', () => {
    expect(matchCompanyNumber('U91543WB1991PTC100441', target)).toEqual({
      tier: 4,
      approximate: true,
      highlightRanges: [[0, 21]],
    });
    expect(matchCompanyNumber('U91543WB1991PTC1004', target)).toEqual({
      tier: 2,
      approximate: false,
      highlightRanges: [[0, 19]],
    });
    expect(matchCompanyNumber('U91543WB1991PTC100499', target)).toEqual({
      tier: 4,
      approximate: true,
      highlightRanges: [[0, 21]],
    });
    expect(matchCompanyNumber('U91543WB1991PTC100999', target)).toBeNull();
    expect(matchCompanyNumber('U91543WB1991PTC100', target)).toEqual({
      tier: 2,
      approximate: false,
      highlightRanges: [[0, 18]],
    });
    expect(matchCompanyNumber('U91543WB1991PTC999', target)).toBeNull();
  });
});
