import { type Address, address, getBase64Encoder, type GetAccountInfoApi, type Rpc } from '@solana/kit'

import type { SawaAsset, SawaOffer } from './types'

const MINT_DECIMALS_OFFSET = 44
const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
])

/** Read decimals and owning token program for a mint straight from chain. */
export async function fetchMintInfo(rpc: Rpc<GetAccountInfoApi>, mint: Address) {
  const { value } = await rpc.getAccountInfo(mint, { commitment: 'confirmed', encoding: 'base64' }).send()
  if (!value) throw new Error(`Mint not found on this cluster: ${mint}`)
  const data = getBase64Encoder().encode(value.data[0])
  if (!TOKEN_PROGRAMS.has(value.owner) || data.length < MINT_DECIMALS_OFFSET + 1)
    throw new Error(`Not a token mint: ${mint}`)
  return { decimals: data[MINT_DECIMALS_OFFSET], tokenProgram: value.owner }
}

/** Resolve "sol" or a mint string into a full asset description, using chain data only. */
export async function resolveAsset(rpc: Rpc<GetAccountInfoApi>, mintOrSol: string): Promise<SawaAsset> {
  if (mintOrSol === 'sol') return { decimals: 9, kind: 'sol' }
  const mint = address(mintOrSol)
  const info = await fetchMintInfo(rpc, mint)
  return { kind: 'spl', mint, ...info }
}

// ---------------------------------------------------------------------------------------------
// Offer QR (#1): unsigned terms, shown by the maker.
// ---------------------------------------------------------------------------------------------

export const SAWA_OFFER_PREFIX = 'sawa1offer:'

export function encodeOfferForQr(offer: SawaOffer): string {
  return SAWA_OFFER_PREFIX + JSON.stringify(offer)
}

export function decodeOfferFromQr(payload: string): SawaOffer {
  if (!payload.startsWith(SAWA_OFFER_PREFIX)) throw new Error('Not a Sawa offer QR')
  const offer = JSON.parse(payload.slice(SAWA_OFFER_PREFIX.length)) as SawaOffer
  if (offer.v !== 1) throw new Error('Unsupported offer version')
  address(offer.maker)
  BigInt(offer.giveAmount)
  BigInt(offer.getAmount)
  return offer
}
