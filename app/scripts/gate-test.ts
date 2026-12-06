/**
 * Gate test for Sawa's riskiest piece: one transaction, two signers, signed on two "devices"
 * in sequence, handed off as a QR string, submitted on devnet.
 *
 * This proves the transaction shape, the handoff encoding, the inspector, and blockhash timing.
 * It does NOT prove that a Mobile Wallet Adapter wallet will co-sign: run the same flow in the
 * app on two emulators with the Fake Wallet for that (see README "Gate test").
 *
 *   npx tsx scripts/gate-test.ts
 *
 * Keys and the test mint are cached in scripts/.keys (git-ignored). If the devnet faucet
 * refuses an airdrop, fund the printed maker address at https://faucet.solana.com and rerun.
 */
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  type Address,
  airdropFactory,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  generateKeyPairSigner,
  getSignatureFromTransaction,
  type Instruction,
  type KeyPairSigner,
  lamports,
  partiallySignTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Transaction,
} from '@solana/kit'
import { getCreateAccountInstruction, getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getInitializeMint2Instruction,
  getMintSize,
  getMintToCheckedInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import { toBaseUnits } from '../src/features/sawa/core/amount'
import { decodeOfferFromQr, encodeOfferForQr, fetchMintInfo, resolveAsset } from '../src/features/sawa/core/chain'
import {
  buildSwapTransaction,
  decodeSwapFromQr,
  encodeSwapForQr,
  inspectSwapTransaction,
} from '../src/features/sawa/core/swap-transaction'
import type { SawaOffer } from '../src/features/sawa/core/types'

const RPC_URL = process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com'
const CLUSTER_LABEL = RPC_URL.includes('devnet')
  ? 'devnet'
  : RPC_URL.includes('127.0.0.1') || RPC_URL.includes('localhost')
    ? 'local validator'
    : RPC_URL
const EXPLORER_CLUSTER =
  CLUSTER_LABEL === 'devnet' ? 'cluster=devnet' : `cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`
const WS_URL = process.env.SOLANA_WS_URL ?? RPC_URL.replace('https', 'wss')
const KEY_DIR = join(__dirname, '.keys')

const rpc = createSolanaRpc(RPC_URL)
const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL)
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
const mintInfo = (mint: Address) => fetchMintInfo(rpc, mint)

function log(step: string, detail = '') {
  console.log(`\n▸ ${step}${detail ? `\n  ${detail}` : ''}`)
}

async function loadOrCreateSigner(name: string): Promise<KeyPairSigner> {
  mkdirSync(KEY_DIR, { recursive: true })
  const file = join(KEY_DIR, `${name}.json`)
  if (!existsSync(file)) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32)
    const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)
    writeFileSync(file, JSON.stringify([...seed, ...pub]))
  }
  return createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(readFileSync(file, 'utf8'))))
}

async function sendInstructions(feePayer: KeyPairSigner, instructions: Instruction[]) {
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  const signed = await signTransactionMessageWithSigners(message)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await sendAndConfirm(signed as any, { commitment: 'confirmed' })
  return getSignatureFromTransaction(signed)
}

async function ensureFunds(maker: KeyPairSigner, taker: KeyPairSigner) {
  const { value: makerBalance } = await rpc.getBalance(maker.address).send()
  if (makerBalance < 300_000_000n) {
    log('Airdropping 1 SOL to maker', maker.address)
    try {
      await airdropFactory({ rpc, rpcSubscriptions })({
        commitment: 'confirmed',
        lamports: lamports(1_000_000_000n),
        recipientAddress: maker.address,
      })
    } catch (error) {
      console.error(`\n✗ Airdrop failed (${(error as Error).message}).`)
      console.error(`  Fund ${maker.address} with ~1 devnet SOL at https://faucet.solana.com and rerun.`)
      process.exit(2)
    }
  }
  const { value: takerBalance } = await rpc.getBalance(taker.address).send()
  if (takerBalance < 100_000_000n) {
    log('Maker funds taker with 0.15 SOL')
    await sendInstructions(maker, [
      getTransferSolInstruction({ amount: 150_000_000n, destination: taker.address, source: maker }),
    ])
  }
}

