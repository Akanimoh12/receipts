'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { Report, short, usd } from '@/lib/shared';
import { Attribution, Logo } from '@/components/ui';

// The reason to come back after December: monthly receipts, rug radar, and checking other wallets.
export default function Home() {
  const router = useRouter();
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const [month, setMonth] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [addr, setAddr] = useState('');
  const me = publicKey?.toBase58();

  useEffect(() => {
    if (!me) return;
    let v: string | undefined;
    try { v = localStorage.getItem(`receipts:v:${me}`) || undefined; } catch {}
    fetch(`/api/report?address=${me}&period=month${v ? `&v=${v}` : ''}`)
      .then(async (r) => { const b = await r.json(); if (!r.ok) throw new Error(b.error); setMonth(b); })
      .catch((e) => setError(e.message));
  }, [me]);

  function check(e: React.FormEvent) {
    e.preventDefault();
    try { router.push(`/r/${new PublicKey(addr.trim()).toBase58()}?period=month`); } catch { setError('That is not a valid Solana address.'); }
  }

  const cards = me ? [
    { label: month?.period.label.toUpperCase() || 'THIS MONTH', value: month ? usd(month.realisedUsd, true) : '…', note: month ? `${month.swaps} swaps` : 'printing', href: `/r/${me}?period=month&own=1` },
    { label: 'LAST MONTH', value: 'Open', note: 'full receipt', href: `/r/${me}?period=lastmonth&own=1` },
    { label: `${new Date().getUTCFullYear()} WRAPPED`, value: 'Open', note: 'year so far', href: `/r/${me}?period=year&own=1` },
  ] : [];

  return (
    <main className="shell">
      <div className="top">
        <Logo />
        {me
          ? <span style={{ fontSize: 12, border: '1px solid var(--line)', borderRadius: 18, padding: '8px 12px' }}>{short(me)}</span>
          : <button className="btn btn-lime" style={{ width: 'auto', height: 40, padding: '0 14px', fontSize: 13 }} onClick={() => setVisible(true)}>Connect</button>}
      </div>

      {me && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row" style={{ alignItems: 'baseline' }}><h2 className="h2">Your receipts</h2><span className="attr">new one every 1st</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            {cards.map((c) => (
              <Link key={c.label} href={c.href} className="mini">
                <span style={{ fontSize: 10, letterSpacing: '.1em', color: 'var(--muted)' }}>{c.label}</span>
                <span style={{ fontFamily: 'var(--head)', fontWeight: 700, fontSize: 19 }}>{c.value}</span>
                <span style={{ marginTop: 'auto', borderTop: '1px dashed var(--rule)', paddingTop: 6, fontSize: 10, color: 'var(--muted)' }}>{c.note}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {me && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 className="h2">Rug radar</h2>
            {month && month.radar.length > 0 && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink)', background: 'var(--alert)', padding: '3px 8px', borderRadius: 10 }}>{month.radar.length} ALERT{month.radar.length > 1 ? 'S' : ''}</span>}
          </div>
          {!month && !error && <div className="attr" style={{ textAlign: 'left' }}>Checking your tokens…</div>}
          {month && month.radar.length === 0 && <div style={{ fontSize: 13, color: 'var(--soft)' }}>Nothing you traded this month is losing liquidity right now.</div>}
          {month?.radar.map((t) => (
            <div key={t.mint} className="card-d">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>${t.symbol} <span style={{ fontWeight: 400, color: 'var(--soft)' }}>· you hold {usd(t.heldUsd)}</span></span>
                <span style={{ fontSize: 12, color: 'var(--alert)' }}>
                  Liquidity {usd(t.liquidityUsd)}{t.change24h !== null ? ` · price ${(t.change24h * 100).toFixed(0)}% in 24h` : ''}
                </span>
              </div>
              <a className="btn btn-ghost" style={{ width: 'auto', padding: '0 14px', height: 44, fontSize: 12 }} href={`https://www.geckoterminal.com/solana/tokens/${t.mint}`} target="_blank" rel="noreferrer">Review</a>
            </div>
          ))}
        </section>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="h2">Check anyone&apos;s receipts</h2>
        <form className="field" onSubmit={check}>
          <label htmlFor="check" style={{ color: 'var(--soft)' }}>A caller&apos;s wallet, a friend, a whale</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="check" className="input input-d" placeholder="Paste a Solana address" value={addr} onChange={(e) => { setAddr(e.target.value); setError(''); }} />
            <button type="submit" className="btn btn-lime" style={{ width: 76, height: 46, fontSize: 13 }}>Check</button>
          </div>
        </form>
        <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--soft)' }}>Wallets you check print as <strong>unverified</strong>. Only the owner can add the verified stamp.</div>
      </section>

      {error && <div className="err">{error}</div>}
      <div style={{ marginTop: 'auto' }}><Attribution /></div>
    </main>
  );
}
