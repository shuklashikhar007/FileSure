import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompaniesCsv } from '../data/csvLoader';
import { buildSearchIndex, searchCompanies } from './searchCompanies';

const csvPath = resolve(process.cwd(), 'public/companies.csv');
const { companies } = parseCompaniesCsv(readFileSync(csvPath, 'utf-8'));
const index = buildSearchIndex(companies);

describe('Section 9 acceptance tests', () => {
  it('finds Quillon Agro India first for exact company number', () => {
    const res = searchCompanies(index, { query: 'U91543WB1991PTC100411' });
    expect(res.results[0]?.company.companyNumber).toBe('U91543WB1991PTC100411');
    expect(res.results[0]?.company.name).toBe('Quillon Agro India Private Limited');
    expect(res.results[0]?.matchedOn).toBe('number');
    expect(res.results[0]?.approximate).toBe(false);
  });

  it('finds Quillon Agro India first for spaced lowercase company number', () => {
    const res = searchCompanies(index, { query: 'u91543 wb 1991 ptc 100411' });
    expect(res.results[0]?.company.companyNumber).toBe('U91543WB1991PTC100411');
    expect(res.results[0]?.matchedOn).toBe('number');
    expect(res.results[0]?.approximate).toBe(false);
  });

  it('finds Quillon Agro India first for last 6 digits', () => {
    const res = searchCompanies(index, { query: '100411' });
    expect(res.results[0]?.company.companyNumber).toBe('U91543WB1991PTC100411');
    expect(res.results[0]?.matchedOn).toBe('number');
    expect(res.results[0]?.approximate).toBe(false);
  });

  it('finds Quillon Agro India for typo company number and marks it approximate', () => {
    const res = searchCompanies(index, { query: 'U91543WB1991PTC100441' });
    expect(res.results[0]?.company.companyNumber).toBe('U91543WB1991PTC100411');
    expect(res.results[0]?.matchedOn).toBe('number');
    expect(res.results[0]?.approximate).toBe(true);
  });

  it('finds Quillon Agro India first for "everline foods" matched on old name', () => {
    const res = searchCompanies(index, { query: 'everline foods' });
    expect(res.results[0]?.company.companyNumber).toBe('U91543WB1991PTC100411');
    expect(res.results[0]?.matchedOn).toBe('oldName');
    expect(res.results[0]?.approximate).toBe(false);
  });

  it('includes U91543WB1991PTC100411 for "quilon agro"', () => {
    const res = searchCompanies(index, { query: 'quilon agro' });
    const numbers = res.results.map((r) => r.company.companyNumber);
    expect(numbers).toContain('U91543WB1991PTC100411');
  });

  it('includes U26441RJ1988PLC100137 for "bluepek infra"', () => {
    const res = searchCompanies(index, { query: 'bluepek infra' });
    const numbers = res.results.map((r) => r.company.companyNumber);
    expect(numbers).toContain('U26441RJ1988PLC100137');
  });

  it('ranks U23118KA1990PLC114796 first and includes U98736TG2000PTC157129 via old name for "harbourly trading"', () => {
    const res = searchCompanies(index, { query: 'harbourly trading' });
    expect(res.results[0]?.company.companyNumber).toBe('U23118KA1990PLC114796');
    expect(res.results[0]?.matchedOn).toBe('name');

    const oldNameMatch = res.results.find(
      (r) => r.company.companyNumber === 'U98736TG2000PTC157129',
    );
    expect(oldNameMatch).toBeDefined();
    expect(oldNameMatch?.matchedOn).toBe('oldName');
  });

  it('includes Sahyadriya Healthcare companies for "sahyadria helthcare"', () => {
    const res = searchCompanies(index, { query: 'sahyadria helthcare' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.some((r) => r.company.name.includes('Sahyadriya Healthcare'))).toBe(true);
    expect(res.allApproximate).toBe(true);
  });

  it('finds U10578RJ2006PTC147813 and U42931RJ2008PTC175761 for "manthan logistics" + Rajasthan', () => {
    const res = searchCompanies(index, {
      query: 'manthan logistics',
      state: 'Rajasthan',
    });
    const numbers = res.results.map((r) => r.company.companyNumber);
    expect(numbers).toContain('U10578RJ2006PTC147813');
    expect(numbers).toContain('U42931RJ2008PTC175761');
    expect(res.results.every((r) => r.company.state === 'Rajasthan')).toBe(true);
  });

  it('reports hidden-by-filters when "everline foods" is filtered to Kerala', () => {
    const res = searchCompanies(index, {
      query: 'everline foods',
      state: 'Kerala',
    });
    expect(res.results).toHaveLength(0);
    expect(res.totalUnfilteredMatches).toBeGreaterThan(0);
  });

  it('returns empty results and 0 unfiltered matches for "zzzz qwerty"', () => {
    const res = searchCompanies(index, { query: 'zzzz qwerty' });
    expect(res.results).toHaveLength(0);
    expect(res.totalUnfilteredMatches).toBe(0);
  });

  it('handles 500-character input without throwing', () => {
    const longQuery = 'a'.repeat(500);
    const res = searchCompanies(index, { query: longQuery });
    expect(res.results).toHaveLength(0);
  });
});

describe('Name scoring, filters, and ranking rules', () => {
  it('matches "blue peak" to Bluepeak companies via space-removed comparison', () => {
    const res = searchCompanies(index, { query: 'blue peak' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.some((r) => r.company.name.startsWith('Bluepeak'))).toBe(true);
  });

  it('lists matching companies alphabetically when filters are set with no query', () => {
    const res = searchCompanies(index, { query: '', state: 'Kerala', status: 'Active' });
    expect(res.results.length).toBeGreaterThan(1);
    for (let i = 1; i < res.results.length; i++) {
      const prev = res.results[i - 1]?.company.name ?? '';
      const curr = res.results[i]?.company.name ?? '';
      expect(prev.localeCompare(curr)).toBeLessThanOrEqual(0);
    }
  });

  it('treats "private" and "limited" as ordinary words when they are the whole query', () => {
    const res = searchCompanies(index, { query: 'limited' });
    expect(res.results.length).toBeGreaterThan(0);
  });

  it('produces valid highlight ranges on matched text', () => {
    const res = searchCompanies(index, { query: 'quillon agro' });
    const first = res.results[0];
    expect(first).toBeDefined();
    expect(first?.matchedOn).toBe('name');
    expect(first?.highlightRanges.length).toBeGreaterThan(0);
    if (first) {
      const highlighted = first.highlightRanges.map(([start, end]) =>
        first.company.name.slice(start, end).toLowerCase(),
      );
      expect(highlighted).toContain('quillon');
      expect(highlighted).toContain('agro');
    }
  });
});
