// Parsed swap history for a wallet, from Helius' Enhanced Transactions API.

export type HeliusTx = {
  signature: string;
  timestamp: number;
  fee: number;
  feePayer: string;
  type: string;
  nativeTransfers?: { fromUserAccount: string; toUserAccount: string; amount: number }[];
  tokenTransfers?: { fromUserAccount: string; toUserAccount: string; mint: string; tokenAmount: number }[];
  events?: {
    swap?: {
      nativeInput?: { account: string; amount: string } | null;
      nativeOutput?: { account: string; amount: string } | null;
      tokenInputs?: { userAccount: string; mint: string; rawTokenAmount: { tokenAmount: string; decimals: number } }[];
      tokenOutputs?: { userAccount: string; mint: string; rawTokenAmount: { tokenAmount: string; decimals: number } }[];
    };
  };
};

export async function fetchSwaps(address: string, fromSec: number, toSec: number, maxPages = 25): Promise<HeliusTx[]> {
  const key = process.env.HELIUS_API_KEY;
  if (!key) throw new Error('HELIUS_API_KEY is not set');
  const out: HeliusTx[] = [];
  let before: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const url =
      `https://api.helius.xyz/v0/addresses/${address}/transactions?api-key=${key}&type=SWAP&limit=100` +
      (before ? `&before=${before}` : '');
    const res = await fetch(url, { cache: 'no-store' });
    const body = await res.json().catch(() => null);

    if (!res.ok || !Array.isArray(body)) {
      // With a type filter, Helius may ask us to continue from a later signature.
      const m = String(body?.error ?? '').match(/([1-9A-HJ-NP-Za-km-z]{80,90})/);
      if (m && m[1] !== before) {
        before = m[1];
        continue;
      }
      if (res.status === 404 || res.ok) break;
      throw new Error(`Helius ${res.status}`);
    }
    if (body.length === 0) break;

    for (const tx of body as HeliusTx[]) {
      if (tx.timestamp < fromSec) return out;
      if (tx.timestamp <= toSec) out.push(tx);
    }
    before = body[body.length - 1].signature;
  }
  return out;
}
