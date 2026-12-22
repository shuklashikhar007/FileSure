# Company Register Search

A fast, client-side search interface for finding Indian companies by registered name, former name, or 21-character company number — built with React, TypeScript (strict mode), Vite, Papa Parse, plain CSS with custom properties, and Vitest.

## Getting Started

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run typecheck   # TypeScript strict check (noEmit)
npm test            # Vitest unit, acceptance, and performance tests
npm run build       # TypeScript build + Vite production bundle
```

## Architecture & Key Decisions

- **Pure, DOM-free search engine (`src/search/`):**
  - [normalize.ts](src/search/normalize.ts): Lowercases, converts `&` to `and`, replaces punctuation with spaces, expands `pvt` → `private` and `ltd` → `limited`, and collapses whitespace. `private` and `limited` are ignored unless they make up the entire query.
  - [editDistance.ts](src/search/editDistance.ts): Optimal String Alignment (restricted Damerau-Levenshtein) treating insert, delete, substitute, and adjacent swap as 1 edit.
  - [numberMode.ts](src/search/numberMode.ts): Triggered when the normalised number query starts with `U` + digit or is exactly 6 digits. Matches in tier order: exact → prefix → last 6 digits → Damerau-Levenshtein ≤ 2 (for 19–23 character inputs, marked approximate).
  - [nameMode.ts](src/search/nameMode.ts): Precomputes normalised word spans and space-removed strings once at CSV load. Scores each query word against its best word in `name` / `old_name` (exact `1.0`, 2+ char prefix `0.9`, 1 edit on 4+ chars `0.8`, 2 edits on 8+ chars `0.7`), averages with `india` weighted at `0.3`, compares whole strings with spaces removed (`0.9`), and applies a `0.95` multiplier to `old_name`.
  - [searchCompanies.ts](src/search/searchCompanies.ts): Filters results at `>= 0.6`, ranks by score → fewer unmatched name words → `Active` first → company number, and reports `totalUnfilteredMatches` and `allApproximate` for UI states.
- **CSV loading & validation (`src/data/csvLoader.ts`):** Uses Papa Parse on `public/companies.csv` (600 rows), validates every column, logs and skips malformed rows, and derives state/status filter options from the data.
- **URL & UI state (`src/App.tsx`, `src/utils/urlState.ts`):** Keeps `q`, `state`, and `status` synced in the URL (`history.replaceState` debounced at 250ms so typing stays instant), caps input at 100 characters, paginates at 20 results with "Show more", and handles all 9 screen states (loading, load failed, empty with examples, 1-char prompt, results, approximate-only notice, hidden-by-filters with clear action, no-match echo, and length cap).
- **Accessible, responsive styling (`src/styles.css`):** Uses `Source Serif 4` for titles/company names and `Source Sans 3` for UI/body text, `tabular-nums` for numbers, hairline-separated rows, `44px+` touch targets, `aria-live="polite"` result announcements, `:focus-visible` outlines, and `prefers-reduced-motion` support.

## Tradeoffs & Limits

- **Linear scan over precomputed index:** Scoring 600 companies takes ~2–4ms per keystroke, so an inverted index or Web Worker is unnecessary. Scaling to 50,000+ rows would warrant pre-filtering by n-grams or moving search to a Web Worker.
- **Whole-string space-removed comparison:** Compares the entire normalised query and field with spaces removed (`blue peak` ↔ `Bluepeak`), rather than testing every adjacent-word pair inside longer multi-word queries.
- **ASCII-focused normalisation:** Designed for English alphanumeric company names per the project scope; non-English scripts are not normalised.
- **Company number mode trigger:** Triggers on `U` + digit or 6 digits as specified (listed `L`-prefixed CINs are not treated as number queries).
- **Static dataset:** Reads `public/companies.csv` client-side with no backend, live updates, or persistence.
