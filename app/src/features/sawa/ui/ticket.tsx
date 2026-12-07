import type { PropsWithChildren, ReactNode } from 'react'
import { Text, View } from 'react-native'

/**
 * The deal ticket: one object with the two sides of a trade, split by a perforated seam.
 * The seam carries the "=" (sawa: equal, fair) and the mid rate both phones agree on.
 */
export function SawaTicket({ children }: PropsWithChildren) {
  return <View className="overflow-hidden rounded-[28px] bg-ticket dark:bg-ticket-dark">{children}</View>
}

export function TicketHalf({ children }: PropsWithChildren) {
  return <View className="gap-3 px-6 py-6">{children}</View>
}

const NOTCH = 36
const DOTS = 7

function Perforation() {
  return (
    <View className="flex-1 flex-row items-center justify-evenly">
      {Array.from({ length: DOTS }, (_, i) => (
        <View className="h-[3px] w-[6px] rounded-full bg-paper dark:bg-paper-dark" key={i} />
      ))}
    </View>
  )
}

/** The seam between the halves. `children` sits in the middle: normally the rate. */
export function TicketSeam({ children }: { children: ReactNode }) {
  return (
    <View className="flex-row items-center" style={{ height: NOTCH }}>
      <View
        className="rounded-full bg-paper dark:bg-paper-dark"
        style={{ height: NOTCH, marginLeft: -NOTCH / 2, width: NOTCH }}
      />
      <Perforation />
      {children}
      <Perforation />
      <View
        className="rounded-full bg-paper dark:bg-paper-dark"
        style={{ height: NOTCH, marginRight: -NOTCH / 2, width: NOTCH }}
      />
    </View>
  )
}

/** The "=" disc on the seam, with the rate beside it. */
export function TicketRate({ text }: { text: string }) {
  return (
    <View
      accessibilityLabel={`Mid price ${text}`}
      className="flex-row items-center gap-2 rounded-full bg-jade-soft py-1 pl-1 pr-3 dark:bg-jade-deep"
    >
      <View className="h-7 w-7 items-center justify-center rounded-full bg-jade">
        <Text className="font-display text-lg leading-6 text-white">=</Text>
      </View>
      <Text className="font-body-medium text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
}

/** A label, a large amount with its token, and an optional line under it (usually the fiat value). */
export function TicketAmount({
  amount,
  label,
  note,
  symbol,
}: {
  amount: string
  label: string
  note?: string
  symbol: string
}) {
  return (
    <View className="gap-1">
      <Text className="font-body text-[15px] text-muted dark:text-muted-dark">{label}</Text>
      <View className="flex-row flex-wrap items-baseline gap-x-2">
        <Text
          adjustsFontSizeToFit
          className="font-display text-[44px] leading-[50px] text-ink dark:text-ink-dark"
          numberOfLines={1}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {amount}
        </Text>
        <Text className="font-display-bold text-2xl text-muted dark:text-muted-dark">{symbol}</Text>
      </View>
      {note ? <Text className="font-body text-[15px] text-muted dark:text-muted-dark">{note}</Text> : null}
    </View>
  )
}

/** A two-column fact row inside a ticket half. */
export function TicketRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-baseline justify-between gap-4">
      <Text className="font-body text-[15px] text-muted dark:text-muted-dark">{label}</Text>
      <Text className="shrink text-right font-body-medium text-[15px] text-ink dark:text-ink-dark">{value}</Text>
    </View>
  )
}

/** A plain label on the seam, for tickets that carry no rate (the wallet, say). */
export function TicketTag({ text }: { text: string }) {
  return (
    <View className="rounded-full bg-jade-soft px-4 py-1.5 dark:bg-jade-deep">
      <Text className="font-body-medium text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
}
