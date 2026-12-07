import { useStore } from '@nanostores/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fromBaseUnits, toNumber } from '@/features/sawa/core/amount'
import { decodeOfferFromQr, resolveAsset } from '@/features/sawa/core/chain'
import {
  buildSwapTransaction,
  encodeQuoteMemo,
  encodeSwapForQr,
  mergeSignatures,
} from '@/features/sawa/core/swap-transaction'
import { $fiat, $lastReceipt } from '@/features/sawa/data-access/sawa-store'
import { balanceOf, isWalletCancel, simulateSwap } from '@/features/sawa/data-access/preflight'
import { waitForSwapLanding } from '@/features/sawa/data-access/submit'
import { useExpiry } from '@/features/sawa/data-access/use-expiry'
import { useQuote } from '@/features/sawa/data-access/use-quote'
import { priceMintFor, symbolFor } from '@/features/sawa/tokens'
import { driftPct, fmtAmount, fmtFiat, shortAddress } from '@/features/sawa/ui/format'
import { SawaButton } from '@/features/sawa/ui/button'
import { SawaCountdown } from '@/features/sawa/ui/countdown'
import { haptics } from '@/features/sawa/ui/haptics'
import { SawaNote } from '@/features/sawa/ui/note'
import { SawaQrDisplay } from '@/features/sawa/ui/qr-display'
import { rateText, SawaAttribution, SawaDexNote, SawaDriftNote } from '@/features/sawa/ui/rate-card'
import { SawaTicket, TicketAmount, TicketHalf, TicketRate, TicketSeam } from '@/features/sawa/ui/ticket'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

