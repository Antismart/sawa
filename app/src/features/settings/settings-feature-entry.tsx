import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Linking, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { replayOnboarding } from '@/features/sawa/data-access/onboarding-store'
import { SawaList, SawaListRow } from '@/features/sawa/ui/list'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

const COINGECKO_URL = 'https://www.coingecko.com/en/api'

export function SettingsFeatureEntry() {
  const { cluster } = useAppCluster()
  const appName = Constants.expoConfig?.name ?? 'App'

  return (
    <ShellUiPage>
      <SawaList title="Connection">
        <SawaListRow
          icon="server-outline"
          onPress={() => router.push('/settings/cluster')}
          subtitle={`Using ${cluster.label}`}
          title="Network"
        />
      </SawaList>

      <View className="gap-2">
        <Text className="px-1 font-body-medium text-[13px] uppercase tracking-wider text-muted dark:text-muted-dark">
          Appearance
        </Text>
        <ShellUiThemeSwitcher />
      </View>

      <SawaList title="About">
        <SawaListRow
          icon="sparkles-outline"
          onPress={replayOnboarding}
          subtitle="Replay the three-step intro"
          title="How Sawa works"
        />
        <SawaListRow
          accessibilityHint="Opens the CoinGecko website."
          icon="stats-chart-outline"
          onPress={() => void Linking.openURL(COINGECKO_URL)}
          subtitle="Every rate is CoinGecko's mid price"
          title="Prices by CoinGecko"
        />
      </SawaList>

      <Text className="pb-4 text-center font-body text-[14px] text-muted dark:text-muted-dark">{`${appName} ${packageJson.version}`}</Text>
    </ShellUiPage>
  )
}
