import { useEffect, useState } from 'react';
import type { SearchResult } from '../search/searchCompanies';
import { formatIncorporationDate, formatIndianCapital } from '../utils/format';
import { HighlightedText } from './HighlightedText';

interface ResultRowProps {
  readonly result: SearchResult;
}

export function ResultRow({ result }: ResultRowProps) {
  const { company, matchedOn, highlightRanges } = result;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(company.companyNumber);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <li className="result-row">
      <div className="result-top">
        <div className="result-heading">
          <h2 className="result-name">
            <HighlightedText
              text={company.name}
              ranges={matchedOn === 'name' ? highlightRanges : []}
            />
          </h2>

          {company.oldName.length > 0 && (
            <p className="result-formerly">
              Formerly{' '}
              <HighlightedText
                text={company.oldName}
                ranges={matchedOn === 'oldName' ? highlightRanges : []}
              />
            </p>
          )}
        </div>

        <p className="result-status" data-status={company.status}>
          {company.status}
        </p>
      </div>

      <div className="result-meta">
        <span className="result-location">
          {company.state}, {formatIncorporationDate(company.incorporated)}
        </span>
        <span className="result-capital">
          {formatIndianCapital(company.paidUpCapitalInr)}
        </span>
      </div>

      <div className="result-number-row">
        <span className="result-number">
          <HighlightedText
            text={company.companyNumber}
            ranges={matchedOn === 'number' ? highlightRanges : []}
          />
        </span>
        <button
          type="button"
          className="copy-btn"
          onClick={handleCopy}
          aria-label={`Copy company number ${company.companyNumber}`}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </li>
  );
}
