import { describe, expect, it } from 'vitest';
import {
  isStopWordsOnlyQuery,
  normalizeCompanyNumber,
  normalizeText,
  tokenize,
} from './normalize';

describe('normalizeText', () => {
  it('lowercases, converts & to and, strips punctuation, expands pvt/ltd, collapses spaces', () => {
    expect(normalizeText('Everline Foods Pvt. Ltd.')).toBe('everline foods private limited');
    expect(normalizeText('A&B   Infra   Pvt Ltd')).toBe('a and b infra private limited');
    expect(normalizeText('  Hello, -- World!  ')).toBe('hello world');
    expect(normalizeText('PvtLtd')).toBe('pvtltd');
  });
});

describe('tokenize & stop words', () => {
  it('detects when the whole query is private and/or limited', () => {
    expect(isStopWordsOnlyQuery(normalizeText('private'))).toBe(true);
    expect(isStopWordsOnlyQuery(normalizeText('Pvt Ltd'))).toBe(true);
    expect(isStopWordsOnlyQuery(normalizeText('limited'))).toBe(true);
    expect(isStopWordsOnlyQuery(normalizeText('Quillon Pvt Ltd'))).toBe(false);
    expect(isStopWordsOnlyQuery(normalizeText(''))).toBe(false);
  });

  it('excludes private and limited unless includeStopWords is true', () => {
    const normalized = normalizeText('Quillon Agro India Pvt Ltd');
    expect(tokenize(normalized, false)).toEqual(['quillon', 'agro', 'india']);
    expect(tokenize(normalized, true)).toEqual([
      'quillon',
      'agro',
      'india',
      'private',
      'limited',
    ]);
  });
});

describe('normalizeCompanyNumber', () => {
  it('removes spaces and hyphens and uppercases', () => {
    expect(normalizeCompanyNumber('u91543 wb 1991 ptc 100411')).toBe('U91543WB1991PTC100411');
    expect(normalizeCompanyNumber('u91543-wb-1991-ptc-100411')).toBe('U91543WB1991PTC100411');
  });
});
