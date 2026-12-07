<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/sawa-logo-dark.svg">
    <img alt="Sawa" src="brand/sawa-logo.svg" width="320">
  </picture>
</p>

# Sawa

**Swap tokens face to face at the fair mid price.** Two people in the same room agree a trade at the
CoinGecko rate both phones show, and settle it in one Solana transaction that both wallets sign: either
both sides move or neither does.

For a thin long-tail token, a DEX sale can lose several percent to slippage. Trading directly with someone
at the mid price avoids that, as long as both people trust the rate and neither can cheat. Sawa supplies
both: a rate each phone fetches on its own, and a transaction each phone checks before signing.

*Sawa is Swahili for "okay" and "equal".*

Built for the Solana Mobile track. Scaffolded with `npx solana-mobile@latest create` (template
`expo-kit-wallet`).

## Download

**[Download the Android APK (v0.1.4, 55 MB)](https://github.com/Antismart/sawa/releases/download/v0.1.4/sawa-0.1.4-arm64.apk)**
for phones and Apple Silicon emulators
([release notes](https://github.com/Antismart/sawa/releases/tag/v0.1.4)).

On an Intel or AMD emulator, use the
[universal APK (167 MB)](https://github.com/Antismart/sawa/releases/download/v0.1.4/sawa-0.1.4.apk) instead.
Both are signed with the same key.

- Runs on Solana **devnet**, with SOL and Circle devnet USDC.
- Needs a Mobile Wallet Adapter wallet on the phone: Phantom, Solflare, or Solana Mobile's Fake Wallet
  (`npx solana-mobile@latest device install fakewallet`).
- Prices come from the live proxy at `https://sawa-proxy.vercel.app`; the APK contains no API key.
- The universal APK is larger because it carries native code for all four CPU types (arm64, armeabi-v7a,
  x86, x86_64); a phone only uses one.

## How it works

| Step | Phone A (makes the offer)                          | Phone B (accepts)                                                     |
| ---- | -------------------------------------------------- | --------------------------------------------------------------------- |
| 1    | Connect wallet (Mobile Wallet Adapter)             | Connect wallet                                                        |
| 2    | Pick what to give, how much, and what to get back  |                                                                       |
| 3    | Rate card: mid price, estimated DEX exit, KES value |                                                                       |
| 4    | Show **offer code** (QR #1, unsigned terms)        | Scan it                                                               |
| 5    |                                                    | Own rate card, fetched independently; drift from A's rate flagged     |
| 6    |                                                    | Build the swap, **sign** through MWA, show **signed code** (QR #2)    |
| 7    | Scan it; decode and check every instruction        |                                                                       |
| 8    | **Sign** as fee payer and submit                   | Sees the swap land                                                    |
| 9    | Receipt: rate, source, time, transaction link      | Same receipt                                                          |

Why two codes: a Solana transaction names both wallets before anyone signs, so A's offer has to reach B
before B can build what both will sign. B signs first, A signs last and pays the fee.

**Neither phone trusts the other's screen.** B re-reads token decimals from chain and fetches its own
CoinGecko rate. A decodes the exact bytes B signed and refuses anything other than: one transfer each way
between the two signers, token-account creation paid by A, and one Sawa memo. Amounts, tokens and the rate
stamp must match A's offer exactly. The agreed rate, fiat value and time are written into the memo, so the
receipt lives on chain with the trade.

## Repository

```
app/      Expo app (Android), from the official Solana Mobile template
  src/features/sawa/core/   transaction builder + strict inspector (shared with the gate test)
  src/features/sawa/        screens: offer, scan, accept, confirm, receipt
  scripts/gate-test.ts      two-signer test on devnet or a local validator
proxy/    CoinGecko proxy (Vercel Functions); the API key lives only here
```

## Setup

Requirements: Node 22+, Android SDK, an Android emulator or device with a Solana wallet (Fake Wallet works).

### 1. Proxy

```bash
cd proxy
cp .env.example .env        # set COINGECKO_API_KEY (and COINGECKO_PLAN=demo for a Demo key)
npm install
npm run dev                 # http://localhost:8787, emulator sees it at http://10.0.2.2:8787
```

Deploy: `vercel deploy --prod` from `proxy/`, with `COINGECKO_API_KEY` (and `COINGECKO_PLAN`) set as
project environment variables. The live proxy is at `https://sawa-proxy.vercel.app`
(`/api/health`, `/api/quote`).

### 2. App

```bash
cd app
cp .env.example .env        # EXPO_PUBLIC_SAWA_PROXY_URL, demo token (see below)
npm install
npm run android             # development build on the running emulator/device
```

Install a test wallet on each emulator: `npx solana-mobile@latest device install fakewallet`.

Release build (points at the live proxy, signed with your own keystore):

```bash
cd app/android
EXPO_PUBLIC_SAWA_PROXY_URL=https://sawa-proxy.vercel.app ./gradlew assembleRelease
apksigner sign --ks <your-release.jks> --out sawa.apk app/build/outputs/apk/release/app-release.apk
```

### 3. Demo token on devnet

Devnet has no markets, so the demo token is a devnet mint that **mirrors the price of a real mainnet
token**: the trade moves the devnet token; the rate comes from the mainnet token on CoinGecko. Set
`EXPO_PUBLIC_SAWA_DEMO_MINT` (your devnet mint) and `EXPO_PUBLIC_SAWA_DEMO_PRICE_MINT` (the mainnet mint).
On mainnet, every mint is its own price source. SOL and USDC are built in.

## Gate test

The riskiest piece is two wallets signing one transaction on two devices. `scripts/gate-test.ts` runs the
exact production code path with two keypairs standing in for the phones: A's offer → B builds and
partially signs → QR string → A inspects, co-signs and submits. Then it tries three tampered transactions
that the inspector must reject.

```bash
cd app
npm run gate                                    # devnet: fund the printed maker address at faucet.solana.com
# or against a local validator:
solana-test-validator --reset &
SOLANA_RPC_URL=http://127.0.0.1:8899 SOLANA_WS_URL=ws://127.0.0.1:8900 npm run gate
```

What it does **not** cover: whether a given MWA wallet co-signs a transaction it doesn't pay for. Test
that in the app on two emulators with the Fake Wallet (use "Copy code" / "Paste code" in place of the camera).

## How CoinGecko API is used

All calls go through `proxy/`, so no key ships in the APK. Each phone calls `GET /api/quote` on its own.

| Endpoint                                              | Used for                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| `/onchain/networks/solana/tokens/{address}`           | Name, symbol, image and USD price of each side              |
| `/onchain/networks/solana/tokens/{address}/pools`     | Deepest pool's reserve, for the "a DEX would give X% less" estimate |
| `/simple/price?ids=usd-coin&vs_currencies={fiat}`     | Local-currency values (KES, NGN, PHP, USD)                  |

The mid rate both people accept is the ratio of the two onchain USD prices. The DEX estimate is a
constant-product approximation from the deepest pool's reserve and excludes pool fees; the app labels it as
an estimate and names the pool. "Data provided by CoinGecko" appears on every rate card.

## How Solana Mobile is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`): connect, and `signTransactions` on both phones.
  The wallet flow is the product: each person signs the same transaction on their own phone.
- **One atomic transaction, two signers**: transfers in both directions, plus a memo carrying the rate.
  No escrow, no custody, no program.
- **Phone-only by design**: two people, two devices, a camera handoff.
- Template extras kept: Seeker Genesis Token badge and `.skr` domain on the Wallet tab.

## Screenshots

One real swap, start to finish: A offers 2.5 SOL for the demo token TAIL, and B accepts.

| Rate card | Offer code | B's check | Receipt |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/01-rate-card.png" width="200" alt="A's offer: 2.5 SOL for 152.8981 TAIL at the CoinGecko mid price, about KES 19,911, with the DEX slippage estimate"> | <img src="docs/screenshots/02-offer-code.png" width="200" alt="A's offer code, a QR with both amounts and the agreed rate"> | <img src="docs/screenshots/03-rate-check.png" width="200" alt="B's phone, with its own CoinGecko rate matching A's offer, ready to sign"> | <img src="docs/screenshots/04-receipt.png" width="200" alt="Receipt stamped Settled: 152.8981 TAIL received for 2.5 SOL, one transaction"> |
| A picks what to give and sees the CoinGecko mid rate, the value in shillings, and what a DEX would cost instead. | A shows the unsigned offer for B to scan. | B's phone fetches the rate on its own and confirms it matches before B signs. | Both transfers land in one transaction, with the rate and time written into it. |

_Captured on a local validator with the demo token, so the swap could be funded and completed end to end._