/** A devnet stand-in for a thin long-tail token, held by the maker. */
async function ensureTestMint(maker: KeyPairSigner): Promise<Address> {
  const file = join(KEY_DIR, 'mint.json')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).mint as Address
  const mint = await generateKeyPairSigner()
  const space = BigInt(getMintSize())
  const rent = await rpc.getMinimumBalanceForRentExemption(space).send()
  const [makerAta] = await findAssociatedTokenPda({
    mint: mint.address,
    owner: maker.address,
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  })
  log('Creating devnet test mint (6 decimals) and minting 1,000,000 to maker', mint.address)
  await sendInstructions(maker, [
    getCreateAccountInstruction({
      lamports: rent,
      newAccount: mint,
      payer: maker,
      programAddress: TOKEN_PROGRAM_ADDRESS,
      space,
    }),
    getInitializeMint2Instruction({ decimals: 6, mint: mint.address, mintAuthority: maker.address }),
    getCreateAssociatedTokenIdempotentInstruction({
      ata: makerAta,
      mint: mint.address,
      owner: maker.address,
      payer: maker,
    }),
    getMintToCheckedInstruction({
      amount: 1_000_000_000_000n,
      decimals: 6,
      mint: mint.address,
      mintAuthority: maker,
      token: makerAta,
    }),
  ])
  writeFileSync(file, JSON.stringify({ mint: mint.address }))
  return mint.address
}

async function expectRejected(label: string, run: () => Promise<unknown>) {
  try {
    await run()
    console.error(`  ✗ ${label}: was NOT rejected`)
    process.exitCode = 1
  } catch (error) {
    console.log(`  ✓ ${label}: rejected (${(error as Error).message})`)
  }
}

