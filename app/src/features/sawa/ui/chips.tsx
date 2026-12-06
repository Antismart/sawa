import { Pressable, Text, View } from 'react-native'

export function SawaChips<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label?: string
  onChange: (value: T) => void
  options: { label: string; value: T }[]
  value: T | null
}) {
  return (
    <View className="gap-2">
      {label ? <Text className="font-body text-[15px] text-muted dark:text-muted-dark">{label}</Text> : null}
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {options.map((o) => {
          const selected = o.value === value
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className={`rounded-full border-2 px-4 py-2 ${selected ? 'border-ink bg-ink dark:border-ink-dark dark:bg-ink-dark' : 'border-ink/15 bg-transparent dark:border-ink-dark/20'}`}
              key={o.value}
              android_ripple={{ borderless: false, color: 'transparent' }}
              onPress={() => onChange(o.value)}
            >
              <Text
                className={`font-body-medium text-[15px] ${selected ? 'text-paper dark:text-paper-dark' : 'text-ink dark:text-ink-dark'}`}
              >
                {o.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
