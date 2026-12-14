'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { Report, short, usd, pct, sol, verifyMessage } from '@/lib/shared';
import { buildTx, stampInstruction } from '@/lib/tx';
import { Attribution, CloseIcon } from './ui';

type Props = { address: string; period: string; from?: string; to?: string; v?: string; own: boolean };

const tokenKey = (a: string) => `receipts:v:${a}`;
function savedToken(a: string) {
  try { return localStorage.getItem(tokenKey(a)) || undefined; } catch { return undefined; }
}

export default function ReceiptFlow({ address, period, from, to, v, own }: Props) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [slide, setSlide] = useState(0);
  const [token, setToken] = useState<string | undefined>(v);

  const load = useCallback(async (tok?: string) => {
    setError('');
    const q = new URLSearchParams({ address, period });
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (tok) q.set('v', tok);
    const res = await fetch(`/api/report?${q}`);
    const body = await res.json();
    if (!res.ok) return setError(body.error || 'Could not build the receipt.');
    setReport(body);
  }, [address, period, from, to]);

  useEffect(() => {
    const tok = v || savedToken(address);
    setToken(tok);
    load(tok);
  }, [address, v, load]);

  const next = () => setSlide((s) => Math.min(3, s + 1));

  return (
    <main className="shell">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="progress">{[0, 1, 2, 3].map((i) => <div key={i} className={i <= slide ? 'on' : ''} />)}</div>
        <div className="top">
          <span style={{ fontSize: 12, color: 'var(--soft)' }}>{report?.period.label || 'Printing'} · {short(address)}</span>
          <Link href="/" aria-label="Close" style={{ display: 'flex', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -12 }}><CloseIcon /></Link>
        </div>
      </div>

      {error && <div className="err">{error}</div>}
      {!report && !error && (
        <div className="printing"><div className="slip" />Printing your receipt. Reading every swap…</div>
      )}

      {report && report.swaps === 0 && (
        <div className="slide">
          <h1 className="h1" style={{ fontSize: 38 }}>No swaps in this period.</h1>
          <p className="lede">Try Lifetime, or a different wallet.</p>
          <Link className="btn btn-lime" href="/">Back</Link>
        </div>
      )}

      {report && report.swaps > 0 && slide === 0 && <BottomLine r={report} onNext={next} />}
      {report && report.swaps > 0 && slide === 1 && <Calls r={report} onNext={next} />}
      {report && report.swaps > 0 && slide === 2 && <Graveyard r={report} onNext={next} />}
      {report && report.swaps > 0 && slide === 3 && (
        <ReceiptCard r={report} own={own} token={token} onVerified={(t) => { setToken(t); try { localStorage.setItem(tokenKey(address), t); } catch {} load(t); }} />
      )}
    </main>
  );
}

function Next({ label, onNext, what }: { label: string; onNext: () => void; what?: string }) {
  return (
    <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <button className="btn btn-lime" onClick={onNext}>{label}</button>
      <Attribution what={what} />
    </div>
  );
}

function BottomLine({ r, onNext }: { r: Report; onNext: () => void }) {
  const you = r.tradeNowUsd;
  const hold = r.holdNowUsd;
  const max = Math.max(you, hold, 1);
  return (
    <section className="slide">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="label-d">YOUR {r.period.label.toUpperCase()} BOTTOM LINE</div>
        <div className="big" style={{ color: r.realisedUsd < 0 ? 'var(--alert)' : 'var(--lime)' }}>{usd(r.realisedUsd, true)}</div>
        <div style={{ fontSize: 13, color: 'var(--soft)' }}>realised profit · {r.swaps} swaps · {r.tokensTouched} tokens</div>
      </div>
      <div className="paper">
        <div className="label">VERSUS JUST HOLDING YOUR SOL</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row"><span>What your trades are worth today</span><strong>{usd(you)}</strong></div>
            <div className="bar"><div style={{ width: `${(you / max) * 100}%` }} /></div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row"><span>The SOL you spent, if held</span><strong>{usd(hold)}</strong></div>
            <div className="bar"><div className="hatch" style={{ width: `${(hold / max) * 100}%` }} /></div>
          </div>
        </div>
        <div className="rule" style={{ fontFamily: 'var(--head)', fontSize: 20, fontWeight: 700, lineHeight: 1.25 }}>
          {r.tradingVsHoldSol < 0
            ? <>Trading cost you <span className="neg">{sol(r.tradingVsHoldSol, false)}</span>, about {usd(Math.abs(r.tradingVsHoldUsd))}, versus doing nothing.</>
            : <>Trading beat holding by <span>{sol(r.tradingVsHoldSol, false)}</span>, about {usd(r.tradingVsHoldUsd)}.</>}
        </div>
      </div>
      <p className="lede" style={{ fontSize: 13 }}>Profit prices each trade on the day it happened. The bars value everything at today's SOL price, sales plus the bags you still hold.</p>
      <Next label="Next: your calls" onNext={onNext} what="Price data" />
    </section>
  );
}

