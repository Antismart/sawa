import { useStore } from '@nanostores/react'
import type { Address } from '@solana/kit'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fromBaseUnits } from '@/features/sawa/core/amount'
import { fetchMintInfo } from '@/features/sawa/core/chain'
import {
  decodeSwapFromQr,
  encodeQuoteMemo,
  inspectSwapTransaction,
  mergeSignatures,
} from '@/features/sawa/core/swap-transaction'
import type { SawaAsset } from '@/features/sawa/core/types'
import { balanceOf, explainSendError, isWalletCancel, simulateSwap } from '@/features/sawa/data-access/preflight'
import { $lastReceipt, $myOffer, $myOfferLabel } from '@/features/sawa/data-access/sawa-store'
import { submitAndConfirm } from '@/features/sawa/data-access/submit'
import { useExpiry } from '@/features/sawa/data-access/use-expiry'
import { symbolFor } from '@/features/sawa/tokens'
import { SawaButton } from '@/features/sawa/ui/button'
import { SawaCountdown } from '@/features/sawa/ui/countdown'
import { fmtAmount, fmtFiat, shortAddress } from '@/features/sawa/ui/format'
import { haptics } from '@/features/sawa/ui/haptics'
import { SawaNote } from '@/features/sawa/ui/note'
import { SawaSteps } from '@/features/sawa/ui/steps'
import { rateText } from '@/features/sawa/ui/rate-card'
import { SawaTicket, TicketAmount, TicketHalf, TicketRate, TicketSeam } from '@/features/sawa/ui/ticket'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

const assetId = (a: SawaAsset) => (a.kind === 'sol' ? 'sol' : a.mint)

/**
 * Phone A: decode the bytes B signed, refuse anything that isn't exactly the offer A made,
 * then sign as fee payer and submit.
 */
