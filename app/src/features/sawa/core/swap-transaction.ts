import {
  type Address,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  decompileTransactionMessage,
  getBase64Decoder,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getPublicKeyFromAddress,
  getTransactionDecoder,
  getTransactionEncoder,
  getUtf8Decoder,
  type Instruction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Blockhash,
  type Transaction,
  type TransactionWithBlockhashLifetime,
  verifySignature,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import {
  getTransferSolInstruction,
  identifySystemInstruction,
  parseTransferSolInstruction,
  SYSTEM_PROGRAM_ADDRESS,
  SystemInstruction,
} from '@solana-program/system'
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  AssociatedTokenInstruction,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  identifyAssociatedTokenInstruction,
  identifyTokenInstruction,
  parseCreateAssociatedTokenIdempotentInstruction,
  parseTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
  TokenInstruction,
} from '@solana-program/token'

import type { SawaAsset, SawaInspectedSwap, SawaLeg, SawaQuoteStamp } from './types'

export const TOKEN_2022_PROGRAM_ADDRESS = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
/** SPL Memo v2. Pinned: the memo client's default points at a newer program not deployed on every cluster. */
export const MEMO_PROGRAM_ADDRESS = address('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const TOKEN_PROGRAMS = new Set<string>([TOKEN_PROGRAM_ADDRESS, TOKEN_2022_PROGRAM_ADDRESS])
const MEMO_PREFIX = 'sawa:v1'
/** Wire prefix for the signed-transaction QR (#2). */
export const SAWA_TX_PREFIX = 'sawa1tx:'

// ---------------------------------------------------------------------------------------------
// Memo: the quote both sides agreed on, written on chain with the trade.
// ---------------------------------------------------------------------------------------------

export function encodeQuoteMemo(q: SawaQuoteStamp): string {
  return `${MEMO_PREFIX}|mid=${q.mid}|${q.fiat}=${q.fiatValue}|src=coingecko|t=${q.t}`
}

export function decodeQuoteMemo(memo: string): SawaQuoteStamp | null {
  if (!memo.startsWith(MEMO_PREFIX)) return null
  const fields = Object.fromEntries(
    memo
      .split('|')
      .slice(1)
      .map((part) => part.split('=') as [string, string]),
  )
  const fiat = Object.keys(fields).find((k) => !['mid', 'src', 't'].includes(k))
  if (!fiat) return null
  return { fiat, fiatValue: Number(fields[fiat]), mid: Number(fields.mid), t: Number(fields.t) }
}

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------

async function legInstructions(leg: SawaLeg, payer: ReturnType<typeof createNoopSigner>): Promise<Instruction[]> {
  const authority = createNoopSigner(leg.from)
  if (leg.asset.kind === 'sol') {
    return [getTransferSolInstruction({ amount: leg.amount, destination: leg.to, source: authority })]
  }
  const { mint, tokenProgram, decimals } = leg.asset
  const [source] = await findAssociatedTokenPda({ mint, owner: leg.from, tokenProgram })
  const [destination] = await findAssociatedTokenPda({ mint, owner: leg.to, tokenProgram })
  return [
    // The maker pays rent for the recipient's token account if it doesn't exist yet.
    getCreateAssociatedTokenIdempotentInstruction({ ata: destination, mint, owner: leg.to, payer, tokenProgram }),
    getTransferCheckedInstruction(
      { amount: leg.amount, authority, decimals, destination, mint, source },
      { programAddress: tokenProgram },
    ),
  ]
}

/**
 * Build the unsigned swap: both transfers in one transaction, so either both happen or neither.
 * The maker is fee payer. Neither wallet has signed yet; signatures are filled in by each phone.
 */
export async function buildSwapTransaction({
  blockhash,
  maker,
  makerLeg,
  quote,
  taker,
  takerLeg,
}: {
  blockhash: { blockhash: string; lastValidBlockHeight: bigint }
  maker: Address
  makerLeg: { amount: bigint; asset: SawaAsset }
  quote: SawaQuoteStamp
  taker: Address
  takerLeg: { amount: bigint; asset: SawaAsset }
}): Promise<Transaction> {
  if (maker === taker) throw new Error('Maker and taker must be different wallets')
  const payer = createNoopSigner(maker)
  const instructions = [
    ...(await legInstructions({ ...makerLeg, from: maker, to: taker }, payer)),
    ...(await legInstructions({ ...takerLeg, from: taker, to: maker }, payer)),
    getAddMemoInstruction({ memo: encodeQuoteMemo(quote) }, { programAddress: MEMO_PROGRAM_ADDRESS }),
  ]
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) =>
      setTransactionMessageLifetimeUsingBlockhash(
        blockhash as Parameters<typeof setTransactionMessageLifetimeUsingBlockhash>[0],
        m,
      ),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  return compileTransaction(message)
}

