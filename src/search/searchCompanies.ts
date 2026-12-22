import type { Company, CompanyStatus } from '../types/company';
import { indexTextField, scoreIndexedField, type IndexedField } from './nameMode';
import {
  isStopWordsOnlyQuery,
  normalizeCompanyNumber,
  normalizeText,
  tokenize,
} from './normalize';
import { isCompanyNumberQuery, matchCompanyNumber } from './numberMode';

export type MatchSource = 'name' | 'oldName' | 'number' | 'filter';

export interface SearchResult {
  readonly company: Company;
  readonly score: number;
  readonly matchedOn: MatchSource;
  readonly approximate: boolean;
  readonly highlightRanges: ReadonlyArray<readonly [number, number]>;
  readonly unmatchedWords: number;
  readonly numberTier: number;
}

export interface SearchOptions {
  readonly query: string;
  readonly state?: string;
  readonly status?: CompanyStatus | '';
}

export interface SearchResponse {
  readonly results: readonly SearchResult[];
  readonly totalUnfilteredMatches: number;
  readonly allApproximate: boolean;
  readonly mode: 'empty' | 'too-short' | 'number' | 'name' | 'filter-only';
}

export interface IndexedCompany {
  readonly company: Company;
  readonly nameField: IndexedField;
  readonly oldNameField: IndexedField | null;
}

const MIN_NAME_SCORE = 0.6;
const OLD_NAME_MULTIPLIER = 0.95;

/**
 * Precompute normalised search fields once at CSV load.
 */
export function buildSearchIndex(companies: readonly Company[]): readonly IndexedCompany[] {
  return companies.map((company) => ({
    company,
    nameField: indexTextField(company.name),
    oldNameField: company.oldName.length > 0 ? indexTextField(company.oldName) : null,
  }));
}

function matchesFilters(
  company: Company,
  state?: string,
  status?: CompanyStatus | '',
): boolean {
  if (state && company.state !== state) {
    return false;
  }
  if (status && company.status !== status) {
    return false;
  }
  return true;
}

function compareByStatusAndNumber(a: Company, b: Company): number {
  const aActive = a.status === 'Active' ? 0 : 1;
  const bActive = b.status === 'Active' ? 0 : 1;
  if (aActive !== bActive) {
    return aActive - bActive;
  }
  return a.companyNumber.localeCompare(b.companyNumber);
}

/**
 * Search pre-indexed companies by company number, name/old name, or filters alone.
 */
export function searchCompanies(
  index: readonly IndexedCompany[],
  options: SearchOptions,
): SearchResponse {
  const rawQuery = options.query.slice(0, 100);
  const trimmed = rawQuery.trim();
  const state = options.state ?? '';
  const status = options.status ?? '';
  const hasFilters = state.length > 0 || status.length > 0;

  if (trimmed.length === 0) {
    if (!hasFilters) {
      return {
        results: [],
        totalUnfilteredMatches: 0,
        allApproximate: false,
        mode: 'empty',
      };
    }

    const filtered: SearchResult[] = index
      .filter((entry) => matchesFilters(entry.company, state, status))
      .sort((a, b) => a.company.name.localeCompare(b.company.name))
      .map((entry) => ({
        company: entry.company,
        score: 1,
        matchedOn: 'filter',
        approximate: false,
        highlightRanges: [],
        unmatchedWords: 0,
        numberTier: 0,
      }));

    return {
      results: filtered,
      totalUnfilteredMatches: filtered.length,
      allApproximate: false,
      mode: 'filter-only',
    };
  }

  if (trimmed.length === 1) {
    return {
      results: [],
      totalUnfilteredMatches: 0,
      allApproximate: false,
      mode: 'too-short',
    };
  }

  const normalizedNumber = normalizeCompanyNumber(trimmed);
  if (isCompanyNumberQuery(normalizedNumber)) {
    const unfiltered: SearchResult[] = [];
    for (const entry of index) {
      const match = matchCompanyNumber(normalizedNumber, entry.company.companyNumber);
      if (match) {
        unfiltered.push({
          company: entry.company,
          score: 1 - (match.tier - 1) * 0.1,
          matchedOn: 'number',
          approximate: match.approximate,
          highlightRanges: match.highlightRanges,
          unmatchedWords: 0,
          numberTier: match.tier,
        });
      }
    }

    unfiltered.sort((a, b) => {
      if (a.numberTier !== b.numberTier) {
        return a.numberTier - b.numberTier;
      }
      return compareByStatusAndNumber(a.company, b.company);
    });

    const filtered = unfiltered.filter((r) => matchesFilters(r.company, state, status));
    return {
      results: filtered,
      totalUnfilteredMatches: unfiltered.length,
      allApproximate: filtered.length > 0 && filtered.every((r) => r.approximate),
      mode: 'number',
    };
  }

  const normalizedQuery = normalizeText(trimmed);
  const includeStopWords = isStopWordsOnlyQuery(normalizedQuery);
  const queryTokens = tokenize(normalizedQuery, includeStopWords);

  if (queryTokens.length === 0) {
    return {
      results: [],
      totalUnfilteredMatches: 0,
      allApproximate: false,
      mode: 'name',
    };
  }

  const unfiltered: SearchResult[] = [];
  for (const entry of index) {
    const nameMatch = scoreIndexedField(queryTokens, entry.nameField, includeStopWords);
    const oldMatchRaw = entry.oldNameField
      ? scoreIndexedField(queryTokens, entry.oldNameField, includeStopWords)
      : null;

    const oldScore = oldMatchRaw ? oldMatchRaw.score * OLD_NAME_MULTIPLIER : 0;
    const nameScore = nameMatch ? nameMatch.score : 0;

    let bestScore = 0;
    let matchedOn: MatchSource = 'name';
    let approximate = false;
    let highlightRanges: ReadonlyArray<readonly [number, number]> = [];
    let unmatchedWords = 0;

    if (nameMatch && nameScore >= oldScore) {
      bestScore = nameScore;
      matchedOn = 'name';
      approximate = nameMatch.approximate;
      highlightRanges = nameMatch.highlightRanges;
      unmatchedWords = nameMatch.unmatchedWords;
    } else if (oldMatchRaw && oldScore > 0) {
      bestScore = oldScore;
      matchedOn = 'oldName';
      approximate = oldMatchRaw.approximate;
      highlightRanges = oldMatchRaw.highlightRanges;
      unmatchedWords = oldMatchRaw.unmatchedWords;
    }

    if (bestScore >= MIN_NAME_SCORE) {
      unfiltered.push({
        company: entry.company,
        score: bestScore,
        matchedOn,
        approximate,
        highlightRanges,
        unmatchedWords,
        numberTier: 0,
      });
    }
  }

  unfiltered.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-9) {
      return b.score - a.score;
    }
    if (a.unmatchedWords !== b.unmatchedWords) {
      return a.unmatchedWords - b.unmatchedWords;
    }
    return compareByStatusAndNumber(a.company, b.company);
  });

  const filtered = unfiltered.filter((r) => matchesFilters(r.company, state, status));
  return {
    results: filtered,
    totalUnfilteredMatches: unfiltered.length,
    allApproximate: filtered.length > 0 && filtered.every((r) => r.approximate),
    mode: 'name',
  };
}