export function SawaFeatureConfirm({ payload }: { payload: string }) {
  const { account, signTransactions } = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const myOffer = useStore($myOffer)

  const check = useQuery({
    queryFn: async () => {
      if (!myOffer || !account)
        throw new Error('This phone has no open offer. Make an offer first, then scan their code.')
      const tx = decodeSwapFromQr(payload)
      const swap = await inspectSwapTransaction(tx, (mint: Address) => fetchMintInfo(client.rpc, mint))
      const problems: string[] = []
      if (swap.feePayer !== account.address)
        problems.push('It was signed for a different wallet than the one connected here.')
      if (assetId(swap.makerLeg.asset) !== myOffer.giveMint)
        problems.push('You would send a different token than you offered.')
      if (swap.makerLeg.amount !== BigInt(myOffer.giveAmount))
        problems.push('You would send a different amount than you offered.')
      if (assetId(swap.takerLeg.asset) !== myOffer.getMint)
        problems.push('You would get a different token than you asked for.')
      if (swap.takerLeg.amount !== BigInt(myOffer.getAmount))
        problems.push('You would get a different amount than you asked for.')
      if (swap.memo !== encodeQuoteMemo(myOffer.quote))
        problems.push('The rate written into it isn’t the one on your offer.')
      if (!swap.signed[swap.taker]) problems.push('They haven’t signed it yet.')

      // Only worth asking the chain about a swap that matches the offer.
      let shortBy: { have: bigint; need: bigint } | null = null
      let failure: string | null = null
      if (problems.length === 0) {
        const have = await balanceOf(client, account.address, swap.makerLeg.asset)
        if (have < swap.makerLeg.amount) shortBy = { have, need: swap.makerLeg.amount }
        else failure = await simulateSwap(client, tx)
      }
      return { failure, problems, shortBy, swap, tx }
    },
    // Checked once per scanned code. Coming back from the wallet, or clearing the offer after
    // sending, must not re-run it: that would flash the checks over a swap that already landed.
    queryKey: ['sawa-confirm', payload, account?.address],
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: Infinity,
  })

  const expiry = useExpiry(client, check.data?.tx.lifetimeConstraint.lastValidBlockHeight)

  const [phase, setPhase] = useState<'wallet' | 'sending' | 'confirming' | null>(null)
  const send = useMutation({
    mutationFn: async () => {
      const { swap, tx } = check.data!
      setPhase('wallet')
      const fromWallet = await signTransactions(tx)
      const signed = mergeSignatures(tx, fromWallet)
      const signature = await submitAndConfirm(client, signed, tx.lifetimeConstraint.lastValidBlockHeight, setPhase)
      const q = swap.quote!
      $lastReceipt.set({
        cluster: cluster.id,
        dexLossFiat: null,
        fiat: q.fiat,
        fiatValue: q.fiatValue,
        getAmount: fromBaseUnits(swap.takerLeg.amount, swap.takerLeg.asset.decimals),
        getSymbol: symbolFor(cluster.id, assetId(swap.takerLeg.asset)),
        giveAmount: fromBaseUnits(swap.makerLeg.amount, swap.makerLeg.asset.decimals),
        giveSymbol: symbolFor(cluster.id, assetId(swap.makerLeg.asset)),
        mid: q.mid,
        quotedAt: q.t,
        role: 'maker',
        signature,
      })
      router.replace('/receipt')
      $myOffer.set(null)
      $myOfferLabel.set(null)
    },
    onError: (error) => {
      setPhase(null)
      if (!isWalletCancel(error)) haptics.error()
    },
  })

  if (check.isPending) {
    return (
      <ShellUiPage centered>
        <SawaSteps
          steps={[
            { label: 'Reading the swap they signed', state: 'active' },
            { label: 'Comparing it with your offer', state: 'todo' },
            { label: 'Checking it would go through', state: 'todo' },
          ]}
        />
      </ShellUiPage>
    )
  }

  const scanAgain = () => router.replace({ params: { mode: 'tx' }, pathname: '/scan' })

  if (check.error || check.data!.problems.length > 0) {
    const problems = check.error ? [formatError(check.error)] : check.data!.problems
    return (
      <ShellUiPage
        footer={
          <>
            <SawaButton icon="scan-outline" onPress={scanAgain}>
              Scan their new code
            </SawaButton>
            <SawaButton onPress={() => router.dismissTo('/offer')} variant="quiet">
              Back to your offer
            </SawaButton>
          </>
        }
      >
        <SawaNote title="Sawa won't sign this" tone="bad">
          {problems.map((p) => `• ${p}`).join('\n')}
        </SawaNote>
        <Text className="font-body text-[15px] leading-5 text-muted dark:text-muted-dark">
          Nothing was signed or sent. Ask them to scan the offer on your screen and sign again.
        </Text>
      </ShellUiPage>
    )
  }

  const { failure, shortBy, swap } = check.data!
  const giveSymbol = symbolFor(cluster.id, assetId(swap.makerLeg.asset))
  const getSymbol = symbolFor(cluster.id, assetId(swap.takerLeg.asset))
  const sending = send.isPending
  const cancelled = send.isError && isWalletCancel(send.error)
  const blocked = !!shortBy || !!failure || expiry.expired

  return (
    <ShellUiPage
      footer={
        expiry.expired && !sending ? (
          <SawaButton icon="scan-outline" onPress={scanAgain}>
            Scan their new code
          </SawaButton>
        ) : (
          <SawaButton disabled={blocked || sending} icon="paper-plane-outline" onPress={() => send.mutate()}>
            {sending ? 'Sending…' : 'Sign and send'}
          </SawaButton>
        )
      }
    >
      <SawaTicket>
        <TicketHalf>
          <TicketAmount
            amount={fmtAmount(Number(fromBaseUnits(swap.makerLeg.amount, swap.makerLeg.asset.decimals)))}
            label="You send"
            note={swap.quote ? `Agreed at ${fmtFiat(swap.quote.fiatValue, swap.quote.fiat)}` : undefined}
            symbol={giveSymbol}
          />
        </TicketHalf>
        <TicketSeam>
          <TicketRate text={swap.quote ? rateText(giveSymbol, swap.quote.mid, getSymbol) : 'agreed rate'} />
        </TicketSeam>
        <TicketHalf>
          <TicketAmount
            amount={fmtAmount(Number(fromBaseUnits(swap.takerLeg.amount, swap.takerLeg.asset.decimals)))}
            label={`You get from ${shortAddress(swap.taker)}`}
            symbol={getSymbol}
          />
          {!sending && !expiry.expired ? <SawaCountdown secondsLeft={expiry.secondsLeft} total={expiry.total} /> : null}
        </TicketHalf>
      </SawaTicket>

      {sending ? (
        <SawaSteps
          steps={[
            { label: 'Approve in your wallet', state: phase === 'wallet' ? 'active' : 'done' },
            {
              label: 'Sending to Solana',
              state: phase === 'sending' ? 'active' : phase === 'confirming' ? 'done' : 'todo',
            },
            { label: 'Confirming both transfers', state: phase === 'confirming' ? 'active' : 'todo' },
          ]}
        />
      ) : (
        <>
          {expiry.expired ? (
            <SawaNote title="Their signature has expired" tone="warn">
              Solana only accepts it for about a minute. Ask them to tap Sign again, then scan the new code.
            </SawaNote>
          ) : shortBy ? (
            <SawaNote title={`You don't have enough ${giveSymbol}`} tone="bad">
              {`This swap sends ${fromBaseUnits(shortBy.need, swap.makerLeg.asset.decimals)} ${giveSymbol}; your wallet has ${fromBaseUnits(shortBy.have, swap.makerLeg.asset.decimals)}.`}
            </SawaNote>
          ) : failure ? (
            <SawaNote title="This swap wouldn't go through" tone="bad">
              {failure}
            </SawaNote>
          ) : (
            <View className="gap-2">
              <SawaNote title="Same tokens, amounts and rate as your offer" tone="good" />
              <SawaNote title={`${shortAddress(swap.taker)} has signed`} tone="good" />
              <SawaNote title="Checked with Solana: it will go through" tone="good">
                Both transfers happen together or not at all. You pay the network fee, a fraction of a cent.
              </SawaNote>
            </View>
          )}
          {cancelled ? (
            <SawaNote title="You didn't sign. Nothing was sent." tone="plain">
              {expiry.expired ? undefined : 'You can still sign while the code is valid.'}
            </SawaNote>
          ) : send.isError ? (
            <SawaNote title="Not sent" tone="bad">
              {explainSendError(send.error)}
            </SawaNote>
          ) : null}
        </>
      )}
    </ShellUiPage>
  )
}