// ---------------------------------------------------------------------------------------------
// Wire format for QR #2
// ---------------------------------------------------------------------------------------------

/**
 * QR #2 payload: `sawa1tx:<lastValidBlockHeight>:<base64 wire tx>`. The wire format carries the
 * blockhash but not its expiry height, which the submitter needs to confirm (and to show a countdown).
 */
export function encodeSwapForQr(tx: Transaction, lastValidBlockHeight: bigint): string {
  return `${SAWA_TX_PREFIX}${lastValidBlockHeight}:${getBase64Decoder().decode(getTransactionEncoder().encode(tx))}`
}

export type SawaSwapTransaction = Transaction & TransactionWithBlockhashLifetime

export function decodeSwapFromQr(payload: string): SawaSwapTransaction {
  if (!payload.startsWith(SAWA_TX_PREFIX)) throw new Error('Not a Sawa transaction QR')
  const rest = payload.slice(SAWA_TX_PREFIX.length)
  const sep = rest.indexOf(':')
  if (sep < 1) throw new Error('Malformed Sawa transaction QR')
  const lastValidBlockHeight = BigInt(rest.slice(0, sep))
  // Base64 has no spaces; a "+" that a URL or paste path turned into one is restored.
  const base64 = rest.slice(sep + 1).replace(/ /g, '+')
  const tx = getTransactionDecoder().decode(getBase64Encoder().encode(base64))
  const compiled = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
  return Object.freeze({
    ...tx,
    lifetimeConstraint: { blockhash: compiled.lifetimeToken as Blockhash, lastValidBlockHeight },
  }) as SawaSwapTransaction
}

// ---------------------------------------------------------------------------------------------
// Inspect: never trust the other phone's screen. Decode the bytes you are about to sign and
// refuse anything that is not exactly a two-leg swap.
// ---------------------------------------------------------------------------------------------

/**
 * Decode and strictly check a swap transaction. Throws if it contains anything other than:
 * idempotent token-account creation paid by the fee payer, exactly two transfers (one each way
 * between the two signers), and at most one Sawa memo. Also checks every signature already present.
 *
 * `mintInfo` resolves an SPL mint's decimals and owning program from chain, so a transferChecked
 * with a lying decimals byte or an unexpected token program is rejected.
 */
