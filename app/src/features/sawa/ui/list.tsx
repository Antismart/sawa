import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { Children, Fragment } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'

import { haptics } from '@/features/sawa/ui/haptics'
import { useTheme } from '@/features/shell/data-access/use-theme'

/** A grouped list, the way phone settings look: one rounded block, rows split by hairlines. */
export function SawaList({ children, title }: { children: ReactNode; title?: string }) {
  const rows = Children.toArray(children).filter(Boolean)
  return (
    <View className="gap-2">
      {title ? (
        <Text className="px-1 font-body-medium text-[13px] uppercase tracking-wider text-muted dark:text-muted-dark">
          {title}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-[24px] bg-ticket dark:bg-ticket-dark">
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View className="ml-[68px] h-px bg-ink/10 dark:bg-ink-dark/10" /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  )
}

/** One tappable row: icon tile, title, optional subtitle, chevron. Ripples on Android, dims on iOS. */
export function SawaListRow({
  accessibilityHint,
  icon,
  onPress,
  subtitle,
  title,
  trailing,
}: {
  accessibilityHint?: string
  icon: ComponentProps<typeof Ionicons>['name']
  onPress?: () => void
  subtitle?: string
  title: string
  trailing?: ReactNode
}) {
  const { isDark, mutedColor } = useTheme()
  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={onPress ? { color: isDark ? '#ffffff14' : '#10231C14' } : undefined}
      disabled={!onPress}
      onPress={
        onPress
          ? () => {
              haptics.tap()
              onPress()
            }
          : undefined
      }
      style={({ pressed }) => ({
        backgroundColor: pressed && Platform.OS === 'ios' ? (isDark ? '#1E2E28' : '#F1F4F2') : undefined,
      })}
    >
      <View className="min-h-16 flex-row items-center gap-4 px-4 py-3">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-jade-soft dark:bg-jade-deep">
          <Ionicons color={isDark ? '#5FD3A6' : '#0B7A55'} name={icon} size={20} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-body-medium text-[16px] text-ink dark:text-ink-dark">{title}</Text>
          {subtitle ? (
            <Text className="font-body text-[14px] leading-5 text-muted dark:text-muted-dark">{subtitle}</Text>
          ) : null}
        </View>
        {trailing}
        {onPress ? <Ionicons color={mutedColor} name="chevron-forward" size={18} /> : null}
      </View>
    </Pressable>
  )
}
