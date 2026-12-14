import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="logo">
      <svg width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
        <path d="M2 1h18v22l-3-2-3 2-3-2-3 2-3-2-3 2V1z" stroke="#F3EFE4" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 7h10M6 11h10M6 15h6" stroke="#D4F25A" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      RECEIPTS
    </Link>
  );
}

export function Attribution({ what = 'Price and onchain data' }: { what?: string }) {
  return (
    <div className="attr">
      {what} by{' '}
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
        CoinGecko
      </a>
    </div>
  );
}

export function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 3l10 10M13 3L3 13" stroke="#F3EFE4" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
