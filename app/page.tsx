'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { PERIODS, PeriodId } from '@/lib/shared';
import { Attribution, Logo } from '@/components/ui';

export default function Landing() {
  const router = useRouter();
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const [period, setPeriod] = useState<PeriodId>('year');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [addr, setAddr] = useState('');
  const [wantConnect, setWantConnect] = useState(false);
  const [err, setErr] = useState('');

  const qs = () => `period=${period}${period === 'custom' ? `&from=${from}&to=${to}` : ''}`;

  // After the wallet modal connects, go straight to the receipt.
  useEffect(() => {
    if (wantConnect && publicKey) router.push(`/r/${publicKey.toBase58()}?${qs()}&own=1`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantConnect, publicKey]);

  function connect() {
    if (publicKey) return router.push(`/r/${publicKey.toBase58()}?${qs()}&own=1`);
    setWantConnect(true);
    setVisible(true);
  }

  function check(e: React.FormEvent) {
    e.preventDefault();
    try {
      const pk = new PublicKey(addr.trim());
      router.push(`/r/${pk.toBase58()}?${qs()}`);
    } catch {
      setErr('That is not a valid Solana address.');
    }
  }

  return (
    <main className="shell">
      <div className="top">
        <Logo />
        <a href="/home" style={{ fontSize: 13, textDecoration: 'none', padding: '12px 0' }}>My receipts</a>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1 className="h1">Show your receipts.</h1>
        <p className="lede">The honest report on any Solana wallet. What you made, what holding SOL would have made, and every token that died on you.</p>
      </div>

      <div className="paper">
        <div className="label">PRINT A RECEIPT FOR</div>
        <div className="pills">
          {PERIODS.map((p) => (
            <button key={p.id} className={`pill ${period === p.id ? 'on' : ''}`} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="from">From</label>
              <input id="from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="to">To</label>
              <input id="to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        )}
        <button className="btn btn-ink" onClick={connect}>
          {publicKey ? 'Print my receipt' : 'Connect Solana wallet'}
        </button>
        <div className="or">OR CHECK ANY WALLET</div>
        <form className="field" onSubmit={check}>
          <label htmlFor="addr">Paste a Solana address</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="addr" className="input" placeholder="7xKX…9fQm" value={addr} onChange={(e) => { setAddr(e.target.value); setErr(''); }} />
            <button className="btn-ghost-ink" style={{ borderRadius: 4, fontWeight: 700 }} type="submit">Check</button>
          </div>
          {err && <span style={{ color: 'var(--stamp)', fontSize: 12 }}>{err}</span>}
        </form>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 12, lineHeight: 1.5, color: 'var(--soft)' }}>
        <span className="stamp" style={{ fontSize: 10, padding: '3px 6px', transform: 'rotate(-4deg)', color: 'var(--alert)', borderColor: '#e0573f' }}>VERIFIED</span>
        <span>Connect and sign a free message to prove the wallet is yours. Pasted wallets print as unverified.</span>
      </div>

      <div style={{ marginTop: 'auto' }}>
        <Attribution />
      </div>
    </main>
  );
}
