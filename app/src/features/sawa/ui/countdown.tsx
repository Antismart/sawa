import { Text, View } from 'react-native'

/** How long a signed code stays valid, as a draining bar. Turns marigold in the last 20 seconds. */
export function SawaCountdown({ secondsLeft, total }: { secondsLeft: number | null; total: number | null }) {
  if (secondsLeft === null) {
    return (
      <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Checking how long it stays valid…</Text>
    )
  }
  const urgent = secondsLeft <= 20
  const fraction = total ? Math.min(1, secondsLeft / total) : 1
  return (
    <View
      accessibilityLabel={`Valid for ${secondsLeft} more seconds`}
      accessibilityRole="progressbar"
      className="gap-2"
    >
      <View className="flex-row items-baseline justify-between">
        <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Valid for</Text>
        <Text
          className={`font-display-bold text-xl ${urgent ? 'text-marigold-ink' : 'text-ink dark:text-ink-dark'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {secondsLeft}s
        </Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-paper dark:bg-paper-dark">
        <View
          className={`h-2 rounded-full ${urgent ? 'bg-marigold' : 'bg-jade'}`}
          style={{ width: `${fraction * 100}%` }}
        />
      </View>
    </View>
  )
}
