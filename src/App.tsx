import { useCallback, useEffect, useMemo, useState } from 'react';
import { ResultRow } from './components/ResultRow';
import { loadCompaniesCsv } from './data/csvLoader';
import { buildSearchIndex, searchCompanies, type IndexedCompany } from './search/searchCompanies';
import type { CompanyStatus } from './types/company';
import { readUrlSearchState, writeUrlSearchState } from './utils/urlState';

const PAGE_SIZE = 20;
const MAX_QUERY_LENGTH = 100;

const EXAMPLE_QUERIES = [
  { label: 'Harbourly Trading', value: 'Harbourly Trading' },
  { label: 'sahyadria helthcare', value: 'sahyadria helthcare' },
  { label: '100411', value: '100411' },
] as const;

function formatHiddenByFiltersMessage(
  stateFilter: string,
  statusFilter: CompanyStatus | '',
  elsewhereCount: number,
): string {
  const scope =
    stateFilter && statusFilter
      ? `in ${stateFilter} (${statusFilter})`
      : stateFilter
        ? `in ${stateFilter}`
        : `with status ${statusFilter}`;
  return `No matches ${scope}. ${String(elsewhereCount)} elsewhere.`;
}

function truncateEcho(text: string, max = 40): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max)}…`;
}

export function App() {
  const [index, setIndex] = useState<readonly IndexedCompany[]>([]);
  const [states, setStates] = useState<readonly string[]>([]);
  const [statuses, setStatuses] = useState<readonly CompanyStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const [query, setQuery] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH);
  });
  const [queryTruncated, setQueryTruncated] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('q') ?? '').length > MAX_QUERY_LENGTH;
  });
  const [stateFilter, setStateFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('state') ?? '';
  });
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | ''>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('status') ?? '') as CompanyStatus | '';
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const fetchCompanies = useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    return loadCompaniesCsv()
      .then((result) => {
        setIndex(buildSearchIndex(result.companies));
        setStates(result.states);
        setStatuses(result.statuses);
        const initialUrl = readUrlSearchState(
          window.location.search,
          result.states,
          result.statuses,
        );
        setQuery(initialUrl.q.slice(0, MAX_QUERY_LENGTH));
        setQueryTruncated(initialUrl.q.length > MAX_QUERY_LENGTH);
        setStateFilter(initialUrl.state);
        setStatusFilter(initialUrl.status);
        setLoading(false);
      })
      .catch(() => {
        setLoadFailed(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    void fetchCompanies();
  }, [fetchCompanies]);

  useEffect(() => {
    if (loading || loadFailed) return;
    const timer = window.setTimeout(() => {
      writeUrlSearchState({
        q: query,
        state: stateFilter,
        status: statusFilter,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, stateFilter, statusFilter, loading, loadFailed]);

  const response = useMemo(
    () =>
      searchCompanies(index, {
        query,
        state: stateFilter,
        status: statusFilter,
      }),
    [index, query, stateFilter, statusFilter],
  );

  function handleQueryChange(nextQuery: string) {
    if (nextQuery.length > MAX_QUERY_LENGTH) {
      setQuery(nextQuery.slice(0, MAX_QUERY_LENGTH));
      setQueryTruncated(true);
    } else {
      setQuery(nextQuery);
      setQueryTruncated(false);
    }
    setVisibleCount(PAGE_SIZE);
  }

  function handleStateChange(nextState: string) {
    setStateFilter(nextState);
    setVisibleCount(PAGE_SIZE);
  }

  function handleStatusChange(nextStatus: string) {
    setStatusFilter(nextStatus as CompanyStatus | '');
    setVisibleCount(PAGE_SIZE);
  }

  function handleClearFilters() {
    setStateFilter('');
    setStatusFilter('');
    setVisibleCount(PAGE_SIZE);
  }

  const visibleResults = response.results.slice(0, visibleCount);
  const remainingCount = response.results.length - visibleResults.length;

  return (
    <main className="page">
      <h1 className="page-title">Find a company</h1>

      <div className="controls">
        <div className="search-box">
          <label htmlFor="company-search" className="sr-only">
            Search by name, old name or company number
          </label>
          <input
            id="company-search"
            className="search-input"
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Name, old name or number"
            autoComplete="off"
            spellCheck={false}
          />
          {query.length > 0 && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => handleQueryChange('')}
            >
              ×
            </button>
          )}
        </div>

        {queryTruncated && (
          <p className="cap-note" role="status">
            Search input is capped at {MAX_QUERY_LENGTH} characters.
          </p>
        )}

        <div className="filters">
          <label htmlFor="state-filter" className="sr-only">
            State
          </label>
          <select
            id="state-filter"
            className="filter-select"
            value={stateFilter}
            onChange={(e) => handleStateChange(e.target.value)}
          >
            <option value="">All states</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label htmlFor="status-filter" className="sr-only">
            Status
          </label>
          <select
            id="status-filter"
            className="filter-select"
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <section aria-busy="true" aria-label="Loading companies">
          <div className="results-header">
            <p className="results-count" aria-live="polite">
              Loading company register…
            </p>
          </div>
          <ul className="results-list">
            {[0, 1, 2].map((item) => (
              <li key={item} className="result-row skeleton-row" aria-hidden="true">
                <div className="skeleton-bar skeleton-bar--title" />
                <div className="skeleton-bar skeleton-bar--meta" />
                <div className="skeleton-bar skeleton-bar--number" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && loadFailed && (
        <section className="state-panel" role="alert">
          <p>The company list didn't load.</p>
          <button
            type="button"
            className="btn"
            onClick={() => void fetchCompanies()}
          >
            Try again
          </button>
        </section>
      )}

      {!loading && !loadFailed && response.mode === 'empty' && (
        <section className="state-panel">
          <p>
            Search by registered name, former name, or 21-character company number (or its last 6
            digits).
          </p>
          <div className="examples">
            <span className="examples-label">Try:</span>
            {EXAMPLE_QUERIES.map((example) => (
              <button
                key={example.value}
                type="button"
                className="example-btn"
                onClick={() => handleQueryChange(example.value)}
              >
                {example.label}
              </button>
            ))}
          </div>
          <p className="results-count" aria-live="polite">
            {index.length} companies in register
          </p>
        </section>
      )}

      {!loading && !loadFailed && response.mode === 'too-short' && (
        <section className="state-panel">
          <p className="results-count" aria-live="polite">
            Type at least 2 characters.
          </p>
        </section>
      )}

      {!loading &&
        !loadFailed &&
        response.mode !== 'empty' &&
        response.mode !== 'too-short' && (
          <section>
            {response.results.length > 0 ? (
              <>
                <div className="results-header">
                  <p className="results-count" aria-live="polite">
                    {response.results.length}{' '}
                    {response.results.length === 1 ? 'company' : 'companies'}
                  </p>

                  {response.allApproximate && (
                    <p className="approx-note">
                      No exact match. These are the closest.
                    </p>
                  )}
                </div>

                <ul className="results-list">
                  {visibleResults.map((result) => (
                    <ResultRow key={result.company.companyNumber} result={result} />
                  ))}
                </ul>

                {remainingCount > 0 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  >
                    Show more ({remainingCount} remaining)
                  </button>
                )}
              </>
            ) : response.totalUnfilteredMatches > 0 ? (
              <div className="state-panel">
                <p aria-live="polite">
                  {formatHiddenByFiltersMessage(
                    stateFilter,
                    statusFilter,
                    response.totalUnfilteredMatches,
                  )}
                </p>
                <button
                  type="button"
                  className="btn"
                  onClick={handleClearFilters}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="state-panel">
                <p aria-live="polite">
                  No companies found for &ldquo;{truncateEcho(query)}&rdquo;.
                </p>
                <p>
                  Try checking your spelling, using fewer words, or searching by the old name or
                  company number.
                </p>
              </div>
            )}
          </section>
        )}
    </main>
  );
}
