import { ACTIONS_CORS_HEADERS, ActionGetResponse, ActionPostRequest, createPostResponse } from '@solana/actions';
import { PublicKey } from '@solana/web3.js';
import { buildTx, stampInstruction, tipInstruction } from '@/lib/tx';
import { checkHmac, decodeJson } from '@/lib/sign';
import { short, usd, type ShareSummary } from '@/lib/shared';

const headers = ACTIONS_CORS_HEADERS;

function origin(req: Request) {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
}

export async function GET(req: Request, { params }: { params: { address: string } }) {
  const url = new URL(req.url);
  const s = url.searchParams.get('s') || '';
  const h = url.searchParams.get('h') || '';
  const sum = (await checkHmac(`share:${s}`, h)) ? decodeJson<ShareSummary>(s) : null;
  const base = origin(req);
  const qs = `s=${encodeURIComponent(s)}&h=${encodeURIComponent(h)}`;

  const payload: ActionGetResponse = {
    type: 'action',
    icon: `${base}/api/og?${qs}`,
    title: `Receipts for ${short(params.address)}`,
    description: sum
      ? `${sum.p}: ${usd(sum.r, true)} realised, ${sum.d} of ${sum.n} tokens dead. Verdict: ${sum.v}.${sum.ok ? ' Verified owner.' : ''}`
      : 'The honest report on a Solana wallet.',
    label: 'Stamp',
    links: {
      actions: [
        { type: 'transaction', label: 'Stamp this receipt onchain', href: `/api/actions/receipt/${params.address}?act=stamp&${qs}` },
        { type: 'transaction', label: 'Tip 0.01 SOL', href: `/api/actions/receipt/${params.address}?act=tip&${qs}` },
      ],
    },
  };
  return Response.json(payload, { headers });
}

export const OPTIONS = async () => new Response(null, { headers });

export async function POST(req: Request, { params }: { params: { address: string } }) {
  const url = new URL(req.url);
  const act = url.searchParams.get('act');
  const h = url.searchParams.get('h') || 'unsigned';
  const body = (await req.json().catch(() => ({}))) as ActionPostRequest;

  let account: PublicKey;
  try {
    account = new PublicKey(body.account);
    new PublicKey(params.address);
  } catch {
    return Response.json({ message: 'Invalid account' }, { status: 400, headers });
  }

  const ix = act === 'tip' ? tipInstruction(account, params.address, 0.01) : stampInstruction(account, params.address, h);
  const transaction = await buildTx(account, [ix]);
  const payload = await createPostResponse({
    fields: {
      type: 'transaction',
      transaction,
      message: act === 'tip' ? `Tipped ${short(params.address)} 0.01 SOL` : 'Receipt stamped on Solana',
    },
  });
  return Response.json(payload, { headers });
}
