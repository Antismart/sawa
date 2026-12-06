import type { Address } from '@solana/kit'

/** What moves in one leg of a swap: native SOL, or an SPL token (Token or Token-2022). */
export type SawaAsset =
  { kind: 'sol'; decimals: 9 } | { kind: 'spl'; mint: Address; decimals: number; tokenProgram: Address }

/** One direction of the swap: `from` sends `amount` (base units) of `asset` to `to`. */
export interface SawaLeg {
  amount: bigint
  asset: SawaAsset
  from: Address
  to: Address
}

/**
 * The quote the maker saw when making the offer. Written into the transaction memo so the
 * receipt (rate, source, time) lives on chain with the trade itself.
 */
export interface SawaQuoteStamp {
  /** Fiat code the maker viewed, e.g. "kes". */
  fiat: string
  /** Value of the maker's side in that fiat at quote time. */
  fiatValue: number
  /** Mid rate: units of the "get" asset per one unit of the "give" asset. */
  mid: number
  /** Unix seconds. */
  t: number
}

/**
 * Offer terms, shown by the maker as QR #1. Unsigned and small.
 * Assets are referenced by mint only; the taker re-reads decimals and token program from chain.
 */
export interface SawaOffer {
  cluster: string
  /** Base units the maker gives. */
  giveAmount: string
  /** "sol" or a mint address. */
  giveMint: string
  /** Base units the maker wants back. */
  getAmount: string
  getMint: string
  maker: Address
  quote: SawaQuoteStamp
  v: 1
}

/** A swap transaction decoded and checked by `inspectSwapTransaction`. */
export interface SawaInspectedSwap {
  feePayer: Address
  /** Leg the maker (fee payer) sends. */
  makerLeg: SawaLeg
  memo: string | null
  quote: SawaQuoteStamp | null
  /** Which of the two signers have already signed (with a valid signature). */
  signed: Record<string, boolean>
  taker: Address
  /** Leg the taker sends. */
  takerLeg: SawaLeg
}