export async function inspectSwapTransaction(
  tx: Transaction,
  mintInfo: (mint: Address) => Promise<{ decimals: number; tokenProgram: Address }>,
): Promise<SawaInspectedSwap> {
  const compiled = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
  if ('addressTableLookups' in compiled && (compiled.addressTableLookups?.length ?? 0) > 0) {
    throw new Error('Address lookup tables are not allowed in a Sawa swap')
  }
  const message = decompileTransactionMessage(compiled)
  const feePayer = message.feePayer.address

  const signers = Object.keys(tx.signatures) as Address[]
  if (signers.length !== 2 || signers[0] !== feePayer) {
    throw new Error('A Sawa swap must have exactly two signers, fee payer first')
  }
  const taker = signers[1]
  const maker = feePayer

  const legs: SawaLeg[] = []
  let memo: string | null = null

  for (const ix of message.instructions) {
    const program = ix.programAddress
    const full = ix as Parameters<typeof parseTransferSolInstruction>[0]

    if (program === SYSTEM_PROGRAM_ADDRESS) {
      if (identifySystemInstruction(full) !== SystemInstruction.TransferSol)
        throw new Error('Unexpected system instruction')
      const p = parseTransferSolInstruction(full)
      legs.push({
        amount: p.data.amount,
        asset: { decimals: 9, kind: 'sol' },
        from: p.accounts.source.address,
        to: p.accounts.destination.address,
      })
    } else if (TOKEN_PROGRAMS.has(program)) {
      if (identifyTokenInstruction(full) !== TokenInstruction.TransferChecked)
        throw new Error('Unexpected token instruction')
      const p = parseTransferCheckedInstruction(full)
      const mint = p.accounts.mint.address
      const info = await mintInfo(mint)
      if (info.tokenProgram !== program) throw new Error(`Mint ${mint} is not owned by ${program}`)
      if (info.decimals !== p.data.decimals) throw new Error(`Decimals mismatch for ${mint}`)
      const from = p.accounts.authority.address
      const [expectedSource] = await findAssociatedTokenPda({ mint, owner: from, tokenProgram: program })
      if (p.accounts.source.address !== expectedSource) throw new Error('Token source is not the sender’s main account')
      const to = from === maker ? taker : maker
      const [expectedDest] = await findAssociatedTokenPda({ mint, owner: to, tokenProgram: program })
      if (p.accounts.destination.address !== expectedDest)
        throw new Error('Token destination is not the counterparty’s account')
      legs.push({
        amount: p.data.amount,
        asset: { decimals: info.decimals, kind: 'spl', mint, tokenProgram: program },
        from,
        to,
      })
    } else if (program === ASSOCIATED_TOKEN_PROGRAM_ADDRESS) {
      if (identifyAssociatedTokenInstruction(full) !== AssociatedTokenInstruction.CreateAssociatedTokenIdempotent) {
        throw new Error('Unexpected associated-token instruction')
      }
      const p = parseCreateAssociatedTokenIdempotentInstruction(full)
      if (p.accounts.payer.address !== maker) throw new Error('Only the maker may pay for token accounts')
      if (p.accounts.owner.address !== maker && p.accounts.owner.address !== taker) {
        throw new Error('Token account created for a third party')
      }
    } else if (program === MEMO_PROGRAM_ADDRESS) {
      if (memo !== null) throw new Error('More than one memo')
      if ((ix.accounts?.length ?? 0) > 0) throw new Error('Memo must not require signers')
      memo = getUtf8Decoder().decode(ix.data ?? new Uint8Array())
    } else {
      throw new Error(`Program not allowed in a Sawa swap: ${program}`)
    }
  }

  const makerLegs = legs.filter((l) => l.from === maker && l.to === taker)
  const takerLegs = legs.filter((l) => l.from === taker && l.to === maker)
  if (legs.length !== 2 || makerLegs.length !== 1 || takerLegs.length !== 1) {
    throw new Error('A Sawa swap must have exactly one transfer in each direction')
  }

  const signed: Record<string, boolean> = {}
  for (const signer of signers) {
    const sig = tx.signatures[signer]
    if (!sig) {
      signed[signer] = false
      continue
    }
    const key = await getPublicKeyFromAddress(signer)
    if (!(await verifySignature(key, sig, tx.messageBytes))) throw new Error(`Invalid signature from ${signer}`)
    signed[signer] = true
  }

  return {
    feePayer,
    makerLeg: makerLegs[0],
    memo,
    quote: memo ? decodeQuoteMemo(memo) : null,
    signed,
    taker,
    takerLeg: takerLegs[0],
  }
}

/** Merge a wallet's signature into a transaction without touching the other signer's slot. */
export function mergeSignatures<T extends Transaction>(base: T, signedByWallet: Transaction): T {
  const merged = { ...base.signatures }
  for (const [signer, sig] of Object.entries(signedByWallet.signatures)) {
    if (sig) merged[signer as Address] = sig
  }
  return Object.freeze({ ...base, signatures: Object.freeze(merged) }) as T
}
