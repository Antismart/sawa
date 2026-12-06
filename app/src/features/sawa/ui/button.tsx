import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'

type Variant = 'primary' | 'secondary' | 'quiet'

const box: Record<Variant, string> = {
  primary: 'bg-jade',
  quiet: 'bg-transparent',
  secondary: 'border-2 border-ink/15 bg-ticket dark:border-ink-dark/20 dark:bg-ticket-dark',
}
const label: Record<Variant, string> = {
  primary: 'text-white',
  quiet: 'text-jade dark:text-[#5FD3A6]',
  secondary: 'text-ink dark:text-ink-dark',
}

export function SawaButton({
  children,
  disabled,
  icon,
  onPress,
  variant = 'primary',
}: {
  children: ReactNode
  disabled?: boolean
  icon?: ComponentProps<typeof Ionicons>['name']
  onPress: () => void
  variant?: Variant
}) {
  const { isDark } = useTheme()
  const iconColor =
    variant === 'primary'
      ? '#FFFFFF'
      : variant === 'quiet'
        ? isDark
          ? '#5FD3A6'
          : '#0B7A55'
        : isDark
          ? '#E6EFEA'
          : '#10231C'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.85 : 1 })}
    >
      <View
        className={`flex-row items-center justify-center gap-2 rounded-full px-6 ${variant === 'quiet' ? 'h-11' : 'h-14'} ${box[variant]}`}
      >
        {icon ? <Ionicons color={iconColor} name={icon} size={20} /> : null}
        <Text className={`font-body-medium text-[17px] ${label[variant]}`}>{children}</Text>
      </View>
    </Pressable>
  )
}
