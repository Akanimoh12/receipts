import { ImageResponse } from 'next/og';
import { checkHmac, decodeJson } from '@/lib/sign';
import { short, usd, sol, type ShareSummary } from '@/lib/shared';

export const runtime = 'edge';

// 1200×630 share image. Only renders numbers whose signature checks out.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const s = url.searchParams.get('s') || '';
  const ok = await checkHmac(`share:${s}`, url.searchParams.get('h'));
  const sum = ok ? decodeJson<ShareSummary>(s) : null;

  const row = (k: string, v: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30 }}>
      <span>{k}</span>
      <span style={{ fontWeight: 700 }}>{v}</span>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#0F100D', alignItems: 'center', justifyContent: 'center', fontFamily: 'monospace' }}>
        <div style={{ width: 760, display: 'flex', flexDirection: 'column', gap: 18, background: '#F3EFE4', color: '#161614', padding: '40px 48px', transform: 'rotate(-1.5deg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 34, fontWeight: 700, letterSpacing: 8 }}>
            <span>RECEIPTS</span>
            {sum?.ok ? <span style={{ fontSize: 20, color: '#B42E1B', border: '3px solid #B42E1B', padding: '4px 10px', letterSpacing: 3 }}>VERIFIED OWNER</span> : null}
          </div>
          {sum ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', fontSize: 24, color: '#5E5B52' }}>{`${short(sum.a)} · ${sum.p}`}</div>
              <div style={{ display: 'flex', borderTop: '3px dashed #161614' }} />
              {row('REALISED PROFIT', usd(sum.r, true))}
              {row('VS JUST HOLDING SOL', sol(sum.t))}
              {row('DEAD TOKENS', `${sum.d} of ${sum.n}`)}
              <div style={{ display: 'flex', borderTop: '3px dashed #161614' }} />
              <div style={{ display: 'flex', fontSize: 44, fontWeight: 700 }}>{sum.v}</div>
            </div>
          ) : (
            <div style={{ display: 'flex', fontSize: 34 }}>The honest report on any Solana wallet.</div>
          )}
          <div style={{ display: 'flex', fontSize: 18, color: '#5E5B52' }}>Price and onchain data by CoinGecko</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
