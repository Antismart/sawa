import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { SawaButton } from '@/features/sawa/ui/button'
import { shortAddress } from '@/features/sawa/ui/format'
import { SawaTicket, TicketHalf, TicketSeam, TicketTag } from '@/features/sawa/ui/ticket'
import { SawaTokenBalances } from '@/features/sawa/ui/token-balances'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

/** The Wallet tab: who you are, on which network, and what you hold, on one ticket. */
export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const { cluster } = useAppCluster()
  const { toast } = useToast()
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)
  const [copied, setCopied] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

  async function copyAddress() {
    await Clipboard.setStringAsync(account.address)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function disconnect() {
    setDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await wallet.disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: "Couldn't disconnect the wallet",
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <View className="gap-4">
      <SawaTicket>
        <TicketHalf>
          <View className="flex-row items-center justify-between gap-3">
            <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Your wallet</Text>
            {isSeekerVerified ? (
              <View className="rounded-full bg-jade-soft px-3 py-1 dark:bg-jade-deep">
                <Text className="font-body-medium text-[13px] text-jade-deep dark:text-ink-dark">Seeker verified</Text>
              </View>
            ) : null}
          </View>
          <View className="gap-1">
            <Text
              className="font-display text-[32px] leading-[38px] text-ink dark:text-ink-dark"
              selectable
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {skrDomain ?? shortAddress(account.address)}
            </Text>
            <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
              {skrDomain ? `${shortAddress(account.address)} · ` : ''}
              {account.label ? `Connected with ${account.label}` : 'Connected'}
            </Text>
          </View>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <SawaButton
                icon={copied ? 'checkmark' : 'copy-outline'}
                onPress={() => void copyAddress()}
                variant="secondary"
              >
                {copied ? 'Copied' : 'Copy address'}
              </SawaButton>
            </View>
          </View>
        </TicketHalf>
        <TicketSeam>
          <TicketTag text={`on ${cluster.label}`} />
        </TicketSeam>
        <TicketHalf>
          <SawaTokenBalances owner={account.address} />
        </TicketHalf>
      </SawaTicket>

      <SawaButton icon="time-outline" onPress={() => router.push('/wallet/activity')} variant="secondary">
        Recent activity
      </SawaButton>
      <SawaButton disabled={disconnecting} icon="log-out-outline" onPress={() => void disconnect()} variant="quiet">
        {disconnecting ? 'Disconnecting…' : 'Disconnect wallet'}
      </SawaButton>
    </View>
  )
}
