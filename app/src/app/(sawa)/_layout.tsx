import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'

export default function SawaLayout() {
  const { backgroundColor, navigationHeaderOptions } = useTheme()

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor },
        gestureEnabled: true,
        ...navigationHeaderOptions,
        headerTitleStyle: { ...navigationHeaderOptions.headerTitleStyle, fontFamily: 'BricolageGrotesque_700Bold' },
      }}
    >
      {/* Home draws its own wordmark and network switch. */}
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Sawa' }} />
      <Stack.Screen name="offer" options={{ title: 'Your offer' }} />
      <Stack.Screen name="scan" options={{ title: 'Scan a code' }} />
      <Stack.Screen name="accept" options={{ title: 'Their offer' }} />
      <Stack.Screen name="confirm" options={{ title: 'Check and send' }} />
      <Stack.Screen name="receipt" options={{ gestureEnabled: false, headerBackVisible: false, title: 'Receipt' }} />
    </Stack>
  )
}
