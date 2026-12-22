export type CompanyStatus =
  | 'Active'
  | 'Strike Off'
  | 'Amalgamated'
  | 'Under Liquidation';

export interface Company {
  companyNumber: string;
  name: string;
  oldName: string;
  state: string;
  incorporated: string;
  status: CompanyStatus;
  paidUpCapitalInr: number;
}

export interface CsvLoadResult {
  companies: Company[];
  states: string[];
  statuses: CompanyStatus[];
  skippedRows: number;
}
