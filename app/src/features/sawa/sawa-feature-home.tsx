import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import { ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ClusterUiSelect } from '@/features/cluster/ui/cluster-ui-select'
import { SawaButton } from '@/features/sawa/ui/button'
import { shortAddress } from '@/features/sawa/ui/format'
import { SawaTicket, TicketHalf, TicketRate, TicketSeam } from '@/features/sawa/ui/ticket'

const STEPS = [
  'You choose what to give and what you want. Sawa prices it at the CoinGecko mid rate.',
  'They scan your offer, check the rate on their own phone, and sign.',
  'You scan their code back. Your phone checks it, you sign, and both sides move in one transaction.',
]

export function SawaFeatureHome() {
  const { account, connect } = useMobileWallet()
  const { cluster } = useAppCluster()
  const insets = useSafeAreaInsets()

  return (
    <ScrollView
      className="flex-1 bg-paper dark:bg-paper-dark"
      contentContainerClassName="gap-8 px-5 pb-10"
      contentContainerStyle={{ paddingTop: insets.top + 12 }}
    >
      <View className="flex-row items-center justify-between">
        <View accessibilityLabel="Sawa" className="flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-jade">
            <Text className="font-display text-2xl leading-8 text-white">=</Text>
          </View>
          <Text className="font-display text-[28px] text-ink dark:text-ink-dark">sawa</Text>
        </View>
        <ClusterUiSelect contentWidth={260} triggerClassName="min-w-32 rounded-full px-3 py-2" />
      </View>

      <View className="gap-3">
        <Text className="font-display text-[44px] leading-[48px] text-ink dark:text-ink-dark">
          Swap face to face at the fair price.
        </Text>
        <Text className="font-body text-[17px] leading-6 text-muted dark:text-muted-dark">
          Both phones check CoinGecko&apos;s mid rate on their own. One transaction carries both sides, so either both
          move or neither does.
        </Text>
      </View>

      <SawaTicket>
        <TicketHalf>
          {account ? (
            <View className="gap-1">
              <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Your wallet</Text>
              <Text className="font-display-bold text-2xl text-ink dark:text-ink-dark">
                {shortAddress(account.address)}
              </Text>
              <Text className="font-body text-[15px] text-muted dark:text-muted-dark">on {cluster.label}</Text>
            </View>
          ) : (
            <View className="gap-1">
              <Text className="font-display-bold text-2xl text-ink dark:text-ink-dark">Connect a wallet to start</Text>
              <Text className="font-body text-[15px] leading-5 text-muted dark:text-muted-dark">
                Sawa never holds your tokens. Your wallet signs every swap.
              </Text>
            </View>
          )}
        </TicketHalf>
        <TicketSeam>
          <TicketRate text="the price you both see" />
        </TicketSeam>
        <TicketHalf>
          {account ? (
            <View className="gap-3">
              <SawaButton icon="qr-code-outline" onPress={() => router.push('/offer')}>
                Make an offer
              </SawaButton>
              <SawaButton
                icon="scan-outline"
                onPress={() => router.push({ params: { mode: 'offer' }, pathname: '/scan' })}
                variant="secondary"
              >
                Scan their offer
              </SawaButton>
            </View>
          ) : (
            <SawaButton icon="wallet-outline" onPress={() => void connect().catch(() => undefined)}>
              Connect wallet
            </SawaButton>
          )}
        </TicketHalf>
      </SawaTicket>

      <View className="gap-4">
        <Text className="font-display-bold text-xl text-ink dark:text-ink-dark">How a swap works</Text>
        {STEPS.map((step, i) => (
          <View className="flex-row gap-4" key={step}>
            <View className="h-8 w-8 items-center justify-center rounded-full border-2 border-ink/15 dark:border-ink-dark/20">
              <Text className="font-display-bold text-[15px] text-ink dark:text-ink-dark">{i + 1}</Text>
            </View>
            <Text className="flex-1 font-body text-[16px] leading-6 text-ink dark:text-ink-dark">{step}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  )
}
