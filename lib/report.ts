// Turns a wallet's swap history into a Receipt.
// Helius gives the trades; CoinGecko prices them (SOL by day, tokens now, token candles for timing).

import { fetchSwaps, HeliusTx } from './helius';
import { solDailyPrices, solPriceNow, priceOnDay, tokensInfo, tokenDailyCandles, TokenInfo, Candle } from './coingecko';
import { encodeJson, hmac } from './sign';
import type { Report, ShareSummary, PeriodId } from './shared';

const WSOL = 'So11111111111111111111111111111111111111112';
const STABLES = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
]);
const DEAD_LIQUIDITY = 1_000; // under $1k in the top pool = dead
const RADAR_LIQUIDITY = 10_000;

type Deltas = { sol: number; stable: number; tokens: Map<string, number> };

function ui(raw: { tokenAmount: string; decimals: number }) {
  return Number(raw.tokenAmount) / 10 ** raw.decimals;
}

/** Net change in SOL, stables and other tokens for `addr` in one swap. */
function deltas(tx: HeliusTx, addr: string): Deltas {
  const d: Deltas = { sol: 0, stable: 0, tokens: new Map() };
  const add = (mint: string, amt: number) => {
    if (mint === WSOL) d.sol += amt;
    else if (STABLES.has(mint)) d.stable += amt;
    else d.tokens.set(mint, (d.tokens.get(mint) || 0) + amt);
  };

  const sw = tx.events?.swap;
  const hasSwapEvent = sw && (sw.nativeInput || sw.nativeOutput || sw.tokenInputs?.length || sw.tokenOutputs?.length);
  if (sw && hasSwapEvent) {
    if (sw.nativeInput?.account === addr) d.sol -= Number(sw.nativeInput.amount) / 1e9;
    if (sw.nativeOutput?.account === addr) d.sol += Number(sw.nativeOutput.amount) / 1e9;
    for (const t of sw.tokenInputs || []) if (t.userAccount === addr) add(t.mint, -ui(t.rawTokenAmount));
    for (const t of sw.tokenOutputs || []) if (t.userAccount === addr) add(t.mint, ui(t.rawTokenAmount));
    return d;
  }

  // Fallback: net the transfers. If wSOL moved, count that instead of native SOL (avoids double counting wraps).
  let wsolMoved = false;
  for (const t of tx.tokenTransfers || []) {
    if (t.fromUserAccount === addr) add(t.mint, -t.tokenAmount);
    if (t.toUserAccount === addr) add(t.mint, t.tokenAmount);
    if (t.mint === WSOL && (t.fromUserAccount === addr || t.toUserAccount === addr)) wsolMoved = true;
  }
  if (!wsolMoved) {
    for (const n of tx.nativeTransfers || []) {
      if (n.fromUserAccount === addr) d.sol -= n.amount / 1e9;
      if (n.toUserAccount === addr) d.sol += n.amount / 1e9;
    }
  }
  return d;
}

type Pos = {
  bought: number; costUsd: number; costSol: number;
  sold: number; proceedsUsd: number; proceedsSol: number;
  firstBuy: number; bigBuy: { ts: number; qty: number; usd: number } | null;
};

