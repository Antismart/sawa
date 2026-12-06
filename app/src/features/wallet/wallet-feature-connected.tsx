import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import { View } from 'react-native'

import { SawaButton } from '@/features/sawa/ui/button'
import { SawaTokenBalances } from '@/features/sawa/ui/token-balances'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  return (
    <View className="gap-6">
      <WalletFeatureAccount account={account} disconnect={wallet.disconnect} />
      <WalletFeatureBalance account={account} />
      <SawaTokenBalances owner={account.address} />
      <SawaButton icon="time-outline" onPress={() => router.push('/wallet/activity')} variant="secondary">
        Activity
      </SawaButton>
    </View>
  )
}
