import '../global.css'

import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque'
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Tabs } from 'expo-router/js-tabs'
import { useStore } from '@nanostores/react'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { $onboardingSeen } from '@/features/sawa/data-access/onboarding-store'
import { SawaFeatureOnboarding } from '@/features/sawa/sawa-feature-onboarding'
import { SawaLaunchAnimation } from '@/features/sawa/sawa-launch-animation'
import { useTheme } from '@/features/shell/data-access/use-theme'

// Keep the native splash up until the launch animation has drawn its first frame over it.
void SplashScreen.preventAutoHideAsync().catch(() => undefined)

export default function Layout() {
  const [launching, setLaunching] = useState(true)
  const endLaunch = useCallback(() => setLaunching(false), [])
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
  })
  if (!fontsLoaded) return null

  return (
    <View style={{ flex: 1 }}>
      <AppProviders>
        <FirstLaunchGate />
      </AppProviders>
      {launching ? <SawaLaunchAnimation onDone={endLaunch} /> : null}
    </View>
  )
}

/** The intro on first launch (or after Replay in Settings), then the app. */
function FirstLaunchGate() {
  const seen = useStore($onboardingSeen)
  return seen ? <AppTabs /> : <SawaFeatureOnboarding />
}

function AppTabs() {
  const { backgroundColor, isDark, mutedColor, tintColor } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarLabelStyle: { fontFamily: 'Figtree_600SemiBold' },
        tabBarStyle: {
          backgroundColor,
          borderTopColor: isDark ? '#1E2E28' : '#D5DDD8',
        },
      }}
    >
      <Tabs.Screen
        name="(sawa)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'swap-horizontal' : 'swap-horizontal-outline'}
              size={size}
            />
          ),
          title: 'Swap',
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'construct' : 'construct-outline'} size={size} />
          ),
          title: 'Tools',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
