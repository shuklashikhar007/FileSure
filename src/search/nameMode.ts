import { damerauLevenshtein } from './editDistance';

export interface WordSpan {
  readonly word: string;
  readonly start: number;
  readonly end: number;
}

export interface IndexedField {
  readonly raw: string;
  readonly allSpans: readonly WordSpan[];
  readonly contentSpans: readonly WordSpan[];
  readonly allNoSpaces: string;
  readonly contentNoSpaces: string;
}

export interface NameMatch {
  readonly score: number;
  readonly unmatchedWords: number;
  readonly approximate: boolean;
  readonly highlightRanges: ReadonlyArray<readonly [number, number]>;
}

const STOP_WORDS = new Set(['private', 'limited']);
const TOKEN_SPAN_RE = /[A-Za-z0-9]+|&/g;

function normalizeToken(rawToken: string): string {
  const lower = rawToken.toLowerCase();
  if (lower === '&') return 'and';
  if (lower === 'pvt') return 'private';
  if (lower === 'ltd') return 'limited';
  return lower;
}

/**
 * Precompute normalised word spans and space-removed strings for a company name or old name.
 */
export function indexTextField(raw: string): IndexedField {
  const allSpans: WordSpan[] = [];
  const contentSpans: WordSpan[] = [];

  TOKEN_SPAN_RE.lastIndex = 0;
  let match = TOKEN_SPAN_RE.exec(raw);
  while (match !== null) {
    const word = normalizeToken(match[0]);
    const span: WordSpan = {
      word,
      start: match.index,
      end: match.index + match[0].length,
    };
    allSpans.push(span);
    if (!STOP_WORDS.has(word)) {
      contentSpans.push(span);
    }
    match = TOKEN_SPAN_RE.exec(raw);
  }

  return {
    raw,
    allSpans,
    contentSpans,
    allNoSpaces: allSpans.map((s) => s.word).join(''),
    contentNoSpaces: contentSpans.map((s) => s.word).join(''),
  };
}

interface WordMatchResult {
  score: number;
  approximate: boolean;
  highlightEndOffset: number;
}

function scoreWordPair(queryWord: string, fieldWord: string): WordMatchResult {
  if (queryWord === fieldWord) {
    return { score: 1.0, approximate: false, highlightEndOffset: fieldWord.length };
  }

  if (queryWord.length >= 2 && fieldWord.startsWith(queryWord)) {
    return { score: 0.9, approximate: false, highlightEndOffset: queryWord.length };
  }

  const lenDiff = Math.abs(queryWord.length - fieldWord.length);

  if (
    queryWord.length >= 4 &&
    lenDiff <= 1 &&
    damerauLevenshtein(queryWord, fieldWord) <= 1
  ) {
    return { score: 0.8, approximate: true, highlightEndOffset: fieldWord.length };
  }

  if (
    queryWord.length >= 8 &&
    lenDiff <= 2 &&
    damerauLevenshtein(queryWord, fieldWord) <= 2
  ) {
    return { score: 0.7, approximate: true, highlightEndOffset: fieldWord.length };
  }

  return { score: 0, approximate: false, highlightEndOffset: 0 };
}

function mergeRanges(
  ranges: ReadonlyArray<readonly [number, number]>,
): ReadonlyArray<readonly [number, number]> {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: Array<readonly [number, number]> = [];
  for (const current of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && current[0] <= prev[1]) {
      merged[merged.length - 1] = [prev[0], Math.max(prev[1], current[1])];
    } else {
      merged.push(current);
    }
  }
  return merged;
}

/**
 * Score a tokenised query against an indexed field according to spec 4.3.
 */
export function scoreIndexedField(
  queryTokens: readonly string[],
  field: IndexedField,
  includeStopWords: boolean,
): NameMatch | null {
  const spans = includeStopWords ? field.allSpans : field.contentSpans;
  const fieldNoSpaces = includeStopWords ? field.allNoSpaces : field.contentNoSpaces;

  if (queryTokens.length === 0 || spans.length === 0) {
    return null;
  }

  let totalWeight = 0;
  let weightedSum = 0;
  let anyApprox = false;
  let anyUnmatchedQueryWord = false;
  const matchedSpanIndices = new Set<number>();
  const rawRanges: Array<readonly [number, number]> = [];

  for (const qWord of queryTokens) {
    const weight = qWord === 'india' ? 0.3 : 1.0;
    totalWeight += weight;

    let bestScore = 0;
    let bestSpanIndex = -1;
    let bestApprox = false;
    let bestEndOffset = 0;

    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      if (!span) continue;
      const result = scoreWordPair(qWord, span.word);
      if (result.score > bestScore) {
        bestScore = result.score;
        bestSpanIndex = i;
        bestApprox = result.approximate;
        bestEndOffset = result.highlightEndOffset;
        if (bestScore === 1.0) break;
      }
    }

    weightedSum += bestScore * weight;
    if (bestSpanIndex >= 0) {
      matchedSpanIndices.add(bestSpanIndex);
      const matchedSpan = spans[bestSpanIndex];
      if (matchedSpan) {
        const end = Math.min(matchedSpan.end, matchedSpan.start + bestEndOffset);
        rawRanges.push([matchedSpan.start, end]);
      }
      if (bestApprox) {
        anyApprox = true;
      }
    } else {
      anyUnmatchedQueryWord = true;
    }
  }

  let finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  let approximate = anyApprox || anyUnmatchedQueryWord;
  let unmatchedWords = spans.length - matchedSpanIndices.size;
  let highlightRanges = mergeRanges(rawRanges);

  const queryNoSpaces = queryTokens.join('');
  if (
    queryNoSpaces.length >= 2 &&
    fieldNoSpaces.length >= 2 &&
    (fieldNoSpaces === queryNoSpaces ||
      fieldNoSpaces.startsWith(queryNoSpaces) ||
      queryNoSpaces.startsWith(fieldNoSpaces))
  ) {
    const spaceScore = 0.9;
    if (spaceScore > finalScore) {
      finalScore = spaceScore;
      approximate = false;
      const coveredSpans: WordSpan[] = [];
      let remaining = queryNoSpaces.length;
      for (const span of spans) {
        if (remaining <= 0) break;
        coveredSpans.push(span);
        remaining -= span.word.length;
      }
      unmatchedWords = Math.max(0, spans.length - coveredSpans.length);
      const firstSpan = coveredSpans[0];
      const lastSpan = coveredSpans[coveredSpans.length - 1];
      highlightRanges =
        firstSpan && lastSpan ? [[firstSpan.start, lastSpan.end]] : [];
    }
  }

  if (finalScore <= 0) {
    return null;
  }

  return {
    score: finalScore,
    unmatchedWords,
    approximate,
    highlightRanges,
  };
}
