# Company search: specification

## 0. Rules for the agent
- Do one task from section 10 at a time. Stop after each for review.
- Write tests before search logic. Never weaken or delete a test to make it pass.
- No new dependency without asking. No backend, database, LLM or embeddings.
- TypeScript strict mode, no `any`.
- Keep search logic in pure functions with no React or DOM imports.
- If this spec is ambiguous or wrong, ask. Update the spec before the code.

## 1. Goal
People rarely type a company's registered name. Let CAs, lawyers and business owners find the right one of 600 (made-up) companies on the first try, on phone or laptop, with no instructions. Design counts as much as code.

**Non-goals:** accounts, company detail pages, editing data, live data, non-English input.

## 2. Stack
- React, TypeScript, Vite, plain CSS with variables, Vitest
- Papa Parse for CSV. Own search scorer (no search library)
- Static hosting on Vercel
- A copy of https://careers.filesure.in/public/data/companies.csv committed at `public/companies.csv`

## 3. Data
| Column | Notes |
|---|---|
| company_number | Unique, 21 characters, e.g. `U91543WB1991PTC100411` |
| name | Registered name. Names are **not** unique |
| old_name | Often empty. May use `Pvt Ltd` |
| state | Full name |
| incorporated | `YYYY-MM-DD` |
| status | Active, Strike Off, Amalgamated, Under Liquidation |
| paid_up_capital_inr | Integer rupees |

Build the state and status options from the data. Skip and log malformed rows.

## 4. Search behaviour

### 4.1 Normalise (query and data alike)
Lowercase, `&` to `and`, punctuation to spaces, `pvt` to `private`, `ltd` to `limited`, collapse spaces. Ignore `private` and `limited` in both query and company names when scoring, unless they are the whole query (then keep them in both as ordinary words).

### 4.2 Company number mode
Remove spaces and hyphens, uppercase. Use this mode if the result starts with `U` plus a digit, or is exactly 6 digits.
1. Exact match
2. Prefix match
3. 6 digits: match the last 6 characters
4. 19 to 23 characters with no exact or prefix match: Damerau-Levenshtein distance of 2 or less

Rank number matches in tier order (1 → 2 → 3 → 4).

### 4.3 Name mode
Score each query word against its best word in the name:

| Match | Score |
|---|---|
| Exact | 1.0 |
| Query word is a prefix (2+ letters) | 0.9 |
| 1 edit, query word of 4+ letters | 0.8 |
| 2 edits, query word of 8+ letters | 0.7 |
| Otherwise | 0 |

- An edit is an insert, delete, substitute or adjacent swap.
- The name score is the weighted mean over query words. `india` has weight 0.3, others 1.
- Also compare the whole string with all spaces removed, so `bluepeak` and `blue peak` find each other (score 0.9).
- Score `old_name` the same way and multiply by 0.95. Use the higher of the two.
- Show results scoring 0.6 or more.

### 4.4 Order
Score, then fewer unmatched words in the name, then Active first, then company number.

### 4.5 Match reason
Each result records why it matched: name, old name or number, and whether it was approximate. It also records which characters to highlight.

### 4.6 Filters
- State and status are single-select and combine with the query using AND.
- With filters but no query, list matching companies alphabetically.
- Show 20 results, then a "Show more" button.
- Keep `q`, `state` and `status` in the URL so a search can be shared and survives reload.

## 5. Screen states
| State | What the user sees |
|---|---|
| Loading | Search box usable at once; result placeholders |
| Load failed | "The company list didn't load." and a Try again button |
| Empty | Short explanation, 3 clickable examples (a name, a misspelling, a company number), total count |
| One character | "Type at least 2 characters." |
| Results | Count, e.g. "4 companies", then the list |
| Only approximate | "No exact match. These are the closest." |
| Hidden by filters | "No matches in Kerala. 3 elsewhere." and a Clear filters button |
| No match | Echo the query (truncated). Suggest checking spelling, using fewer words, trying the old name or company number |
| Very long input | Capped at 100 characters, with a note. Layout never scrolls sideways |

