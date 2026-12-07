import { useStore } from '@nanostores/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fromBaseUnits, toBaseUnits } from '@/features/sawa/core/amount'
import { encodeOfferForQr, resolveAsset } from '@/features/sawa/core/chain'
import type { SawaOffer } from '@/features/sawa/core/types'
import { balanceOf } from '@/features/sawa/data-access/preflight'
import { $fiat, $myOffer, $myOfferLabel } from '@/features/sawa/data-access/sawa-store'
import { useQuote } from '@/features/sawa/data-access/use-quote'
import { FIATS, tokensForCluster } from '@/features/sawa/tokens'
import { SawaButton } from '@/features/sawa/ui/button'
import { SawaChips } from '@/features/sawa/ui/chips'
import { fmtAmount, fmtFiat } from '@/features/sawa/ui/format'
import { haptics } from '@/features/sawa/ui/haptics'
import { SawaNote } from '@/features/sawa/ui/note'
import { SawaQrDisplay } from '@/features/sawa/ui/qr-display'
import { rateText, SawaAttribution, SawaDexNote } from '@/features/sawa/ui/rate-card'
import { SawaTicket, TicketAmount, TicketHalf, TicketRate, TicketSeam } from '@/features/sawa/ui/ticket'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

/** SOL the maker keeps for the network fee and up to two new token accounts. */
const SOL_RESERVE = 0.005