async function main() {
  console.log(`Sawa gate test against ${RPC_URL}`)
  const maker = await loadOrCreateSigner('maker') // phone A
  const taker = await loadOrCreateSigner('taker') // phone B
  console.log(`maker (A): ${maker.address}\ntaker (B): ${taker.address}`)

  await ensureFunds(maker, taker)
  const mint = await ensureTestMint(maker)

  // ── Phone A: make the offer and show QR #1 ──────────────────────────────────────────────
  const offer: SawaOffer = {
    cluster: 'devnet',
    getAmount: toBaseUnits('0.05', 9).toString(),
    getMint: 'sol',
    giveAmount: toBaseUnits('50000', 6).toString(),
    giveMint: mint,
    maker: maker.address,
    quote: { fiat: 'kes', fiatValue: 1061.5, mid: 0.000001, t: Math.floor(Date.now() / 1000) },
    v: 1,
  }
  const qr1 = encodeOfferForQr(offer)
  log('A shows offer QR #1', `${qr1.length} chars`)

  // ── Phone B: scan, resolve assets from chain, build, sign, show QR #2 ───────────────────
  const t0 = Date.now()
  const scanned = decodeOfferFromQr(qr1)
  const [giveAsset, getAsset] = await Promise.all([
    resolveAsset(rpc, scanned.giveMint),
    resolveAsset(rpc, scanned.getMint),
  ])
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const unsigned = await buildSwapTransaction({
    blockhash,
    maker: scanned.maker,
    makerLeg: { amount: BigInt(scanned.giveAmount), asset: giveAsset },
    quote: scanned.quote,
    taker: taker.address,
    takerLeg: { amount: BigInt(scanned.getAmount), asset: getAsset },
  })
  const signedByB = await partiallySignTransaction([taker.keyPair], unsigned)
  const qr2 = encodeSwapForQr(signedByB, blockhash.lastValidBlockHeight)
  log('B built and signed; shows QR #2', `${qr2.length} chars (QR v40 binary limit is 2953)`)

  // ── Phone A: scan QR #2, inspect, sign, submit ──────────────────────────────────────────
  const received = decodeSwapFromQr(qr2)
  const inspected = await inspectSwapTransaction(received, mintInfo)
  log(
    'A inspected the transaction',
    [
      `fee payer = ${inspected.feePayer === maker.address ? 'A ✓' : 'NOT A ✗'}`,
      `A sends ${inspected.makerLeg.amount} base units of ${inspected.makerLeg.asset.kind === 'spl' ? inspected.makerLeg.asset.mint : 'SOL'}`,
      `B sends ${inspected.takerLeg.amount} lamports`,
      `signed: A=${inspected.signed[maker.address]} B=${inspected.signed[taker.address]}`,
      `memo: ${inspected.memo}`,
    ].join('\n  '),
  )
  if (!inspected.signed[taker.address] || inspected.signed[maker.address]) throw new Error('Unexpected signature state')
  if (inspected.makerLeg.amount !== BigInt(offer.giveAmount) || inspected.takerLeg.amount !== BigInt(offer.getAmount)) {
    throw new Error('Amounts do not match the offer A made')
  }

  const fullySigned = await partiallySignTransaction([maker.keyPair], received)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await sendAndConfirm(fullySigned as any, { commitment: 'confirmed' })
  const signature = getSignatureFromTransaction(fullySigned as Parameters<typeof getSignatureFromTransaction>[0])
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
  log(
    `✓ PASS: confirmed on ${CLUSTER_LABEL}`,
    `${signature}\n  https://explorer.solana.com/tx/${signature}?${EXPLORER_CLUSTER}\n  B scan → confirmed in ${elapsed}s (blockhash valid ~60–90s)`,
  )

  // ── Tamper checks: A must refuse anything that isn't exactly the swap ───────────────────
  log('Tamper checks (inspector must reject each)')
  const { value: bh2 } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const base = { blockhash: bh2, maker: maker.address, quote: offer.quote, taker: taker.address }
  const legs = {
    makerLeg: { amount: BigInt(offer.giveAmount), asset: giveAsset },
    takerLeg: { amount: BigInt(offer.getAmount), asset: getAsset },
  }

  await expectRejected('extra SOL transfer draining A', async () => {
    const tx = await buildSwapTransaction({ ...base, ...legs })
    const {
      compileTransaction,
      decompileTransactionMessage,
      getCompiledTransactionMessageDecoder,
      appendTransactionMessageInstruction,
      createNoopSigner,
    } = await import('@solana/kit')
    const msg = decompileTransactionMessage(getCompiledTransactionMessageDecoder().decode(tx.messageBytes))
    const evil = appendTransactionMessageInstruction(
      getTransferSolInstruction({ amount: 1n, destination: taker.address, source: createNoopSigner(maker.address) }),
      msg,
    )
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return inspectSwapTransaction(compileTransaction(evil as any), mintInfo)
  })

  await expectRejected('token sent to a third party', async () => {
    const stranger = await generateKeyPairSigner()
    const { compileTransaction, createTransactionMessage: ctm, createNoopSigner } = await import('@solana/kit')
    const [src] = await findAssociatedTokenPda({ mint, owner: maker.address, tokenProgram: TOKEN_PROGRAM_ADDRESS })
    const [dst] = await findAssociatedTokenPda({ mint, owner: stranger.address, tokenProgram: TOKEN_PROGRAM_ADDRESS })
    const msg = pipe(
      ctm({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(createNoopSigner(maker.address), m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(bh2, m),
      (m) =>
        appendTransactionMessageInstructions(
          [
            getTransferCheckedInstruction({
              amount: 1n,
              authority: createNoopSigner(maker.address),
              decimals: 6,
              destination: dst,
              mint,
              source: src,
            }),
            getTransferSolInstruction({
              amount: 1n,
              destination: maker.address,
              source: createNoopSigner(taker.address),
            }),
          ],
          m,
        ),
    )
    return inspectSwapTransaction(compileTransaction(msg), mintInfo)
  })

  await expectRejected('B signature forged / message altered after signing', async () => {
    const tx = await partiallySignTransaction([taker.keyPair], await buildSwapTransaction({ ...base, ...legs }))
    const bytes = new Uint8Array(tx.messageBytes)
    bytes[bytes.length - 2] ^= 1 // change the last memo digit (last byte is the lookup-table count)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return inspectSwapTransaction({ ...tx, messageBytes: bytes as any }, mintInfo)
  })

  console.log(process.exitCode ? '\nGATE: FAIL' : '\nGATE (transaction shape + handoff): PASS')
}

main().catch((error) => {
  console.error('\n✗ GATE FAIL:', error)
  process.exit(1)
})
