# Receipts

**The honest report on any Solana wallet, for any period.**

**[Live app](https://receipts-jet-zeta.vercel.app/)** · **[Video demo (YouTube)](https://youtu.be/ES7IX2ZF7Pg)** · **[Source](https://github.com/Akanimoh12/receipts)**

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

## Try it in 30 seconds

No install needed:

1. Open **https://receipts-jet-zeta.vercel.app/**.
2. Paste any active Solana trading wallet address, or connect your own wallet.
3. Pick a period: **Wrapped** (this year), **This month**, **Last 7 days**, **Lifetime** (last 2 years) or **Custom**.
4. Scroll through the report, then share the receipt.

If a short period shows no trades, try **Lifetime** or another wallet.

## Run it locally

### What you need

- **Node.js 18.18 or newer** (Node 20 recommended) and npm
- **Git**
- Three keys, all free:

| Key | Where to get it |
|---|---|
| CoinGecko API key | Sign up and create a free **Demo** key at [coingecko.com/en/developers/dashboard](https://www.coingecko.com/en/developers/dashboard). A paid or hackathon **Analyst** key also works. |
| Helius API key | Sign up at [helius.dev](https://helius.dev). The free tier is enough. |
| `RECEIPTS_SECRET` | Any long random string. Make one with `openssl rand -hex 32`. |

### Steps

```bash
# 1. Get the code
git clone https://github.com/Akanimoh12/receipts.git
cd receipts

# 2. Install dependencies
npm install

# 3. Create your local env file
cp .env.example .env.local
```

4. Open `.env.local` and fill in `COINGECKO_API_KEY`, `HELIUS_API_KEY` and `RECEIPTS_SECRET`. The other values already work for local use.

```bash
# 5. Start the app
npm run dev
```

6. Open **http://localhost:3000**, paste a wallet address and pick a period.

`.env.local` is git-ignored, so your keys stay on your machine. If you change it while the dev server is running, restart `npm run dev`.

To run the production build instead:

```bash
npm run build
npm start        # http://localhost:3000
```

### Environment variables

| Variable | Required | What it is |
|---|---|---|
| `COINGECKO_API_KEY` | Yes | CoinGecko Demo (free), Analyst or Pro key. Server-only. |
| `COINGECKO_API_BASE` | No | `https://api.coingecko.com/api/v3` for a Demo key (the default), `https://pro-api.coingecko.com/api/v3` for a paid or Analyst key. The right header is picked automatically. |
| `HELIUS_API_KEY` | Yes | Used to read parsed swap history. Server-only. |
| `RECEIPTS_SECRET` | Yes | Random string that signs "verified owner" tokens and share images. |
| `NEXT_PUBLIC_SOLANA_RPC` | No | RPC for the browser wallet and Blink transactions. Defaults to `https://api.mainnet-beta.solana.com`. |
| `NEXT_PUBLIC_APP_URL` | No locally, yes when deployed | Your app's URL, with no trailing slash. Used in share links. Defaults to `http://localhost:3000`. |

Never prefix the server-only keys with `NEXT_PUBLIC_`: that would send them to the browser.

### Troubleshooting

| You see | Fix |
|---|---|
| `COINGECKO_API_KEY is not set`, `HELIUS_API_KEY is not set` or `RECEIPTS_SECRET is not set` | The value is missing from `.env.local`. Add it and restart the dev server. |
| `CoinGecko 401` or `CoinGecko 400` | The key and the base URL don't match. A Demo key needs `https://api.coingecko.com/api/v3`. An Analyst or Pro key needs `https://pro-api.coingecko.com/api/v3`. |
| `CoinGecko 429` | You hit the rate limit. Wait a minute and retry. Results are cached, so repeat views don't make new calls. |
| `Helius 401` | Check `HELIUS_API_KEY`. |
| The report is empty | The wallet made no swaps in that period. Try **Lifetime** or another wallet. |

## Deploy your own copy to Vercel

1. Fork this repo on GitHub.
2. In Vercel, go to **Add New → Project → Import** and select your fork. The framework is detected as Next.js.
3. Add the environment variables from the table above. Set `NEXT_PUBLIC_APP_URL` to your Vercel URL, for example `https://your-app.vercel.app`.
4. Deploy. The report route asks for up to 60 seconds (`maxDuration`) for big wallets.

### Testing the Blink

Blinks need a public URL, so test them on a deployed copy, not on localhost:
- Paste a receipt link (`https://<your-app>/r/<wallet-address>`) into [dial.to](https://dial.to), or
- post it on X and view it with a Blink-enabled wallet extension such as Phantom or Backpack.

You should see two buttons: **Stamp this receipt onchain** and **Tip 0.01 SOL**. Both send real mainnet transactions.

## How CoinGecko API is used

CoinGecko data drives every number on the receipt. All calls are in [`lib/coingecko.ts`](lib/coingecko.ts) and run on the server, so the key never reaches the browser.

| Endpoint | Used for |
|---|---|
| `/coins/solana/market_chart/range` | Daily SOL/USD history, used to price each swap on the day it happened |
| `/simple/price?ids=solana` | Today's SOL price, used for "versus just holding SOL" |
| `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Price, top pool, liquidity and 24h change for every token traded. Drives **dead tokens**, **money stuck** and **rug radar**. |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day` | Daily candles for the best call and the 5 biggest buys. Drives **left on the table**, **bought near the top** and **bought after it doubled**. |

Responses are cached: Next's fetch cache (1 minute to 1 hour, depending on the endpoint) plus a 10-minute in-memory cache of finished reports. That keeps viral sharing inside the rate limit. CoinGecko is credited on every screen and on the share image.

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
- Lifetime and custom reports cover at most the last 2 years.
- Very active wallets are capped at about 2,500 recent swaps per report.

## Tech stack

Next.js 14 (App Router), React 18, TypeScript, Solana Wallet Adapter, `@solana/web3.js`, `@solana/actions`, CoinGecko API, Helius API.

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
components/
  ReceiptFlow.tsx   Providers.tsx   ui.tsx
lib/
  coingecko.ts   helius.ts   report.ts   tx.ts   sign.ts   period.ts   shared.ts   cache.ts
```

## What was built during the hackathon

Everything. This is a new project started on 1 Dec 2026.
