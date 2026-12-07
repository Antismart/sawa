import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import { getExplorerUrl, useMobileWallet } from '@wallet-ui/react-native-kit'
import type { Account } from '@wallet-ui/react-native-kit'
import * as Linking from 'expo-linking'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { decodeQuoteMemo } from '@/features/sawa/core/swap-transaction'
import { fmtFiat } from '@/features/sawa/ui/format'
import { SawaNote } from '@/features/sawa/ui/note'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useGetTransactionSignatures } from '@/features/wallet/data-access/use-get-transaction-signatures'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

type WalletActivityGroup = {
  dateKey: string
  title: string
  transactions: WalletActivityTransaction[]
}

type WalletActivityTransaction = NonNullable<ReturnType<typeof useGetTransactionSignatures>['data']>[number]

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function formatDate(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'Unknown date'
  }

  return dateFormatter.format(new Date(Number(blockTime) * 1000))
}

function formatTime(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'Time unavailable'
  }

  return timeFormatter.format(new Date(Number(blockTime) * 1000))
}

function getDateKey(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'unknown'
  }

  return new Date(Number(blockTime) * 1000).toISOString().slice(0, 10)
}

function groupTransactionsByDate(transactions: readonly WalletActivityTransaction[]) {
  return transactions.reduce<WalletActivityGroup[]>((groups, transaction) => {
    const dateKey = getDateKey(transaction.blockTime)
    const lastGroup = groups[groups.length - 1]

    if (lastGroup?.dateKey === dateKey) {
      lastGroup.transactions.push(transaction)
      return groups
    }

    groups.push({
      dateKey,
      title: formatDate(transaction.blockTime),
      transactions: [transaction],
    })
    return groups
  }, [])
}

function getTransactionStatus(transaction: WalletActivityTransaction): {
  color: 'danger' | 'default' | 'success'
  label: string
} {
  if (transaction.err) {
    return { color: 'danger', label: 'Failed' }
  }

  if (transaction.confirmationStatus === 'finalized') {
    return { color: 'success', label: 'Settled' }
  }

  return { color: 'default', label: transaction.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Pending' }
}

export function WalletFeatureActivity() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  const queryClient = useQueryClient()

  return (
    <ShellUiPage
      onRefresh={
        account
          ? () => queryClient.refetchQueries({ queryKey: ['get-transaction-signatures'], type: 'active' })
          : undefined
      }
    >
      {account ? <WalletFeatureActivityList account={account} /> : <WalletUiConnectButton connect={connect} />}
    </ShellUiPage>
  )
}

/** A Sawa swap writes its agreed rate into the memo; the RPC returns it as "[length] text". */
function swapStampOf(memo: string | null | undefined) {
  const text = memo?.slice(memo.indexOf('sawa:'))
  return text && text.startsWith('sawa:') ? decodeQuoteMemo(text) : null
}

function WalletFeatureActivityList({ account }: { account: Account }) {
  const { cluster } = useAppCluster()
  const { isDark, mutedColor } = useTheme()
  const activity = useGetTransactionSignatures(account.address)
  const transactions = activity.data
  const groups = groupTransactionsByDate(transactions ?? [])
  // A failed refetch keeps the last list, so say so rather than passing it off as current.
  const isStale = transactions !== undefined && activity.isError

  return (
    <View className="gap-5">
      <View className="flex-row items-center justify-between">
        <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
          Latest transactions on {cluster.label}
        </Text>
        {activity.isFetching && transactions ? <ActivityIndicator color={mutedColor} size="small" /> : null}
      </View>

      {activity.isError ? (
        <SawaNote title={isStale ? 'Showing the last activity we could load' : "Couldn't load activity"} tone="warn">
          {formatError(activity.error)}
        </SawaNote>
      ) : null}

      {activity.isLoading ? (
        <SawaNote title="Loading activity…" tone="plain" />
      ) : transactions === undefined ? null : groups.length ? (
        groups.map((group) => (
          <View className="gap-2" key={group.dateKey}>
            <Text className="font-body-medium text-[15px] text-muted dark:text-muted-dark">{group.title}</Text>
            <View className="overflow-hidden rounded-[28px] bg-ticket dark:bg-ticket-dark">
              {group.transactions.map((transaction, i) => {
                const explorerUrl = getExplorerUrl({
                  network: { id: cluster.id, url: cluster.url },
                  path: `/tx/${transaction.signature}`,
                  provider: 'solana',
                })
                const status = getTransactionStatus(transaction)
                const stamp = swapStampOf(transaction.memo)
                return (
                  <Pressable
                    accessibilityHint="Opens this transaction in Solana Explorer."
                    accessibilityRole="link"
                    android_ripple={{ color: isDark ? '#ffffff14' : '#10231C14' }}
                    className={`flex-row items-center gap-4 px-5 py-4 ${i > 0 ? 'border-t border-ink/10 dark:border-ink-dark/10' : ''}`}
                    key={transaction.signature}
                    onPress={() => void Linking.openURL(explorerUrl)}
                  >
                    <View
                      className={`h-10 w-10 items-center justify-center rounded-full ${stamp ? 'bg-jade' : 'bg-paper dark:bg-paper-dark'}`}
                    >
                      {stamp ? (
                        <Text className="font-display text-xl leading-7 text-white">=</Text>
                      ) : (
                        <Ionicons color={mutedColor} name="swap-vertical" size={18} />
                      )}
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="font-body-medium text-[16px] text-ink dark:text-ink-dark">
                        {stamp ? 'Sawa swap' : 'Transaction'}
                      </Text>
                      <Text className="font-body text-[14px] text-muted dark:text-muted-dark">
                        {formatTime(transaction.blockTime)} · {ellipsify(transaction.signature)}
                      </Text>
                    </View>
                    <View className="items-end gap-0.5">
                      {stamp ? (
                        <Text
                          className="font-display-bold text-[16px] text-ink dark:text-ink-dark"
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          {fmtFiat(stamp.fiatValue, stamp.fiat)}
                        </Text>
                      ) : null}
                      <Text
                        className={`font-body-medium text-[13px] ${status.color === 'danger' ? 'text-alarm' : status.color === 'success' ? 'text-jade dark:text-[#5FD3A6]' : 'text-muted dark:text-muted-dark'}`}
                      >
                        {status.label}
                      </Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          </View>
        ))
      ) : (
        <SawaNote title="No activity yet" tone="plain">
          Your swaps and other transactions on {cluster.label} will show up here.
        </SawaNote>
      )}
    </View>
  )
}
