import Ionicons from '@expo/vector-icons/Ionicons'
import type { ReactNode } from 'react'
import { Text, View } from 'react-native'

type Tone = 'good' | 'warn' | 'bad' | 'plain'

const box: Record<Tone, string> = {
  bad: 'bg-alarm-soft',
  good: 'bg-jade-soft dark:bg-jade-deep',
  plain: 'bg-ticket dark:bg-ticket-dark',
  warn: 'bg-marigold-soft',
}
const ink: Record<Tone, string> = {
  bad: 'text-alarm',
  good: 'text-jade-deep dark:text-ink-dark',
  plain: 'text-ink dark:text-ink-dark',
  warn: 'text-marigold-ink',
}
const iconFor: Record<
  Tone,
  { color: string; name: 'checkmark-circle' | 'alert-circle' | 'close-circle' | 'information-circle' }
> = {
  bad: { color: '#A3261B', name: 'close-circle' },
  good: { color: '#0B7A55', name: 'checkmark-circle' },
  plain: { color: '#5E6E66', name: 'information-circle' },
  warn: { color: '#B07F00', name: 'alert-circle' },
}

/** A short statement with a tone: a check that passed, something to look at, or a refusal. */
export function SawaNote({ children, title, tone }: { children?: ReactNode; title: string; tone: Tone }) {
  return (
    <View className={`flex-row gap-3 rounded-2xl px-4 py-3 ${box[tone]}`}>
      <Ionicons color={iconFor[tone].color} name={iconFor[tone].name} size={22} />
      <View className="shrink gap-0.5">
        <Text className={`font-body-medium text-[15px] ${ink[tone]}`}>{title}</Text>
        {children ? <Text className={`font-body text-[14px] leading-5 ${ink[tone]}`}>{children}</Text> : null}
      </View>
    </View>
  )
}
