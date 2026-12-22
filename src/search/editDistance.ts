/**
 * Compute Optimal String Alignment (restricted Damerau-Levenshtein) distance
 * where insert, delete, substitute, and adjacent swap each cost 1 edit.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  if (m === 0) return n;
  if (n === 0) return m;

  const stride = n + 1;
  const dp = new Int32Array((m + 1) * stride);

  for (let i = 0; i <= m; i++) {
    dp[i * stride] = i;
  }
  for (let j = 0; j <= n; j++) {
    dp[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    const aChar = a.charCodeAt(i - 1);
    const rowOffset = i * stride;
    const prevRowOffset = (i - 1) * stride;
    const prevPrevRowOffset = (i - 2) * stride;

    for (let j = 1; j <= n; j++) {
      const bChar = b.charCodeAt(j - 1);
      const subCost = aChar === bChar ? 0 : 1;

      const del = (dp[prevRowOffset + j] ?? 0) + 1;
      const ins = (dp[rowOffset + j - 1] ?? 0) + 1;
      const sub = (dp[prevRowOffset + j - 1] ?? 0) + subCost;

      let best = del < ins ? del : ins;
      if (sub < best) best = sub;

      if (
        i > 1 &&
        j > 1 &&
        aChar === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === bChar
      ) {
        const swap = (dp[prevPrevRowOffset + j - 2] ?? 0) + 1;
        if (swap < best) best = swap;
      }

      dp[rowOffset + j] = best;
    }
  }

  return dp[m * stride + n] ?? 0;
}
