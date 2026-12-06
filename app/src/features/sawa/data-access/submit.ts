import {
  type Address,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  type Signature,
  type Transaction,
} from '@solana/kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Send a fully signed transaction and poll until it is confirmed, fails, or its blockhash expires. */
export async function submitAndConfirm(
  client: SolanaClient,
  tx: Transaction,
  lastValidBlockHeight: bigint,
  onPhase?: (phase: 'sending' | 'confirming') => void,
): Promise<Signature> {
  const signature = getSignatureFromTransaction(tx as Parameters<typeof getSignatureFromTransaction>[0])
  const wire = getBase64EncodedWireTransaction(tx)
  onPhase?.('sending')
  await client.rpc.sendTransaction(wire, { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
  onPhase?.('confirming')
  for (;;) {
    const { value } = await client.rpc.getSignatureStatuses([signature]).send()
    const status = value[0]
    if (status?.err)
      throw new Error(
        `Transaction failed: ${JSON.stringify(status.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v))}`,
      )
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return signature
    const height = await client.rpc.getBlockHeight({ commitment: 'confirmed' }).send()
    if (height > lastValidBlockHeight) throw new Error('Blockhash expired before confirmation.')
    await sleep(1000)
  }
}

/**
 * Taker side: the taker never learns the signature (it's the maker's), so watch the taker's own
 * history for a new transaction carrying this swap's memo.
 */
export async function waitForSwapLanding({
  client,
  lastValidBlockHeight,
  memo,
  taker,
  signal,
}: {
  client: SolanaClient
  lastValidBlockHeight: bigint
  memo: string
  taker: Address
  signal: AbortSignal
}): Promise<Signature | null> {
  while (!signal.aborted) {
    const sigs = await client.rpc.getSignaturesForAddress(taker, { commitment: 'confirmed', limit: 10 }).send()
    const hit = sigs.find((s) => !s.err && s.memo?.includes(memo))
    if (hit) return hit.signature
    const height = await client.rpc.getBlockHeight({ commitment: 'confirmed' }).send()
    if (height > lastValidBlockHeight + 10n) return null
    await sleep(2000)
  }
  return null
}

/** Blocks left until the swap's blockhash expires (≈0.4s each). */
export async function blocksLeft(client: SolanaClient, lastValidBlockHeight: bigint) {
  const height = await client.rpc.getBlockHeight({ commitment: 'confirmed' }).send()
  return Number(lastValidBlockHeight - height)
}