export async function buildReport(address: string, period: { id: PeriodId; label: string; from: number; to: number }, verified: boolean): Promise<Report> {
  const [txs, solNow] = await Promise.all([fetchSwaps(address, period.from, period.to), solPriceNow()]);
  const solDays = txs.length ? await solDailyPrices(period.from, period.to) : new Map<string, number>();

  const pos = new Map<string, Pos>();
  let feesSol = 0;

  for (const tx of txs) {
    if (tx.feePayer === address) feesSol += tx.fee / 1e9;
    const d = deltas(tx, address);
    const moved = [...d.tokens.entries()].filter(([, v]) => Math.abs(v) > 0);
    if (moved.length !== 1) continue; // token-to-token or unclear swaps are counted but not priced
    const [mint, qty] = moved[0];
    const solPx = priceOnDay(solDays, tx.timestamp, solNow);
    const quoteSol = Math.abs(d.sol) + Math.abs(d.stable) / solPx;
    const quoteUsd = Math.abs(d.sol) * solPx + Math.abs(d.stable);
    if (quoteUsd <= 0) continue;

    const p = pos.get(mint) || { bought: 0, costUsd: 0, costSol: 0, sold: 0, proceedsUsd: 0, proceedsSol: 0, firstBuy: 0, bigBuy: null };
    if (qty > 0 && (d.sol < 0 || d.stable < 0)) {
      p.bought += qty; p.costUsd += quoteUsd; p.costSol += quoteSol;
      if (!p.firstBuy || tx.timestamp < p.firstBuy) p.firstBuy = tx.timestamp;
      if (!p.bigBuy || quoteUsd > p.bigBuy.usd) p.bigBuy = { ts: tx.timestamp, qty, usd: quoteUsd };
    } else if (qty < 0 && (d.sol > 0 || d.stable > 0)) {
      p.sold += -qty; p.proceedsUsd += quoteUsd; p.proceedsSol += quoteSol;
    } else continue;
    pos.set(mint, p);
  }

  const mints = [...pos.keys()];
  const info = mints.length ? await tokensInfo(mints) : new Map<string, TokenInfo>();
  const sym = (m: string) => info.get(m)?.symbol || `${m.slice(0, 4)}…`;

  let realisedUsd = 0, unrealisedUsd = 0, netSol = 0, spentSol = 0, endSol = 0, wins = 0, closed = 0;
  let deadCount = 0, stuckUsd = 0, heldDead = 0;
  const grid: boolean[] = [];
  const radar: Report['radar'] = [];
  let best: { mint: string; roi: number } | null = null;

  for (const [mint, p] of pos) {
    const t = info.get(mint);
    const dead = !t || t.liquidityUsd < DEAD_LIQUIDITY;
    grid.push(dead);
    if (dead) deadCount++;
    if (p.bought <= 0) continue; // only sells in this period: no cost basis, so leave it out of profit

    const soldFrac = Math.min(1, p.sold / p.bought);
    const held = Math.max(0, p.bought - p.sold);
    const heldUsd = held * (t?.priceUsd || 0);
    const proceedsCap = p.sold > p.bought ? p.bought / p.sold : 1;

    if (p.sold > 0) {
      const r = p.proceedsUsd * proceedsCap - p.costUsd * soldFrac;
      realisedUsd += r;
      closed++;
      if (r > 0) wins++;
      const roi = (p.proceedsUsd * proceedsCap) / (p.costUsd * soldFrac) - 1;
      if (p.costUsd * soldFrac >= 10 && (!best || roi > best.roi)) best = { mint, roi };
    }
    unrealisedUsd += heldUsd - p.costUsd * (held / p.bought);
    netSol += p.proceedsSol * proceedsCap - p.costSol + heldUsd / solNow;
    spentSol += p.costSol;
    endSol += p.proceedsSol * proceedsCap + heldUsd / solNow;

    if (dead && held > 0) { heldDead++; stuckUsd += heldUsd; }
    if (!dead && heldUsd >= 1 && t && (t.liquidityUsd < RADAR_LIQUIDITY || (t.change24h ?? 0) < -0.3)) {
      radar.push({ mint, symbol: sym(mint), heldUsd, liquidityUsd: t.liquidityUsd, change24h: t.change24h });
    }
  }

  // Timing checks need candles: the best call plus the five biggest buys (max 6 CoinGecko calls).
  const biggest = [...pos.entries()].filter(([, p]) => p.bigBuy).sort((a, b) => b[1].bigBuy!.usd - a[1].bigBuy!.usd).slice(0, 5).map(([m]) => m);
  const needCandles = [...new Set([...(best ? [best.mint] : []), ...biggest])].filter((m) => info.get(m)?.topPool);
  const candles = new Map<string, Candle[]>();
  await Promise.all(needCandles.map(async (m) => {
    try { candles.set(m, await tokenDailyCandles(info.get(m)!.topPool!, m)); } catch { /* skip token */ }
  }));

  let bestCall: Report['bestCall'] = null;
  if (best) {
    const p = pos.get(best.mint)!;
    const c = (candles.get(best.mint) || []).filter((k) => k.t >= p.firstBuy - 86_400);
    const peak = c.length ? Math.max(...c.map((k) => k.h)) : 0;
    const avgBuy = p.costUsd / p.bought;
    const sold = Math.min(p.sold, p.bought);
    bestCall = {
      mint: best.mint, symbol: sym(best.mint), roi: best.roi, firstBuy: p.firstBuy,
      peakRoi: peak ? peak / avgBuy - 1 : null,
      leftOnTableUsd: peak ? Math.max(0, peak * sold - p.proceedsUsd * (p.sold > p.bought ? p.bought / p.sold : 1)) : 0,
    };
  }

  const nearTop: Report['nearTop'] = [];
  let lateBuys = 0, checked = 0;
  for (const m of biggest) {
    const c = candles.get(m); const b = pos.get(m)!.bigBuy!;
    if (!c?.length) continue;
    checked++;
    const buyPx = b.usd / b.qty;
    const before = c.filter((k) => k.t <= b.ts);
    const ath = before.length ? Math.max(...before.map((k) => k.h)) : 0;
    const weekLow = Math.min(...c.filter((k) => k.t <= b.ts && k.t > b.ts - 7 * 86_400).map((k) => k.l));
    if (Number.isFinite(weekLow) && weekLow > 0 && buyPx >= 2 * weekLow) lateBuys++;
    const now = info.get(m)?.priceUsd || 0;
    if (ath > 0 && buyPx >= 0.9 * ath) nearTop.push({ mint: m, symbol: sym(m), offAth: Math.max(0, 1 - buyPx / ath), sinceBuy: now / buyPx - 1 });
  }

  const winRate = closed ? wins / closed : null;
  const deadShare = mints.length ? deadCount / mints.length : 0;
  const verdict =
    !txs.length ? 'Quiet wallet' :
    bestCall && bestCall.leftOnTableUsd > Math.max(500, Math.abs(realisedUsd) * 0.3) ? 'Sharp eyes, paper hands' :
    checked >= 3 && nearTop.length / checked >= 0.6 ? 'Professional top buyer' :
    deadShare >= 0.6 ? 'Graveyard regular' :
    winRate !== null && winRate >= 0.6 && realisedUsd > 0 ? 'Sniper' :
    netSol < 0 ? 'Should have held SOL' : 'Steady hands';

  const summary: ShareSummary = {
    a: address, p: period.label, r: Math.round(realisedUsd), t: Math.round(netSol * 100) / 100,
    d: deadCount, n: mints.length, v: verdict, ok: verified,
  };
  const s = encodeJson(summary);

  return {
    address, period, verified,
    swaps: txs.length, tokensTouched: mints.length,
    realisedUsd, unrealisedUsd,
    tradingVsHoldSol: netSol, tradingVsHoldUsd: netSol * solNow, solNow,
    holdNowUsd: spentSol * solNow, tradeNowUsd: endSol * solNow,
    feesSol, winRate, bestCall,
    nearTop: nearTop.slice(0, 3), lateBuys, topBuysChecked: checked,
    dead: { count: deadCount, stuckUsd, heldDead },
    grid: grid.slice(0, 120),
    radar: radar.sort((a, b) => a.liquidityUsd - b.liquidityUsd).slice(0, 5),
    verdict,
    share: { s, h: await hmac(`share:${s}`) },
    generatedAt: Date.now(),
  };
}
