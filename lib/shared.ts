// Code that runs in both the browser and the server.

export type PeriodId = 'year' | 'month' | 'lastmonth' | 'week' | 'life' | 'custom';

export const PERIODS: { id: PeriodId; label: string }[] = [
  { id: 'year', label: `${new Date().getUTCFullYear()} Wrapped` },
  { id: 'month', label: 'This month' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'life', label: 'Lifetime' },
  { id: 'custom', label: 'Custom' },
];

export function verifyMessage(address: string, ts: number) {
  return `Receipts: I own ${address} and want a verified receipt.\nTimestamp: ${ts}`;
}

export function short(addr: string) {
  return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

export function usd(n: number, signed = false) {
  const abs = Math.abs(n);
  const s =
    abs >= 100_000 ? `$${(abs / 1000).toFixed(0)}k` :
    abs >= 10_000 ? `$${(abs / 1000).toFixed(1)}k` :
    `$${abs.toLocaleString('en-US', { maximumFractionDigits: abs < 10 ? 2 : 0 })}`;
  if (!signed) return n < 0 ? `−${s}` : s;
  return n < 0 ? `−${s}` : `+${s}`;
}

export function pct(n: number, signed = true) {
  const s = `${Math.abs(n * 100).toFixed(0)}%`;
  if (!signed) return s;
  return n < 0 ? `−${s}` : `+${s}`;
}

export function sol(n: number, signed = true) {
  const s = `${Math.abs(n).toFixed(Math.abs(n) < 10 ? 2 : 1)} SOL`;
  if (!signed) return s;
  return n < 0 ? `−${s}` : `+${s}`;
}

export type TokenLine = { mint: string; symbol: string };

export type Report = {
  address: string;
  period: { id: PeriodId; label: string; from: number; to: number };
  verified: boolean;
  swaps: number;
  tokensTouched: number;
  realisedUsd: number;
  unrealisedUsd: number;
  tradingVsHoldSol: number;
  tradingVsHoldUsd: number;
  solNow: number;
  holdNowUsd: number; // the SOL you spent on buys, valued today
  tradeNowUsd: number; // what those trades turned into (sales + open bags), valued today
  feesSol: number;
  winRate: number | null;
  bestCall: (TokenLine & { roi: number; peakRoi: number | null; leftOnTableUsd: number; firstBuy: number }) | null;
  nearTop: (TokenLine & { offAth: number; sinceBuy: number })[];
  lateBuys: number;
  topBuysChecked: number;
  dead: { count: number; stuckUsd: number; heldDead: number };
  grid: boolean[]; // one entry per token touched: true = dead
  radar: (TokenLine & { heldUsd: number; liquidityUsd: number; change24h: number | null })[];
  verdict: string;
  share: { s: string; h: string };
  generatedAt: number;
};

// Small, signed summary used for share images and Blinks.
export type ShareSummary = {
  a: string; // address
  p: string; // period label
  r: number; // realised usd
  t: number; // trading vs hold (sol)
  d: number; // dead count
  n: number; // tokens touched
  v: string; // verdict
  ok: boolean; // verified owner
};
