import { NextRequest, NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import nacl from 'tweetnacl';
import { verifyMessage } from '@/lib/shared';
import { ownerToken } from '@/lib/sign';

// The wallet signs a free message (no transaction). If the signature checks out,
// we hand back a token that marks this address's receipts as "Verified owner".
export async function POST(req: NextRequest) {
  const { address, ts, signature } = (await req.json().catch(() => ({}))) as { address?: string; ts?: number; signature?: string };
  if (!address || !ts || !signature) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  if (Math.abs(Date.now() - ts) > 10 * 60_000) return NextResponse.json({ error: 'Signature expired, try again.' }, { status: 400 });

  try {
    const ok = nacl.sign.detached.verify(
      new TextEncoder().encode(verifyMessage(address, ts)),
      Uint8Array.from(Buffer.from(signature, 'base64')),
      new PublicKey(address).toBytes(),
    );
    if (!ok) return NextResponse.json({ error: 'Signature does not match this wallet.' }, { status: 401 });
  } catch {
    return NextResponse.json({ error: 'Bad signature or address.' }, { status: 400 });
  }
  return NextResponse.json({ token: await ownerToken(address) });
}
