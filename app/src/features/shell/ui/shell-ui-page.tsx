import { Keyboard, KeyboardAvoidingView, RefreshControl, ScrollView, View } from 'react-native'
import type { PropsWithChildren, ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { cn } from 'heroui-native/utils'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '@/features/shell/data-access/use-theme'

type ShellUiPageProps = PropsWithChildren<{
  centered?: boolean
  contentClassName?: string
  contentContainerClassName?: string
  /** The screen's main actions, pinned to the bottom edge and lifted above the keyboard. */
  footer?: ReactNode
  /** Turns on pull to refresh. */
  onRefresh?: () => Promise<unknown>
}>

export function ShellUiPage({
  centered,
  contentClassName,
  contentContainerClassName,
  children,
  footer,
  onRefresh,
}: ShellUiPageProps) {
  const { backgroundColor, isDark } = useTheme()
  const insets = useSafeAreaInsets()
  const [refreshing, setRefreshing] = useState(false)
  const keyboardUp = useKeyboardUp(!!footer)

  const scroller = (
    <ScrollView
      className="flex-1 bg-paper dark:bg-paper-dark"
      contentContainerStyle={{ flexGrow: 1 }}
      contentContainerClassName={cn(
        'gap-6 px-4 py-2',
        {
          'flex-grow justify-center ': centered,
          'pb-6': !!footer,
        },
        contentContainerClassName,
      )}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            colors={['#0B7A55']}
            onRefresh={() => {
              setRefreshing(true)
              void onRefresh().finally(() => setRefreshing(false))
            }}
            progressBackgroundColor={isDark ? '#15221D' : '#FFFFFF'}
            refreshing={refreshing}
            tintColor="#0B7A55"
          />
        ) : undefined
      }
    >
      <View className={cn('gap-6', contentClassName)}>{children}</View>
    </ScrollView>
  )

  if (!footer) return scroller

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1" style={{ backgroundColor }}>
      {scroller}
      <View
        className="gap-2 border-t border-ink/10 bg-paper px-4 pt-3 dark:border-ink-dark/10 dark:bg-paper-dark"
        style={{ paddingBottom: keyboardUp ? 12 : Math.max(insets.bottom, 12) }}
      >
        {footer}
      </View>
    </KeyboardAvoidingView>
  )
}

/** Whether the keyboard is open, so a pinned footer can drop the gesture-bar gap and sit right on it. */
function useKeyboardUp(enabled: boolean) {
  const [up, setUp] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const show = Keyboard.addListener('keyboardDidShow', () => setUp(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setUp(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [enabled])
  return up
}
