// Set dressing, not rules: the crawler that carries the campaign, drawn from
// the ruins the quickstart describes.

/** The crawler itself, as a wide banner for the head of the Mech Bay. */
export function CrawlerArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 540 132"
      className={`crawler-art ${className}`}
      preserveAspectRatio="xMidYMid meet"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <g className="crawl-hull">
        <polygon className="crawl-body" points="14,78 352,60 470,72 492,98 22,104" />
        <polygon className="crawl-cabin" points="292,30 366,24 384,64 300,68" />
        <rect className="crawl-glass" x="308" y="36" width="42" height="18" rx="2" />
        <path className="crawl-line" d="M370 42 L394 14" />
        <circle className="crawl-beacon" cx="394" cy="12" r="4" />
        <rect className="crawl-crate" x="196" y="48" width="52" height="20" />
        <rect className="crawl-crate" x="200" y="30" width="38" height="18" />
        <rect className="crawl-crate" x="246" y="54" width="34" height="14" />
        <rect className="crawl-track" x="20" y="94" width="474" height="20" rx="10" />
        <g className="crawl-wheels">
          <circle cx="66" cy="104" r="13" />
          <circle cx="118" cy="104" r="13" />
          <circle cx="170" cy="104" r="13" />
          <circle cx="222" cy="104" r="13" />
          <circle cx="274" cy="104" r="13" />
          <circle cx="326" cy="104" r="13" />
          <circle cx="378" cy="104" r="13" />
          <circle cx="430" cy="104" r="13" />
          <circle cx="470" cy="104" r="11" />
        </g>
        <path className="crawl-line" d="M24 88 H486" />
        <rect className="crawl-lamp" x="474" y="80" width="14" height="8" rx="2" />
      </g>
    </svg>
  );
}
