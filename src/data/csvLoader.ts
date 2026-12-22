import Papa from 'papaparse';
import type { Company, CompanyStatus, CsvLoadResult } from '../types/company';

const VALID_STATUSES: readonly CompanyStatus[] = [
  'Active',
  'Strike Off',
  'Amalgamated',
  'Under Liquidation',
];

const STATUS_SET = new Set<string>(VALID_STATUSES);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const INT_RE = /^\d+$/;

function isValidStatus(value: string): value is CompanyStatus {
  return STATUS_SET.has(value);
}

interface RawCompanyRow {
  company_number?: string;
  name?: string;
  old_name?: string;
  state?: string;
  incorporated?: string;
  status?: string;
  paid_up_capital_inr?: string;
}

/**
 * Parse raw CSV text into validated Company records, skipping and logging malformed rows.
 */
export function parseCompaniesCsv(csvText: string): CsvLoadResult {
  const parsed = Papa.parse<RawCompanyRow>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
  });

  if (parsed.errors.length > 0) {
    for (const err of parsed.errors) {
      console.warn(`CSV parse warning at row ${String(err.row ?? 'unknown')}: ${err.message}`);
    }
  }

  const companies: Company[] = [];
  const stateSet = new Set<string>();
  const statusSet = new Set<CompanyStatus>();
  let skippedRows = 0;

  parsed.data.forEach((row, index) => {
    const companyNumber = (row.company_number ?? '').trim();
    const name = (row.name ?? '').trim();
    const oldName = (row.old_name ?? '').trim();
    const state = (row.state ?? '').trim();
    const incorporated = (row.incorporated ?? '').trim();
    const statusRaw = (row.status ?? '').trim();
    const capitalRaw = (row.paid_up_capital_inr ?? '').trim();

    if (
      companyNumber.length !== 21 ||
      name.length === 0 ||
      state.length === 0 ||
      !DATE_RE.test(incorporated) ||
      !isValidStatus(statusRaw) ||
      !INT_RE.test(capitalRaw)
    ) {
      skippedRows += 1;
      console.warn(`Skipping malformed CSV row ${String(index + 1)}:`, row);
      return;
    }

    const paidUpCapitalInr = Number(capitalRaw);
    if (!Number.isSafeInteger(paidUpCapitalInr)) {
      skippedRows += 1;
      console.warn(`Skipping row ${String(index + 1)} with invalid capital:`, row);
      return;
    }

    companies.push({
      companyNumber,
      name,
      oldName,
      state,
      incorporated,
      status: statusRaw,
      paidUpCapitalInr,
    });

    stateSet.add(state);
    statusSet.add(statusRaw);
  });

  const states = Array.from(stateSet).sort((a, b) => a.localeCompare(b));
  const statuses = VALID_STATUSES.filter((status) => statusSet.has(status));

  return {
    companies,
    states,
    statuses,
    skippedRows,
  };
}

/**
 * Fetch and parse the companies CSV from the public folder.
 */
export async function loadCompaniesCsv(url = '/companies.csv'): Promise<CsvLoadResult> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url}: ${String(response.status)} ${response.statusText}`);
  }
  const csvText = await response.text();
  return parseCompaniesCsv(csvText);
}
