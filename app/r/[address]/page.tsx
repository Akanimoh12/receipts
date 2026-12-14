import type { Metadata } from 'next';
import ReceiptFlow from '@/components/ReceiptFlow';
import { short } from '@/lib/shared';

type Props = { params: { address: string }; searchParams: Record<string, string | undefined> };

// Shared links carry a signed summary (s, h) so X can show the receipt image.
export function generateMetadata({ params, searchParams }: Props): Metadata {
  const s = searchParams.s;
  const h = searchParams.h;
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const image = s && h ? `${base}/api/og?s=${encodeURIComponent(s)}&h=${encodeURIComponent(h)}` : `${base}/api/og`;
  const title = `Receipts for ${short(params.address)}`;
  return {
    title,
    openGraph: { title, images: [image] },
    twitter: { card: 'summary_large_image', title, images: [image] },
  };
}

export default function Page({ params, searchParams }: Props) {
  return (
    <ReceiptFlow
      address={params.address}
      period={searchParams.period || 'year'}
      from={searchParams.from}
      to={searchParams.to}
      v={searchParams.v}
      own={searchParams.own === '1'}
    />
  );
}