export function SawaFeatureOffer() {
  const { account } = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const tokens = useMemo(() => tokensForCluster(cluster.id), [cluster.id])
  const fiat = useStore($fiat)
  const myOffer = useStore($myOffer)
  const myOfferLabel = useStore($myOfferLabel)

  const [giveMint, setGiveMint] = useState<string>(tokens[0].mint)
  const [getMint, setGetMint] = useState<string>(tokens.find((t) => t.mint !== tokens[0].mint)!.mint)
  const [amountText, setAmountText] = useState('')
  const [amountWidth, setAmountWidth] = useState<number | null>(null)
  const giveAmount = Number(amountText) || 0

  /** Picking the token you wanted as the one you give swaps the two, instead of leaving "You want" empty. */
  function chooseGive(mint: string) {
    if (mint === giveMint) return
    if (mint === getMint) setGetMint(giveMint)
    setGiveMint(mint)
    // The amount was in the old token's units; keeping it would silently re-denominate the offer.
    setAmountText('')
  }

  const give = tokens.find((t) => t.mint === giveMint)!
  const get = tokens.find((t) => t.mint === getMint)!
  const quote = useQuote({ fiat, get: get.priceMint, give: give.priceMint, giveAmount })

  // What this wallet holds of the token it gives, so it can't offer more than it has.
  const balance = useQuery({
    enabled: !!account,
    queryFn: async () => {
      const asset = await resolveAsset(client.rpc, give.mint)
      return { amount: await balanceOf(client, account!.address, asset), decimals: asset.decimals }
    },
    queryKey: ['sawa-balance', cluster.id, account?.address, give.mint],
    refetchInterval: 15_000,
  })
  const held = balance.data ? Number(fromBaseUnits(balance.data.amount, balance.data.decimals)) : null
  // Giving SOL: keep some back, because the maker also pays the fee and may open token accounts.
  const spendable = held === null ? null : give.mint === 'sol' ? Math.max(0, held - SOL_RESERVE) : held
  const tooMuch = spendable !== null && giveAmount > spendable

  const makeOffer = useMutation({
    mutationFn: async (): Promise<{ label: NonNullable<typeof myOfferLabel>; offer: SawaOffer }> => {
      if (!account || !quote.data) throw new Error('No quote yet')
      const [giveAsset, getAsset] = await Promise.all([
        resolveAsset(client.rpc, give.mint),
        resolveAsset(client.rpc, get.mint),
      ])
      const q = quote.data
      const offer: SawaOffer = {
        cluster: cluster.id,
        getAmount: toBaseUnits(q.getAmountAtMid.toFixed(getAsset.decimals), getAsset.decimals).toString(),
        getMint: get.mint,
        giveAmount: toBaseUnits(amountText, giveAsset.decimals).toString(),
        giveMint: give.mint,
        maker: account.address,
        quote: {
          fiat: q.fiat.code,
          fiatValue: Math.round(q.fiat.giveValue * 100) / 100,
          mid: Number(q.mid.toPrecision(8)),
          t: Math.floor(new Date(q.fetchedAt).getTime() / 1000),
        },
        v: 1,
      }
      const label = {
        get: fmtAmount(Number(fromBaseUnits(BigInt(offer.getAmount), getAsset.decimals))),
        getSymbol: get.symbol,
        give: fmtAmount(Number(fromBaseUnits(BigInt(offer.giveAmount), giveAsset.decimals))),
        giveSymbol: give.symbol,
      }
      return { label, offer }
    },
    onSuccess: ({ label, offer }) => {
      $myOfferLabel.set(label)
      $myOffer.set(offer)
    },
  })

  if (myOffer && myOffer.maker === account?.address) {
    return (
      <ShellUiPage
        footer={
          <>
            <SawaButton icon="scan-outline" onPress={() => router.push({ params: { mode: 'tx' }, pathname: '/scan' })}>
              Scan their signed code
            </SawaButton>
            <SawaButton
              onPress={() => {
                $myOffer.set(null)
                $myOfferLabel.set(null)
              }}
              variant="quiet"
            >
              Change offer
            </SawaButton>
          </>
        }
      >
        <SawaTicket>
          <TicketHalf>
            <SawaQrDisplay
              caption="Let them scan this. Their phone checks the rate on its own before they sign."
              value={encodeOfferForQr(myOffer)}
            />
          </TicketHalf>
          <TicketSeam>
            <TicketRate
              text={
                myOfferLabel
                  ? rateText(myOfferLabel.giveSymbol, myOffer.quote.mid, myOfferLabel.getSymbol)
                  : 'your offer'
              }
            />
          </TicketSeam>
          <TicketHalf>
            {myOfferLabel ? (
              <View className="flex-row justify-between gap-4">
                <TicketAmountSmall label="You give" value={`${myOfferLabel.give} ${myOfferLabel.giveSymbol}`} />
                <TicketAmountSmall
                  align="right"
                  label="You get"
                  value={`${myOfferLabel.get} ${myOfferLabel.getSymbol}`}
                />
              </View>
            ) : null}
            <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
              {`Worth ${fmtFiat(myOffer.quote.fiatValue, myOffer.quote.fiat)} at the mid price.`}
            </Text>
          </TicketHalf>
        </SawaTicket>
      </ShellUiPage>
    )
  }

  const options = tokens.map((t) => ({ label: t.symbol, value: t.mint }))
  const q = quote.data

  return (
    <ShellUiPage
      footer={
        <SawaButton
          disabled={!q || tooMuch || makeOffer.isPending}
          icon="qr-code-outline"
          onPress={() => makeOffer.mutate()}
        >
          {makeOffer.isPending ? 'Preparing…' : 'Show offer code'}
        </SawaButton>
      }
      onRefresh={() => Promise.all([quote.refetch(), balance.refetch()])}
    >
      <SawaTicket>
        <TicketHalf>
          <SawaChips label="You give" onChange={chooseGive} options={options} value={giveMint} />
          <View className="flex-row items-baseline gap-2">
            {/* Measures the typed amount so the input hugs it and the token sits right after the number */}
            <Text
              aria-hidden
              className="absolute font-display text-[44px] opacity-0"
              onLayout={(e) => setAmountWidth(e.nativeEvent.layout.width)}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {amountText || '0'}
            </Text>
            <TextInput
              accessibilityLabel={`Amount of ${give.symbol} to give`}
              className="font-display text-[44px] text-ink dark:text-ink-dark"
              inputMode="decimal"
              keyboardType="decimal-pad"
              onChangeText={(t) => setAmountText(t.replace(',', '.'))}
              placeholder="0"
              placeholderTextColor="#A9B6AF"
              style={{
                fontVariant: ['tabular-nums'],
                maxWidth: '75%',
                paddingHorizontal: 0,
                paddingVertical: 0,
                width: amountWidth === null ? undefined : amountWidth + 6,
              }}
              value={amountText}
            />
            <Text className="font-display-bold text-2xl text-muted dark:text-muted-dark">{give.symbol}</Text>
          </View>
          <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
            {q ? `About ${fmtFiat(q.fiat.giveValue, q.fiat.code)}` : `How much ${give.symbol} you give`}
          </Text>
          {held !== null ? (
            <View className="flex-row items-center gap-3">
              <Text
                className={`flex-1 font-body-medium text-[15px] ${tooMuch ? 'text-alarm' : 'text-muted dark:text-muted-dark'}`}
              >
                {tooMuch
                  ? give.mint === 'sol'
                    ? `More than you can offer: you have ${fmtAmount(held)} SOL and need about ${SOL_RESERVE} for fees.`
                    : `More than the ${fmtAmount(held)} ${give.symbol} in your wallet.`
                  : `You have ${fmtAmount(held)} ${give.symbol}`}
              </Text>
              {spendable ? (
                <Pressable
                  accessibilityHint={`Offers all the ${give.symbol} you can spend.`}
                  accessibilityRole="button"
                  className="min-h-9 justify-center rounded-full bg-jade-soft px-4 dark:bg-jade-deep"
                  hitSlop={6}
                  onPress={() => {
                    haptics.select()
                    setAmountText(maxText(spendable))
                  }}
                  style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.95 : 1 }] })}
                >
                  <Text className="font-body-medium text-[14px] text-jade-deep dark:text-ink-dark">Max</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </TicketHalf>
        <TicketSeam>
          <TicketRate text={q ? rateText(give.symbol, q.mid, get.symbol) : 'mid price'} />
        </TicketSeam>
        <TicketHalf>
          <SawaChips
            label="You get"
            onChange={setGetMint}
            options={options.filter((o) => o.value !== giveMint)}
            value={getMint}
          />
          {q ? (
            <TicketAmount amount={fmtAmount(q.getAmountAtMid)} label="At the mid price" symbol={get.symbol} />
          ) : (
            <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
              {quote.isFetching ? 'Getting the CoinGecko rate…' : 'Enter an amount to see what you get.'}
            </Text>
          )}
          {q ? <SawaAttribution quote={q} /> : null}
        </TicketHalf>
      </SawaTicket>

      {q ? <SawaDexNote getSymbol={get.symbol} quote={q} /> : null}
      {quote.error ? (
        <SawaNote title="Couldn't get a rate" tone="bad">
          {formatError(quote.error)}
        </SawaNote>
      ) : null}
      {makeOffer.error ? (
        <SawaNote title="Couldn't make the offer" tone="bad">
          {formatError(makeOffer.error)}
        </SawaNote>
      ) : null}

      <SawaChips
        label="Show values in"
        onChange={(f) => $fiat.set(f)}
        options={FIATS.map((f) => ({ label: f.toUpperCase(), value: f }))}
        value={fiat}
      />
    </ShellUiPage>
  )
}

/** The spendable amount as typed text, rounded down so Max never asks for more than is there. */
function maxText(spendable: number) {
  const floored = Math.floor(spendable * 1e6) / 1e6
  return floored.toFixed(6).replace(/\.?0+$/, '')
}

function TicketAmountSmall({ align, label, value }: { align?: 'right'; label: string; value: string }) {
  return (
    <View className={`shrink gap-1 ${align === 'right' ? 'items-end' : ''}`}>
      <Text className="font-body text-[15px] text-muted dark:text-muted-dark">{label}</Text>
      <Text className="font-display-bold text-xl text-ink dark:text-ink-dark">{value}</Text>
    </View>
  )
}
