const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface TextSegment {
  readonly text: string;
  readonly highlighted: boolean;
}

/**
 * Format an ISO date string (YYYY-MM-DD) as "4 Oct 1991".
 */
export function formatIncorporationDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0] ?? '';
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = MONTHS[monthIndex];
  if (!monthName || Number.isNaN(day) || year.length === 0) {
    return isoDate;
  }
  return `${String(day)} ${monthName} ${year}`;
}

function formatCompactDecimal(value: number): string {
  return value.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Format integer rupees in Indian units: "₹4.74 crore", "₹15 lakh", etc.
 */
export function formatIndianCapital(rupees: number): string {
  if (rupees >= 10_000_000) {
    return `₹${formatCompactDecimal(rupees / 10_000_000)} crore`;
  }
  if (rupees >= 100_000) {
    return `₹${formatCompactDecimal(rupees / 100_000)} lakh`;
  }
  return `₹${rupees.toLocaleString('en-IN')}`;
}

/**
 * Split text by [start, end] highlight ranges into ordered segments.
 */
export function splitByRanges(
  text: string,
  ranges: ReadonlyArray<readonly [number, number]>,
): readonly TextSegment[] {
  if (ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const [rawStart, rawEnd] of ranges) {
    const start = Math.max(cursor, Math.min(rawStart, text.length));
    const end = Math.max(start, Math.min(rawEnd, text.length));

    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), highlighted: false });
    }
    if (end > start) {
      segments.push({ text: text.slice(start, end), highlighted: true });
    }
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }

  return segments;
}