/** Phone B: check the offer against its own CoinGecko fetch, build the swap, sign, hand back. */
export function SawaFeatureAccept({ payload }: { payload: string }) {
  const { account, connect, signTransactions } = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const fiat = useStore($fiat)

  const offer = useMemo(() => {
    try {
      return { value: decodeOfferFromQr(payload) }
    } catch (error) {
      return { error: formatError(error) }
    }
  }, [payload])
  const o = offer.value

  // Decimals and token programs come from chain, not from the other phone.
  const assets = useQuery({
    enabled: !!o,
    queryFn: async () => {
      const [give, get] = await Promise.all([
        resolveAsset(client.rpc, o!.giveMint),
        resolveAsset(client.rpc, o!.getMint),
      ])
      return { get, give }
    },
    queryKey: ['sawa-assets', cluster.id, o?.giveMint, o?.getMint],
  })

  const givePrice = o ? priceMintFor(cluster.id, o.giveMint) : null
  const getPrice = o ? priceMintFor(cluster.id, o.getMint) : null
  const giveAmount = o && assets.data ? toNumber(BigInt(o.giveAmount), assets.data.give.decimals) : 0
  const getAmount = o && assets.data ? toNumber(BigInt(o.getAmount), assets.data.get.decimals) : undefined
  const quote = useQuote({ fiat: o?.quote.fiat ?? fiat, get: getPrice, give: givePrice, giveAmount })

  // Both sides' balances, so nobody signs a swap that can't settle.
  const balances = useQuery({
    enabled: !!o && !!account && !!assets.data,
    queryFn: async () => {
      const [mine, theirs] = await Promise.all([
        balanceOf(client, account!.address, assets.data!.get),
        balanceOf(client, o!.maker, assets.data!.give),
      ])
      return { mine, theirs }
    },
    queryKey: ['sawa-balances', cluster.id, account?.address, o?.maker, o?.giveMint, o?.getMint],
    refetchInterval: 15_000,
  })

  const [phase, setPhase] = useState<'checking' | 'wallet' | null>(null)
  const sign = useMutation({
    mutationFn: async () => {
      if (!o || !account || !assets.data) throw new Error('Not ready')
      setPhase('checking')
      const { value: blockhash } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
      const unsigned = await buildSwapTransaction({
        blockhash,
        maker: o.maker,
        makerLeg: { amount: BigInt(o.giveAmount), asset: assets.data.give },
        quote: o.quote,
        taker: account.address,
        takerLeg: { amount: BigInt(o.getAmount), asset: assets.data.get },
      })
      // Dry run first: if Solana would refuse it, say so before the wallet opens.
      const failure = await simulateSwap(client, unsigned)
      if (failure) throw new Error(failure)
      // Phone B signs first, through Mobile Wallet Adapter. The fee payer's (A's) slot stays empty.
      setPhase('wallet')
      const fromWallet = await signTransactions(unsigned)
      const signed = mergeSignatures(unsigned, fromWallet)
      return {
        lastValidBlockHeight: blockhash.lastValidBlockHeight,
        qr: encodeSwapForQr(signed, blockhash.lastValidBlockHeight),
      }
    },
    onError: (error) => {
      if (!isWalletCancel(error)) haptics.error()
    },
    onSettled: () => setPhase(null),
    onSuccess: () => haptics.success(),
  })

  const expiry = useExpiry(client, sign.data?.lastValidBlockHeight)

  // After signing: watch for A to land the swap, then show the receipt.
  useEffect(() => {
    if (!sign.data || !o || !account || !assets.data) return
    const controller = new AbortController()
    void waitForSwapLanding({
      client,
      lastValidBlockHeight: sign.data.lastValidBlockHeight,
      memo: encodeQuoteMemo(o.quote),
      signal: controller.signal,
      taker: account.address,
    }).then((signature) => {
      if (!signature || controller.signal.aborted) return
      $lastReceipt.set({
        cluster: cluster.id,
        dexLossFiat: null,
        fiat: o.quote.fiat,
        fiatValue: o.quote.fiatValue,
        getAmount: fromBaseUnits(BigInt(o.getAmount), assets.data.get.decimals),
        getSymbol: symbolFor(cluster.id, o.getMint),
        giveAmount: fromBaseUnits(BigInt(o.giveAmount), assets.data.give.decimals),
        giveSymbol: symbolFor(cluster.id, o.giveMint),
        mid: o.quote.mid,
        quotedAt: o.quote.t,
        role: 'taker',
        signature,
      })
      router.replace('/receipt')
    })
    return () => controller.abort()
  }, [sign.data, o, account, assets.data, client, cluster.id])

  if (offer.error) return <Problem title="Couldn't read that offer" text={offer.error} />
  if (!o) return null
  if (o.cluster !== cluster.id) {
    return (
      <Problem
        title="This offer is for another network"
        text={`The offer is on ${o.cluster} and this phone is on ${cluster.id}. Switch network on the home screen and scan again.`}
      />
    )
  }
  if (!account) {
    return (
      <ShellUiPage centered>
        <SawaNote title="Connect a wallet to accept this offer" tone="plain">
          Your wallet signs the swap. Sawa never holds your tokens.
        </SawaNote>
        <SawaButton icon="wallet-outline" onPress={() => void connect().catch(() => undefined)}>
          Connect wallet
        </SawaButton>
      </ShellUiPage>
    )
  }
  if (account.address === o.maker) {
    return <Problem title="This is your own offer" text="Show it to the other phone and let them scan it." />
  }
  if (!givePrice || !getPrice) {
    return (
      <Problem
        title="Sawa can't price one of these tokens"
        text="Sawa only accepts tokens it can price on CoinGecko for this network."
      />
    )
  }

  const giveSymbol = symbolFor(cluster.id, o.giveMint)
  const getSymbol = symbolFor(cluster.id, o.getMint)
  const rate = rateText(giveSymbol, quote.data?.mid ?? o.quote.mid, getSymbol)

  // Read before narrowing on sign.data: a failed re-sign keeps the last good code around.
  const signError = sign.error
  if (sign.data) {
    return (
      <ShellUiPage
        footer={
          <SawaButton onPress={() => router.back()} variant="quiet">
            Cancel
          </SawaButton>
        }
      >
        <SawaTicket>
          <TicketHalf>
            {expiry.expired ? (
              <View className="items-center gap-3 py-10">
                <Ionicons color="#B07F00" name="time-outline" size={48} />
                <Text className="text-center font-display-bold text-2xl text-ink dark:text-ink-dark">
                  This code has expired
                </Text>
                <Text className="text-center font-body text-[15px] leading-5 text-muted dark:text-muted-dark">
                  Solana only accepts a signature for about a minute. Sign again to get a fresh code.
                </Text>
              </View>
            ) : (
              <SawaQrDisplay
                caption="Hold this up for them to scan. Their phone checks it before they sign and send."
                value={sign.data.qr}
              />
            )}
          </TicketHalf>
          <TicketSeam>
            <TicketRate text={rateText(giveSymbol, o.quote.mid, getSymbol)} />
          </TicketSeam>
          <TicketHalf>
            {expiry.expired ? (
              <>
                {signError && isWalletCancel(signError) ? (
                  <SawaNote title="You didn't sign. Nothing was sent." tone="plain" />
                ) : signError ? (
                  <SawaNote title="Not signed" tone="bad">
                    {formatError(signError)}
                  </SawaNote>
                ) : null}
                <SawaButton disabled={sign.isPending} icon="refresh" onPress={() => sign.mutate()}>
                  {phase === 'checking'
                    ? 'Checking the swap…'
                    : phase === 'wallet'
                      ? 'Approve in your wallet…'
                      : 'Sign again'}
                </SawaButton>
              </>
            ) : (
              <>
                <SawaCountdown secondsLeft={expiry.secondsLeft} total={expiry.total} />
                <View className="flex-row items-center gap-3">
                  <ActivityIndicator color="#0B7A55" />
                  <Text className="shrink font-body text-[15px] leading-5 text-ink dark:text-ink-dark">
                    Waiting for them to send it. This screen moves on by itself when the swap lands.
                  </Text>
                </View>
              </>
            )}
          </TicketHalf>
        </SawaTicket>
      </ShellUiPage>
    )
  }

  const q = quote.data
  const offerVsMid = q && getAmount !== undefined ? driftPct(getAmount, q.getAmountAtMid) : null
  const getAsset = assets.data?.get
  const giveAsset = assets.data?.give
  const shortMine = balances.data && balances.data.mine < BigInt(o.getAmount)
  const shortTheirs = balances.data && balances.data.theirs < BigInt(o.giveAmount)
  const blocked = !q || !!shortMine || !!shortTheirs || sign.isPending
  const cancelled = sign.isError && isWalletCancel(sign.error)

  return (
    <ShellUiPage
      footer={
        <>
          <SawaButton disabled={blocked} icon="finger-print" onPress={() => sign.mutate()}>
            {phase === 'checking'
              ? 'Checking the swap…'
              : phase === 'wallet'
                ? 'Approve in your wallet…'
                : 'Sign with wallet'}
          </SawaButton>
          <SawaButton onPress={() => router.back()} variant="quiet">
            Decline
          </SawaButton>
        </>
      }
      onRefresh={() => Promise.all([quote.refetch(), balances.refetch()])}
    >
      <SawaTicket>
        <TicketHalf>
          <TicketAmount
            amount={fmtAmount(giveAmount)}
            label={`${shortAddress(o.maker)} gives you`}
            note={q ? `About ${fmtFiat(q.fiat.giveValue, q.fiat.code)}` : undefined}
            symbol={giveSymbol}
          />
        </TicketHalf>
        <TicketSeam>
          <TicketRate text={rate} />
        </TicketSeam>
        <TicketHalf>
          <TicketAmount
            amount={getAmount !== undefined ? fmtAmount(getAmount) : '…'}
            label="You give them"
            note={
              offerVsMid !== null && Math.abs(offerVsMid) >= 0.01
                ? `${Math.abs(offerVsMid).toFixed(2)}% ${offerVsMid > 0 ? 'more' : 'less'} than the mid price right now`
                : undefined
            }
            symbol={getSymbol}
          />
          {q ? <SawaAttribution quote={q} /> : null}
        </TicketHalf>
      </SawaTicket>

      {shortMine && getAsset ? (
        <SawaNote title={`You don't have enough ${getSymbol}`} tone="bad">
          {`This swap needs ${fromBaseUnits(BigInt(o.getAmount), getAsset.decimals)} ${getSymbol}; your wallet has ${fromBaseUnits(balances.data!.mine, getAsset.decimals)}.`}
        </SawaNote>
      ) : null}
      {shortTheirs && giveAsset ? (
        <SawaNote title={`They don't have enough ${giveSymbol}`} tone="bad">
          {`Their offer is for ${fromBaseUnits(BigInt(o.giveAmount), giveAsset.decimals)} ${giveSymbol} but their wallet has ${fromBaseUnits(balances.data!.theirs, giveAsset.decimals)}. Ask them to make a smaller offer.`}
        </SawaNote>
      ) : null}
      {q ? <SawaDriftNote mine={q.mid} theirs={o.quote.mid} /> : null}
      {q ? <SawaDexNote getSymbol={getSymbol} quote={q} /> : null}
      {!q ? (
        quote.error ? (
          <SawaNote title="Couldn't get a rate on this phone" tone="bad">
            {`${formatError(quote.error)}. Sawa won't let you sign without checking the rate yourself.`}
          </SawaNote>
        ) : (
          <SawaNote title="Getting the CoinGecko rate on this phone…" tone="plain" />
        )
      ) : null}

      {cancelled ? (
        <SawaNote title="You didn't sign. Nothing was sent." tone="plain">
          {"Tap the button again when you're ready."}
        </SawaNote>
      ) : sign.isError ? (
        <SawaNote title="Not signed" tone="bad">
          {formatError(sign.error)}
        </SawaNote>
      ) : null}

      {getAmount !== undefined ? (
        <Text className="font-body text-[15px] leading-5 text-muted dark:text-muted-dark">
          You sign first. Nothing moves until they check it and sign too, and then both transfers happen in one go.
        </Text>
      ) : null}
    </ShellUiPage>
  )
}

function Problem({ text, title }: { text: string; title: string }) {
  return (
    <ShellUiPage
      footer={
        <SawaButton onPress={() => router.back()} variant="secondary">
          Back
        </SawaButton>
      }
    >
      <SawaNote title={title} tone="bad">
        {text}
      </SawaNote>
    </ShellUiPage>
  )
}
