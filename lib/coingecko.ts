// Every CoinGecko call lives here. Runs on the server only, so the key never reaches the browser.

// Free Demo key: https://api.coingecko.com/api/v3 (the default).
// Paid or hackathon Analyst key: set COINGECKO_API_BASE=https://pro-api.coingecko.com/api/v3
const BASE = process.env.COINGECKO_API_BASE || 'https://api.coingecko.com/api/v3';
const HEADER = BASE.includes('pro-api') ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';
const DAY = 86_400;

async function cg<T>(path: string, revalidate: number): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error('COINGECKO_API_KEY is not set');
  const res = await fetch(`${BASE}${path}`, {
    headers: { accept: 'application/json', [HEADER]: key },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`CoinGecko ${res.status} on ${path.split('?')[0]}`);
  return res.json() as Promise<T>;
}

export const dayKey = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);

/** Current SOL price in USD. */
export async function solPriceNow(): Promise<number> {
  const d = await cg<{ solana: { usd: number } }>('/simple/price?ids=solana&vs_currencies=usd', 60);
  return d.solana.usd;
}

/** Daily SOL/USD closes between two timestamps, keyed by YYYY-MM-DD. */
export async function solDailyPrices(fromSec: number, toSec: number): Promise<Map<string, number>> {
  // Round to whole days so repeat calls hit the cache.
  const from = Math.floor(fromSec / DAY) * DAY - DAY;
  const to = Math.ceil(toSec / DAY) * DAY + DAY;
  const d = await cg<{ prices: [number, number][] }>(
    `/coins/solana/market_chart/range?vs_currency=usd&from=${from}&to=${to}`,
    3600,
  );
  const map = new Map<string, number>();
  for (const [ms, p] of d.prices) map.set(dayKey(Math.floor(ms / 1000)), p);
  return map;
}

export function priceOnDay(map: Map<string, number>, sec: number, fallback: number) {
  for (let i = 0; i < 4; i++) {
    const p = map.get(dayKey(sec - i * DAY));
    if (p) return p;
  }
  return fallback;
}

export type TokenInfo = {
  mint: string;
  symbol: string;
  priceUsd: number;
  liquidityUsd: number;
  change24h: number | null;
  topPool: string | null;
};

type MultiResp = {
  data: {
    attributes: { address: string; symbol: string; price_usd: string | null; total_reserve_in_usd: string | null };
    relationships?: { top_pools?: { data: { id: string }[] } };
  }[];
  included?: {
    id: string;
    type: string;
    attributes: { address: string; reserve_in_usd: string | null; price_change_percentage?: { h24?: string } };
  }[];
};

/** Price, liquidity and top pool for many Solana tokens (onchain endpoint, 30 per call). */
export async function tokensInfo(mints: string[]): Promise<Map<string, TokenInfo>> {
  const out = new Map<string, TokenInfo>();
  for (let i = 0; i < mints.length; i += 30) {
    const batch = mints.slice(i, i + 30);
    const d = await cg<MultiResp>(`/onchain/networks/solana/tokens/multi/${batch.join(',')}?include=top_pools`, 300);
    const pools = new Map((d.included || []).filter((x) => x.type === 'pool').map((p) => [p.id, p.attributes]));
    for (const t of d.data || []) {
      const poolId = t.relationships?.top_pools?.data?.[0]?.id;
      const pool = poolId ? pools.get(poolId) : undefined;
      const liq = Number(pool?.reserve_in_usd ?? t.attributes.total_reserve_in_usd ?? 0);
      const ch = pool?.price_change_percentage?.h24;
      out.set(t.attributes.address, {
        mint: t.attributes.address,
        symbol: (t.attributes.symbol || '???').toUpperCase(),
        priceUsd: Number(t.attributes.price_usd ?? 0),
        liquidityUsd: liq,
        change24h: ch != null ? Number(ch) / 100 : null,
        topPool: pool?.address ?? null,
      });
    }
  }
  return out;
}

export type Candle = { t: number; o: number; h: number; l: number; c: number };

/** Daily candles (USD) for a token in its top pool, oldest first. */
export async function tokenDailyCandles(pool: string, mint: string): Promise<Candle[]> {
  const d = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `/onchain/networks/solana/pools/${pool}/ohlcv/day?limit=1000&currency=usd&token=${mint}`,
    3600,
  );
  return (d.data?.attributes?.ohlcv_list || [])
    .map(([t, o, h, l, c]) => ({ t, o, h, l, c }))
    .sort((a, b) => a.t - b.t);
}
