import type { CompanyStatus } from '../types/company';

export interface UrlSearchState {
  readonly q: string;
  readonly state: string;
  readonly status: CompanyStatus | '';
}

/**
 * Read q, state, and status query parameters from window.location.search.
 */
export function readUrlSearchState(
  search: string,
  validStates: readonly string[],
  validStatuses: readonly CompanyStatus[],
): UrlSearchState {
  const params = new URLSearchParams(search);
  const q = params.get('q') ?? '';
  const rawState = params.get('state') ?? '';
  const rawStatus = params.get('status') ?? '';

  const state = validStates.includes(rawState) ? rawState : '';
  const status = validStatuses.find((s) => s === rawStatus) ?? '';

  return { q, state, status };
}

/**
 * Sync q, state, and status to the URL without adding browser history entries.
 */
export function writeUrlSearchState(next: UrlSearchState): void {
  const params = new URLSearchParams();
  if (next.q.trim().length > 0) {
    params.set('q', next.q);
  }
  if (next.state.length > 0) {
    params.set('state', next.state);
  }
  if (next.status.length > 0) {
    params.set('status', next.status);
  }

  const queryString = params.toString();
  const nextUrl =
    queryString.length > 0
      ? `${window.location.pathname}?${queryString}`
      : window.location.pathname;

  window.history.replaceState(null, '', nextUrl);
}