function Calls({ r, onNext }: { r: Report; onNext: () => void }) {
  const b = r.bestCall;
  return (
    <section className="slide">
      <h1 className="h1" style={{ fontSize: 38, lineHeight: 1.05 }}>{r.verdict}.</h1>
      {b ? (
        <div className="paper" style={{ gap: 10, padding: '18px 20px' }}>
          <div className="row"><span className="label">BEST CALL</span><span className="label">bought {new Date(b.firstBuy * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></div>
          <div className="row" style={{ fontFamily: 'var(--head)', fontWeight: 700, fontSize: 30 }}><span>${b.symbol}</span><span>{pct(b.roi)}</span></div>
          <div className="rule">
            {b.peakRoi !== null && b.peakRoi > b.roi
              ? <>It went on to <strong>{pct(b.peakRoi)}</strong> from your entry. Holding to the peak was worth <strong>{usd(b.leftOnTableUsd)}</strong> more.</>
              : <>You sold close to the top. Nicely done.</>}
          </div>
        </div>
      ) : (
        <div className="paper"><div className="label">BEST CALL</div><div className="rule">No closed trades over $10 in this period yet.</div></div>
      )}
      <div className="paper" style={{ gap: 12, padding: '18px 20px' }}>
        <div className="label">BOUGHT NEAR THE TOP</div>
        {r.nearTop.length ? r.nearTop.map((t) => (
          <div key={t.mint} className="row"><span>${t.symbol}</span><span style={{ color: 'var(--muted)' }}>{pct(t.offAth, false)} off ATH</span><strong className={t.sinceBuy < 0 ? 'neg' : ''}>{pct(t.sinceBuy)}</strong></div>
        )) : <div className="row"><span>None of your biggest buys were near the top.</span></div>}
        {r.topBuysChecked > 0 && (
          <div className="rule">{r.lateBuys} of your {r.topBuysChecked} biggest buys came after the price had already doubled that week.</div>
        )}
      </div>
      <Next label="Next: the graveyard" onNext={onNext} what="Price data" />
    </section>
  );
}

function Graveyard({ r, onNext }: { r: Report; onNext: () => void }) {
  return (
    <section className="slide">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="label-d">THE GRAVEYARD</div>
        <div style={{ fontFamily: 'var(--head)', fontWeight: 700, fontSize: 34, lineHeight: 1.1 }}>
          <span style={{ color: 'var(--lime)' }}>{r.dead.count} of {r.tokensTouched}</span> tokens you traded are now dead.
        </div>
      </div>
      <div className="paper">
        <div className="graves" role="img" aria-label={`${r.tokensTouched} tokens: ${r.dead.count} dead`}>
          {r.grid.map((d, i) => <div key={i} className={`grave ${d ? 'dead' : ''}`} style={{ animation: `rise .3s ${i * 0.015}s both` }} />)}
        </div>
        <div className="rule">
          Dead means under $1,000 of liquidity left in its top pool.
          {r.dead.heldDead > 0 ? <> You still hold {r.dead.heldDead} of them: <strong>{usd(r.dead.stuckUsd)} stuck</strong>.</> : null}
        </div>
      </div>
      {r.radar.length > 0 && (
        <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--soft)' }}>
          Rug radar: {r.radar.map((t) => `$${t.symbol}`).join(', ')} {r.radar.length === 1 ? 'has' : 'have'} thin or falling liquidity. Check them on your home page.
        </div>
      )}
      <Next label="Print my receipt" onNext={onNext} what="Pool and liquidity data" />
    </section>
  );
}

function ReceiptCard({ r, own, token, onVerified }: { r: Report; own: boolean; token?: string; onVerified: (t: string) => void }) {
  const { publicKey, signMessage, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');

  const base = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const shareQs = `period=${r.period.id}&s=${encodeURIComponent(r.share.s)}&h=${encodeURIComponent(r.share.h)}`;
  const shareUrl = `${base}/r/${r.address}?${shareQs}`;
  const actionUrl = `${base}/api/actions/receipt/${r.address}?s=${encodeURIComponent(r.share.s)}&h=${encodeURIComponent(r.share.h)}`;
  const isOwner = publicKey?.toBase58() === r.address;

  const lines: [string, string][] = [
    ['SWAPS', String(r.swaps)],
    ['TOKENS TRADED', String(r.tokensTouched)],
    ['REALISED PROFIT', usd(r.realisedUsd, true)],
    ['VS JUST HOLDING SOL', sol(r.tradingVsHoldSol)],
    ...(r.bestCall ? [[`BEST CALL  $${r.bestCall.symbol}`, pct(r.bestCall.roi)] as [string, string]] : []),
    ...(r.bestCall?.leftOnTableUsd ? [['LEFT ON THE TABLE', usd(r.bestCall.leftOnTableUsd)] as [string, string]] : []),
    ['DEAD TOKENS', `${r.dead.count} (${r.tokensTouched ? Math.round((r.dead.count / r.tokensTouched) * 100) : 0}%)`],
    ['FEES PAID', `${r.feesSol.toFixed(2)} SOL`],
  ];

  async function verify() {
    if (!publicKey) return setVisible(true);
    if (!signMessage) return setNote('This wallet cannot sign messages.');
    try {
      setBusy('verify');
      const ts = Date.now();
      const sig = await signMessage(new TextEncoder().encode(verifyMessage(r.address, ts)));
      const res = await fetch('/api/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: r.address, ts, signature: btoa(String.fromCharCode(...sig)) }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      onVerified(body.token);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Signing failed.');
    } finally { setBusy(''); }
  }

  async function stamp() {
    if (!publicKey) return setVisible(true);
    try {
      setBusy('stamp');
      const tx = await buildTx(publicKey, [stampInstruction(publicKey, r.address, r.share.h)], connection);
      const sig = await sendTransaction(tx, connection);
      setNote(`Stamped onchain. Tx ${sig.slice(0, 8)}…`);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Transaction failed.');
    } finally { setBusy(''); }
  }

  const tweet = `My ${r.period.label} receipt on Solana: ${usd(r.realisedUsd, true)} realised, ${r.dead.count} dead tokens. Verdict: ${r.verdict}.`;

  return (
    <section className="slide" style={{ gap: 18 }}>
      <div className="receipt">
        <div className="edge-t" />
        <div className="receipt-body">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <div style={{ fontWeight: 700, letterSpacing: '.24em', fontSize: 16 }}>RECEIPTS</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>onchain · solana · {r.period.label.toLowerCase()}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: 'var(--muted)' }}>
            <div className="row" style={{ fontSize: 12 }}><span>WALLET</span><span>{short(r.address)}</span></div>
            <div className="row" style={{ fontSize: 12 }}><span>FROM</span><span>{new Date(r.period.from * 1000).toISOString().slice(0, 10)}</span></div>
            <div className="row" style={{ fontSize: 12 }}><span>PRINTED</span><span>{new Date(r.generatedAt).toISOString().slice(0, 10)}</span></div>
          </div>
          <div style={{ borderTop: '1.5px dashed var(--ink)' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {lines.map(([k, val]) => <div key={k} className="row"><span>{k}</span><strong>{val}</strong></div>)}
          </div>
          <div style={{ borderTop: '1.5px dashed var(--ink)' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 11, color: 'var(--muted)' }}>VERDICT</span>
              <span style={{ fontFamily: 'var(--head)', fontWeight: 700, fontSize: 22, lineHeight: 1.1 }}>{r.verdict}</span>
            </div>
            {r.verified ? <div className="stamp">VERIFIED<br />OWNER</div> : <div className="stamp grey">UN-<br />VERIFIED</div>}
          </div>
          <div className="barcode" aria-hidden="true" />
          <div className="row" style={{ fontSize: 10, color: 'var(--muted)' }}><span>data: CoinGecko</span><span>{base.replace(/^https?:\/\//, '')}</span></div>
        </div>
        <div className="edge-b" />
      </div>

      {!r.verified && (own || isOwner) && (
        <button className="btn btn-ghost" onClick={verify} disabled={busy === 'verify'}>
          {busy === 'verify' ? 'Check your wallet…' : publicKey ? 'Sign to verify I own this wallet (free)' : 'Connect to verify ownership'}
        </button>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <a className="btn btn-lime" target="_blank" rel="noreferrer" href={`https://x.com/intent/post?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(shareUrl)}`}>
          Share on X, with Blink buttons
        </a>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <button className="btn btn-ghost" onClick={stamp} disabled={busy === 'stamp'}>{busy === 'stamp' ? 'Signing…' : 'Stamp onchain'}</button>
          <a className="btn btn-ghost" style={{ borderColor: 'var(--muted)', fontWeight: 400 }} href={`/api/og?s=${encodeURIComponent(r.share.s)}&h=${encodeURIComponent(r.share.h)}`} download={`receipt-${short(r.address)}.png`}>Save image</a>
        </div>
        <div style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--dim)' }}>
          Your post becomes a Blink: people with a Solana wallet can stamp your receipt or tip you right from the post.{' '}
          <a href={`https://dial.to/?action=solana-action:${encodeURIComponent(actionUrl)}`} target="_blank" rel="noreferrer">Preview the Blink</a>
        </div>
        {note && <div style={{ fontSize: 12, color: 'var(--soft)' }}>{note}</div>}
      </div>

      <Link href="/home" style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 48, borderTop: '1px solid var(--line)', textDecoration: 'none', fontSize: 13 }}>
        Get a fresh receipt every month <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
