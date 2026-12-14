import { NextRequest, NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import { buildReport } from '@/lib/report';
import { resolvePeriod } from '@/lib/period';
import { isOwnerToken } from '@/lib/sign';
import { cached } from '@/lib/cache';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const address = q.get('address') || '';
  try {
    new PublicKey(address);
  } catch {
    return NextResponse.json({ error: 'That is not a valid Solana address.' }, { status: 400 });
  }

  const period = resolvePeriod(q.get('period'), q.get('from'), q.get('to'));
  const verified = await isOwnerToken(address, q.get('v'));

  try {
    const key = `${address}:${period.id}:${period.from}:${Math.floor(period.to / 600)}:${verified}`;
    const report = await cached(key, 10 * 60_000, () => buildReport(address, period, verified));
    return NextResponse.json(report, { headers: { 'cache-control': 'private, max-age=300' } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not build the receipt.' }, { status: 502 });
  }
}
