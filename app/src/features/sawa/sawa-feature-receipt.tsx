import { useStore } from '@nanostores/react'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Linking, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { $lastReceipt } from '@/features/sawa/data-access/sawa-store'
import { SawaButton } from '@/features/sawa/ui/button'
import { fmtAmount, fmtFiat, fmtTime, shortAddress } from '@/features/sawa/ui/format'
import { haptics } from '@/features/sawa/ui/haptics'
import { rateText } from '@/features/sawa/ui/rate-card'
import { SawaTicket, TicketAmount, TicketHalf, TicketRate, TicketRow, TicketSeam } from '@/features/sawa/ui/ticket'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

/** The ticket, stamped. Both phones end here with the same facts. */
export function SawaFeatureReceipt() {
  const r = useStore($lastReceipt)
  if (!r) return null
  const clusterParam = r.cluster.split(':')[1] ?? 'devnet'
  const url = `https://explorer.solana.com/tx/${r.signature}${clusterParam === 'mainnet' ? '' : `?cluster=${clusterParam}`}`
  const maker = r.role === 'maker'
  const sent = maker ? { amount: r.giveAmount, symbol: r.giveSymbol } : { amount: r.getAmount, symbol: r.getSymbol }
  const got = maker ? { amount: r.getAmount, symbol: r.getSymbol } : { amount: r.giveAmount, symbol: r.giveSymbol }

  return (
    <ShellUiPage
      footer={
        <>
          <SawaButton onPress={() => router.dismissTo('/')}>Done</SawaButton>
          <SawaButton icon="open-outline" onPress={() => void Linking.openURL(url)} variant="quiet">
            View on Solana Explorer
          </SawaButton>
        </>
      }
    >
      <SawaTicket>
        <TicketHalf>
          <View className="flex-row items-start justify-between">
            <TicketAmount amount={fmtAmount(Number(got.amount))} label="You received" symbol={got.symbol} />
            <SettledStamp />
          </View>
          <TicketAmount amount={fmtAmount(Number(sent.amount))} label="You sent" symbol={sent.symbol} />
        </TicketHalf>
        <TicketSeam>
          <TicketRate text={rateText(r.giveSymbol, r.mid, r.getSymbol)} />
        </TicketSeam>
        <TicketHalf>
          <TicketRow label="Value" value={fmtFiat(r.fiatValue, r.fiat)} />
          <TicketRow label="Rate from" value="CoinGecko mid price" />
          <TicketRow label="Quoted at" value={fmtTime(r.quotedAt)} />
          <TicketRow label="Transaction" value={shortAddress(r.signature)} />
          <Text className="font-body text-[14px] leading-5 text-muted dark:text-muted-dark">
            One transaction with both signatures. The rate and the time it was quoted are written into it.
          </Text>
        </TicketHalf>
      </SawaTicket>
    </ShellUiPage>
  )
}

/** The one moment of motion in Sawa: the stamp lands on the ticket when the swap settles. */
function SettledStamp() {
  const reduced = useReducedMotion()
  const scale = useSharedValue(reduced ? 1 : 1.8)
  const opacity = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    // The thump of the stamp, felt as well as seen; it lands with the spring.
    const thump = setTimeout(haptics.success, reduced ? 0 : 300)
    if (reduced) return () => clearTimeout(thump)
    opacity.value = withDelay(250, withTiming(1, { duration: 120 }))
    scale.value = withDelay(250, withSpring(1, { damping: 11, stiffness: 220 }))
    return () => clearTimeout(thump)
  }, [opacity, reduced, scale])
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ rotate: '-8deg' }, { scale: scale.value }],
  }))
  return (
    <Animated.View
      accessibilityLabel="Settled"
      className="rounded-xl border-[3px] border-jade px-2 py-0.5"
      style={style}
    >
      <Text className="font-display text-lg text-jade">Settled</Text>
    </Animated.View>
  )
}
