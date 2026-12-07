import { router } from 'expo-router'
import { Text } from 'react-native'

import { SawaList, SawaListRow } from '@/features/sawa/ui/list'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function ToolsFeatureEntry() {
  return (
    <ShellUiPage>
      <Text className="px-1 font-body text-[15px] leading-5 text-muted dark:text-muted-dark">
        Check that your wallet works with Sawa before you meet someone to swap.
      </Text>
      <SawaList title="Wallet">
        <SawaListRow
          icon="wallet-outline"
          onPress={() => router.push('/tools/wallet-actions')}
          subtitle="Sign in, sign a message, sign and send a transaction"
          title="Wallet actions"
        />
      </SawaList>
    </ShellUiPage>
  )
}
