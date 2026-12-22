import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseCompaniesCsv } from './csvLoader';

describe('parseCompaniesCsv', () => {
  it('parses all 600 rows from public/companies.csv with zero skipped rows', () => {
    const csvPath = resolve(process.cwd(), 'public/companies.csv');
    const csvText = readFileSync(csvPath, 'utf-8');

    const result = parseCompaniesCsv(csvText);

    expect(result.companies).toHaveLength(600);
    expect(result.skippedRows).toBe(0);
    expect(result.states.length).toBeGreaterThan(0);
    expect(result.statuses).toEqual([
      'Active',
      'Strike Off',
      'Amalgamated',
      'Under Liquidation',
    ]);
  });

  it('skips and logs malformed rows', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const csv = [
      'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr',
      'U91543WB1991PTC100411,Quillon Agro India Private Limited,Everline Foods Pvt Ltd,West Bengal,1991-10-04,Active,47400000',
      'BADNUMBER,Broken Corp,,West Bengal,1991-10-04,Active,1000',
      'U91543WB1991PTC100412,Bad Date Corp,,West Bengal,04-10-1991,Active,1000',
      'U91543WB1991PTC100413,Bad Status Corp,,West Bengal,1991-10-04,Dissolved,1000',
      'U91543WB1991PTC100414,Bad Capital Corp,,West Bengal,1991-10-04,Active,abc',
    ].join('\n');

    const result = parseCompaniesCsv(csv);

    expect(result.companies).toHaveLength(1);
    expect(result.skippedRows).toBe(4);
    expect(warnSpy).toHaveBeenCalledTimes(4);

    warnSpy.mockRestore();
  });
});
