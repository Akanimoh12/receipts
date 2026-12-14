# Receipts

**The honest report on any Solana wallet, for any period.**

Connect a wallet, or paste any address, and Receipts prints what actually happened:
- **Bottom line:** realised profit, and whether trading beat simply holding the SOL you spent.
- **Your calls:** your best call, what you left on the table by selling early, and the buys you made near the top.
- **The graveyard:** how many of the tokens you traded are now dead, and how much money is stuck in them.
- **The receipt:** one shareable card. On X it works as a **Blink**, so people can stamp it onchain or tip you without leaving the post.

The yearly "Wrapped" is the launch moment. After that, people come back for:
- monthly receipts
- **rug radar** (tokens you hold that are losing liquidity)
- checking other wallets, such as a caller's, before following their trades

Built for the CoinGecko Analytics track of the Solana hackathon (Superteam Earn). The whole project was built from 1 Dec 2026.

## Screenshots

<!-- Add 2–4 screenshots or GIFs here, e.g. docs/connect.png, docs/bottom-line.png, docs/graveyard.png, docs/receipt.png -->

## Run it locally

You need Node 18.18+ and three keys:
- a CoinGecko API key: the free Demo key works, and so does the hackathon Analyst key
- a [Helius](https://helius.dev) API key (the free tier is fine)
- any random secret

```bash
git clone <your-repo-url> receipts && cd receipts
npm install
cp .env.example .env.local    # then fill in the values
npm run dev                   # http://localhost:3000
```

| Variable | What it is |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko Demo (free), Analyst or Pro key. Server-only. |
| `COINGECKO_API_BASE` | `https://api.coingecko.com/api/v3` for a Demo key, `https://pro-api.coingecko.com/api/v3` for a paid or Analyst key. The right header is picked automatically. |
| `HELIUS_API_KEY` | Used to read parsed swap history. Server-only. |
| `RECEIPTS_SECRET` | Random string that signs "verified owner" tokens and share images (`openssl rand -hex 32`). |
| `NEXT_PUBLIC_SOLANA_RPC` | RPC for the browser wallet and Blink transactions. |
| `NEXT_PUBLIC_APP_URL` | Your deployed URL, with no trailing slash. |

To try it, paste any active Solana trading wallet on the home page and pick **Last 7 days** or **This month**.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, go to **Add New → Project → Import** and select the repo. The framework is detected as Next.js.
3. Add the environment variables above. Set `NEXT_PUBLIC_APP_URL` to the Vercel URL.
4. Deploy. The report route asks for up to 60 seconds (`maxDuration`) for big wallets.

## How CoinGecko API is used

CoinGecko data drives every number on the receipt. All calls are in [`lib/coingecko.ts`](lib/coingecko.ts) and run on the server, so the key never reaches the browser.

| Endpoint | Used for |
|---|---|
| `/coins/solana/market_chart/range` | Daily SOL/USD history, used to price each swap on the day it happened |
| `/simple/price?ids=solana` | Today's SOL price, used for "versus just holding SOL" |
| `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Price, top pool, liquidity and 24h change for every token traded. Drives **dead tokens**, **money stuck** and **rug radar**. |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day` | Daily candles for the best call and the 5 biggest buys. Drives **left on the table**, **bought near the top** and **bought after it doubled**. |

Responses are cached: Next's fetch cache (5 minutes to 1 hour) plus a 10-minute in-memory cache of finished reports. That keeps viral sharing inside the rate limit. CoinGecko is credited on every screen and on the share image.

## How Solana is used

- **Onchain data:** each wallet's Solana swap history (via Helius' parsed transactions) is the raw material for the whole report.
- **Wallet connect and signing:** users connect with Phantom, Backpack, Solflare or any Wallet Standard wallet. They then sign a free message to prove ownership (`/api/verify`, checked with ed25519). Their receipt gets a *Verified owner* stamp; pasted wallets print as *unverified*.
- **Solana Actions and Blinks:** `actions.json` maps every `/r/<address>` share link to `/api/actions/receipt/<address>`. On X (with a Blink-enabled wallet extension) or on dial.to, the shared post shows two buttons:
  - **Stamp this receipt onchain:** a Memo program transaction that writes the receipt's signed hash to Solana
  - **Tip 0.01 SOL** to the wallet owner
- **In-app transaction:** the owner can also stamp their receipt from the app with their own wallet.

## How the numbers are worked out

- **Realised profit:** sales minus the cost of the tokens sold, in USD at the day of each trade. Tokens bought before the period started are left out, because their cost isn't known.
- **Versus just holding SOL:** everything is valued at today's SOL price. The first figure is what your trades turned into (sales plus open bags); the second is the SOL you spent on buys, if you had kept it.
- **Dead token:** less than $1,000 of liquidity left in its top pool.
- **Bought near the top:** a big buy within 10% of the token's all-time high up to that day.
- **Rug radar:** tokens you still hold with under $10k of liquidity, or a 24h price drop of more than 30%.

Limitations:
- Token-to-token swaps are counted but not priced.
- Lifetime reports cover the last 2 years.
- Very active wallets are capped at about 2,500 recent swaps per report.

## Project layout

```
app/
  page.tsx                          Connect / paste a wallet, pick a period
  r/[address]/page.tsx              The story (bottom line → calls → graveyard → receipt)
  home/page.tsx                     Monthly receipts, rug radar, check any wallet
  api/report/route.ts               Builds a report (server-side, cached)
  api/verify/route.ts               Verifies the ownership signature
  api/og/route.tsx                  Share image (signed numbers only)
  api/actions/receipt/[address]/    Solana Action behind the Blink
  actions.json/route.ts             Blink URL mapping
lib/
  coingecko.ts   helius.ts   report.ts   tx.ts   sign.ts   period.ts   shared.ts
```

## What was built during the hackathon

Everything. This is a new project started on 1 Dec 2026.
