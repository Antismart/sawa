/**
 * Tokens Sawa knows how to price.
 *
 * On devnet there are no real markets, so each devnet mint "mirrors" a mainnet token: the trade
 * moves the devnet token, and the price both phones see comes from the mainnet token on CoinGecko.
 * On mainnet the mint is its own price source, and any mint can be pasted.
 */
export interface SawaToken {
  /** Mint traded on this cluster, or "sol". */
  mint: string
  /** Mainnet mint whose CoinGecko onchain price is used, or "sol". */
  priceMint: string
  symbol: string
}

const USDC_MAINNET = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
/** Circle's devnet USDC (get some at faucet.circle.com). */
const USDC_DEVNET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'

/** A devnet token you mint for the demo (scripts/gate-test.ts creates one) and the mainnet token it mirrors. */
const DEMO_MINT = process.env.EXPO_PUBLIC_SAWA_DEMO_MINT
const DEMO_PRICE_MINT = process.env.EXPO_PUBLIC_SAWA_DEMO_PRICE_MINT
const DEMO_SYMBOL = process.env.EXPO_PUBLIC_SAWA_DEMO_SYMBOL ?? 'TAIL'

export const SOL_TOKEN: SawaToken = { mint: 'sol', priceMint: 'sol', symbol: 'SOL' }

export function tokensForCluster(clusterId: string): SawaToken[] {
  if (clusterId.includes('mainnet')) {
    return [SOL_TOKEN, { mint: USDC_MAINNET, priceMint: USDC_MAINNET, symbol: 'USDC' }]
  }
  return [
    ...(DEMO_MINT && DEMO_PRICE_MINT ? [{ mint: DEMO_MINT, priceMint: DEMO_PRICE_MINT, symbol: DEMO_SYMBOL }] : []),
    SOL_TOKEN,
    { mint: USDC_DEVNET, priceMint: USDC_MAINNET, symbol: 'USDC' },
  ]
}

/** The mainnet mint to price a traded mint with, or null if Sawa can't price it on this cluster. */
export function priceMintFor(clusterId: string, mint: string): string | null {
  const known = tokensForCluster(clusterId).find((t) => t.mint === mint)
  if (known) return known.priceMint
  return clusterId.includes('mainnet') ? mint : null
}

export function symbolFor(clusterId: string, mint: string): string {
  return tokensForCluster(clusterId).find((t) => t.mint === mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`
}

export const FIATS = ['kes', 'usd', 'ngn', 'php'] as const
export type Fiat = (typeof FIATS)[number]