## 6. Result content
In this order:
1. Name, with matched text highlighted
2. "Formerly {old name}" when present
3. Status, as text plus colour
4. State and incorporation date (`4 Oct 1991`)
5. Company number with a Copy button (confirms "Copied")
6. Paid-up capital in Indian format (`₹4.74 crore`, `₹15 lakh`)

Similar names must be distinguishable without clicking.

## 7. Design
Tone: a trustworthy public register that is quick to scan. Check filesure.in first; where its brand differs from the tokens below, propose changes before building.

**Colour**

| Token | Light value | Use |
|---|---|---|
| `--bg` | `#F4F7F8` | Page |
| `--surface` | `#FFFFFF` | Search box, results |
| `--ink` | `#14232D` | Text |
| `--muted` | `#506370` | Secondary text |
| `--accent` | `#0A5C73` | Buttons, links, focus |
| `--mark` | `#FFE27A` | Matched text |

Status text colours: Active `#17663A`, Strike Off `#A32D2D`, Under Liquidation `#8A5300`, Amalgamated `#4B4F8C`.

**Type:** Source Serif 4 for company names and the page title, Source Sans 3 for everything else. Body 16px or more. Tabular figures for numbers.

**Layout:** one left-aligned column, 760px maximum. Results are rows separated by rules, not floating cards. The highlighted match is the one bold visual element.

```
Laptop                               Phone
Find a company                       Find a company
[ Name, old name or number     × ]   [ Search            × ]
[State ▾] [Status ▾]                 [State ▾] [Status ▾]
4 companies                          4 companies
──────────────────────────────       ───────────────────
Name                     Active      Name
Formerly …                           Formerly …
State, date, capital                 Active
NUMBER  Copy                         State, date
                                     Capital
                                     NUMBER  Copy
```

**Phone:** works at 320px, touch targets of 44px or more, native selects.

**Accessibility:** labelled inputs, visible focus, result count announced via `aria-live`, contrast of 4.5:1 or more, reduced motion respected.

## 8. Performance
- Precompute normalised fields once at load.
- Search on each keystroke in under 50ms on a mid-range phone. Debounce the URL update, not the typing.

## 9. Acceptance tests
| Query | Expected |
|---|---|
| `U91543WB1991PTC100411` | Quillon Agro India first |
| `u91543 wb 1991 ptc 100411` | Same |
| `100411` | Same |
| `U91543WB1991PTC100441` (typo) | Same, marked approximate |
| `everline foods` | Quillon Agro India first, matched on old name |
| `quilon agro` | Includes `U91543WB1991PTC100411` |
| `bluepek infra` | Includes `U26441RJ1988PLC100137` |
| `harbourly trading` | `U23118KA1990PLC114796` first; `U98736TG2000PTC157129` included via old name |
| `sahyadria helthcare` | Includes Sahyadriya Healthcare companies |
| `manthan logistics` + Rajasthan | `U10578RJ2006PTC147813` and `U42931RJ2008PTC175761` |
| `everline foods` + Kerala | Hidden-by-filters state |
| `zzzz qwerty` | No-match state |
| 500 characters | Capped, no layout break |

## 10. Tasks
1. Project setup, CSV loading and types. **Done:** 600 rows parsed.
2. Normalisation and number mode, with tests.
3. Name scoring and ranking, with tests. **Done:** all section 9 queries pass.
4. Unstyled UI: search, filters, results, URL state.
5. All states in section 5.
6. Visual design and responsive layout.
7. Accessibility and performance check at 320px, 768px and 1280px.
8. Deploy, then write a README covering decisions, tradeoffs and limits.

## 11. Definition of done
- All tests, type check and build pass.
- The live link works on a real phone.
- Someone who hasn't seen it finds a misspelled company without help.
- I can explain every line of the search code.