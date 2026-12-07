import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { Pressable, Text } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated'

import { haptics } from '@/features/sawa/ui/haptics'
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

const SPRING = { damping: 18, mass: 0.6, stiffness: 420 }

/** Presses in under the thumb and ticks, like a physical key, rather than fading like a link. */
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
  const reduced = useReducedMotion()
  const scale = useSharedValue(1)
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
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
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      onPressIn={() => {
        if (!reduced) scale.set(withSpring(0.96, SPRING))
      }}
      onPressOut={() => {
        scale.set(withSpring(1, SPRING))
      }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View
        className={`flex-row items-center justify-center gap-2 rounded-full px-6 ${variant === 'quiet' ? 'h-11' : 'h-14'} ${box[variant]}`}
        style={style}
      >
        {icon ? <Ionicons color={iconColor} name={icon} size={20} /> : null}
        <Text className={`font-body-medium text-[17px] ${label[variant]}`}>{children}</Text>
      </Animated.View>
    </Pressable>
  )
}
