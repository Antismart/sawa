import Ionicons from '@expo/vector-icons/Ionicons'
import { ActivityIndicator, Text, View } from 'react-native'

export type StepState = 'done' | 'active' | 'todo'

/** Where a send is up to: each stage named, the current one spinning. */
export function SawaSteps({ steps }: { steps: { label: string; state: StepState }[] }) {
  return (
    <View accessibilityLiveRegion="polite" className="gap-3 rounded-[28px] bg-ticket px-6 py-5 dark:bg-ticket-dark">
      {steps.map((s) => (
        <View className="flex-row items-center gap-3" key={s.label}>
          <View className="h-6 w-6 items-center justify-center">
            {s.state === 'done' ? (
              <Ionicons color="#0B7A55" name="checkmark-circle" size={24} />
            ) : s.state === 'active' ? (
              <ActivityIndicator color="#0B7A55" />
            ) : (
              <View className="h-3 w-3 rounded-full border-2 border-ink/15 dark:border-ink-dark/20" />
            )}
          </View>
          <Text
            className={`font-body-medium text-[16px] ${s.state === 'todo' ? 'text-muted dark:text-muted-dark' : 'text-ink dark:text-ink-dark'}`}
          >
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  )
}
