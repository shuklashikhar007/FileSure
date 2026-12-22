import { describe, expect, it } from 'vitest';
import {
  formatIncorporationDate,
  formatIndianCapital,
  splitByRanges,
} from './format';

describe('formatIncorporationDate', () => {
  it('formats YYYY-MM-DD as D Mon YYYY', () => {
    expect(formatIncorporationDate('1991-10-04')).toBe('4 Oct 1991');
    expect(formatIncorporationDate('1988-03-18')).toBe('18 Mar 1988');
    expect(formatIncorporationDate('2020-01-09')).toBe('9 Jan 2020');
  });
});

describe('formatIndianCapital', () => {
  it('formats crores and lakhs cleanly', () => {
    expect(formatIndianCapital(47400000)).toBe('₹4.74 crore');
    expect(formatIndianCapital(1500000)).toBe('₹15 lakh');
    expect(formatIndianCapital(300000)).toBe('₹3 lakh');
    expect(formatIndianCapital(10000000)).toBe('₹1 crore');
    expect(formatIndianCapital(15000000)).toBe('₹1.5 crore');
    expect(formatIndianCapital(50000)).toBe('₹50,000');
  });
});

describe('splitByRanges', () => {
  it('splits text into highlighted and non-highlighted segments', () => {
    expect(splitByRanges('Quillon Agro India', [[0, 7], [8, 12]])).toEqual([
      { text: 'Quillon', highlighted: true },
      { text: ' ', highlighted: false },
      { text: 'Agro', highlighted: true },
      { text: ' India', highlighted: false },
    ]);
  });

  it('returns single unhighlighted segment when ranges is empty', () => {
    expect(splitByRanges('Quillon', [])).toEqual([
      { text: 'Quillon', highlighted: false },
    ]);
  });
});
