import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompaniesCsv } from '../data/csvLoader';
import { buildSearchIndex, searchCompanies } from './searchCompanies';

const csvPath = resolve(process.cwd(), 'public/companies.csv');
const { companies } = parseCompaniesCsv(readFileSync(csvPath, 'utf-8'));
const index = buildSearchIndex(companies);

describe('Search performance (Section 8)', () => {
  it('completes keystroke searches in well under 50ms across 600 companies', () => {
    const queries = [
      'quillon agro',
      'sahyadria helthcare',
      'bluepek infra',
      'harbourly trading',
      'U91543WB1991PTC100441',
      '100411',
      'zzzz qwerty',
      'a'.repeat(100),
    ];

    for (const query of queries) {
      const start = performance.now();
      searchCompanies(index, { query });
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(50);
    }
  });
});
