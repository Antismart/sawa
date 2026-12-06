import { findAssociatedTokenPda } from '@solana-program/token'
import { type Address, getBase64EncodedWireTransaction, type Transaction } from '@solana/kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import type { SawaAsset } from '@/features/sawa/core/types'

/**
 * Checks that run before a wallet opens, so nobody signs a swap that can't settle,
 * and messages that say what happened in words a person can act on.
 */

/** What `owner` holds of `asset`, in base units. A missing token account holds nothing. */
export async function balanceOf(client: SolanaClient, owner: Address, asset: SawaAsset): Promise<bigint> {
  if (asset.kind === 'sol') {
    const { value } = await client.rpc.getBalance(owner, { commitment: 'confirmed' }).send()
    return value
  }
  const [ata] = await findAssociatedTokenPda({ mint: asset.mint, owner, tokenProgram: asset.tokenProgram })
  try {
    const { value } = await client.rpc.getTokenAccountBalance(ata, { commitment: 'confirmed' }).send()
    return BigInt(value.amount)
  } catch {
    return 0n
  }
}

/**
 * Run the swap through Solana without signatures. Returns null if it would succeed, or why it
 * wouldn't. Signatures aren't checked here; the wallets add them afterwards.
 */
export async function simulateSwap(client: SolanaClient, tx: Transaction): Promise<string | null> {
  const wire = getBase64EncodedWireTransaction(tx)
  const { value } = await client.rpc
    .simulateTransaction(wire, {
      commitment: 'confirmed',
      encoding: 'base64',
      replaceRecentBlockhash: false,
      sigVerify: false,
    })
    .send()
  if (!value.err) return null
  return explainChainFailure(value.err, value.logs ?? [])
}

function explainChainFailure(err: unknown, logs: readonly string[]): string {
  const text = `${stringify(err)} ${logs.join(' ')}`
  if (/BlockhashNotFound|blockhash not found/i.test(text)) return 'The signed code has expired.'
  if (/insufficient lamports|InsufficientFundsForFee|AccountNotFound/i.test(text))
    return 'One of you doesn’t have enough SOL for this swap and its network fee.'
  if (/insufficient funds/i.test(text)) return 'One of you doesn’t have enough of the token being sent.'
  if (/InsufficientFundsForRent/i.test(text)) return 'There isn’t enough SOL to open a token account for this swap.'
  return `Solana would reject this swap (${stringify(err)}).`
}

function stringify(v: unknown) {
  return typeof v === 'string' ? v : JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x))
}

/** Closing the wallet or tapping decline is a choice, not a failure. */
export function isWalletCancel(error: unknown): boolean {
  const text =
    error instanceof Error
      ? `${error.name} ${error.message} ${String((error as { code?: unknown }).code)}`
      : String(error)
  return /declin|cancel|reject|not signed|ERROR_NOT_SIGNED|ERROR_AUTHORIZATION_FAILED|session.*closed|-3\b|4001/i.test(
    text,
  )
}

/** A failed send, in words. */
export function explainSendError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  if (/expired|BlockhashNotFound|block height exceeded/i.test(text))
    return 'Their signature expired before it reached Solana. Ask them to sign again and scan the new code.'
  if (/insufficient|AccountNotFound/i.test(text))
    return 'Solana turned it down because one side doesn’t have enough funds. Nothing moved.'
  if (/network request failed|fetch|timeout/i.test(text))
    return 'Couldn’t reach Solana. Check your connection; nothing moved, so you can try again.'
  return text
}
