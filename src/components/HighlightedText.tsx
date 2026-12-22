import { splitByRanges } from '../utils/format';

interface HighlightedTextProps {
  readonly text: string;
  readonly ranges: ReadonlyArray<readonly [number, number]>;
}

export function HighlightedText({ text, ranges }: HighlightedTextProps) {
  if (ranges.length === 0) {
    return <>{text}</>;
  }

  const segments = splitByRanges(text, ranges);
  return (
    <>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark key={index}>{segment.text}</mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
