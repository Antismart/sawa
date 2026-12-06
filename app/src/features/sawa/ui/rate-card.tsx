import { Text } from 'react-native'

import type { SawaQuote } from '@/features/sawa/data-access/use-quote'
import { driftPct, fmtAmount, fmtFiat, fmtTime, fmtUsdCompact } from '@/features/sawa/ui/format'
import { SawaNote } from '@/features/sawa/ui/note'

/** Drift above this between the two phones' independently fetched rates is flagged. */
export const DRIFT_WARN_PCT = 1

export function rateText(giveSymbol: string, mid: number, getSymbol: string) {
  return `1 ${giveSymbol} = ${fmtAmount(mid)} ${getSymbol}`
}

/** Required CoinGecko attribution, with the time this phone fetched the price. */
export function SawaAttribution({ quote }: { quote: SawaQuote }) {
  return (
    <Text className="font-body text-[13px] text-muted dark:text-muted-dark">
      {quote.attribution}, fetched {fmtTime(quote.fetchedAt)}
    </Text>
  )
}

/** What selling the same amount into the deepest real pool would cost instead. */
export function SawaDexNote({ getSymbol, quote }: { getSymbol: string; quote: SawaQuote }) {
  if (!quote.dex) {
    return <SawaNote title="No DEX pool found to compare against" tone="plain" />
  }
  const d = quote.dex
  const pct = d.impactPct < 0.1 ? 'under 0.1%' : `about ${d.impactPct.toFixed(1)}%`
  const loss = d.lossFiat >= 1 ? `, ${fmtFiat(d.lossFiat, quote.fiat.code)} less` : ''
  return (
    <SawaNote title={`On a DEX you'd lose ${pct} to slippage`} tone={d.impactPct >= 1 ? 'warn' : 'plain'}>
      {`You'd get about ${fmtAmount(d.getAmountViaDex)} ${getSymbol}${loss}. Estimated from the ${d.pool.name} pool (${fmtUsdCompact(d.pool.reserveUsd)} deep), before pool fees.`}
    </SawaNote>
  )
}

/** Compares this phone's rate with the one the other phone stamped on the offer. */
export function SawaDriftNote({ mine, theirs }: { mine: number; theirs: number }) {
  const drift = driftPct(mine, theirs)
  const sign = drift >= 0 ? '+' : ''
  return Math.abs(drift) > DRIFT_WARN_PCT ? (
    <SawaNote title={`The rate moved ${sign}${drift.toFixed(2)}% since they made the offer`} tone="warn">
      Agree a new offer if that matters to you.
    </SawaNote>
  ) : (
    <SawaNote title="Your phone's rate matches theirs" tone="good">
      {Math.abs(drift) < 0.005
        ? 'Same rate as on their offer.'
        : `Within ${sign}${drift.toFixed(2)}% of the rate on their offer.`}
    </SawaNote>
  )
}
