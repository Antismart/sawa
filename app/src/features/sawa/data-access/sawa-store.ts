import { atom } from 'nanostores'

import type { SawaOffer } from '@/features/sawa/core/types'
import type { Fiat } from '@/features/sawa/tokens'

/** The offer this phone (A) is currently showing. A only signs a swap that matches it exactly. */
export const $myOffer = atom<SawaOffer | null>(null)

/** How the open offer reads on screen; the offer itself holds base units, which need decimals. */
export const $myOfferLabel = atom<{ get: string; getSymbol: string; give: string; giveSymbol: string } | null>(null)

export const $fiat = atom<Fiat>('kes')

export interface SawaReceipt {
  cluster: string
  getAmount: string
  getSymbol: string
  giveAmount: string
  giveSymbol: string
  mid: number
  /** "maker" if this phone made the offer, "taker" if it accepted. */
  role: 'maker' | 'taker'
  signature: string
  fiat: string
  fiatValue: number
  quotedAt: number
  dexLossFiat: number | null
}

export const $lastReceipt = atom<SawaReceipt | null>(null)
