import { useQuery } from '@tanstack/react-query'
import type { Address } from '@solana/kit'
import { ActivityIndicator, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fromBaseUnits } from '@/features/sawa/core/amount'
import { resolveAsset } from '@/features/sawa/core/chain'
import { balanceOf } from '@/features/sawa/data-access/preflight'
import { tokensForCluster } from '@/features/sawa/tokens'
import { fmtAmount } from '@/features/sawa/ui/format'
import { useTheme } from '@/features/shell/data-access/use-theme'

/** What this wallet holds of each token Sawa can swap on the current network. */
export function SawaTokenBalances({ owner }: { owner: Address }) {
  const { client, cluster } = useAppCluster()
  const { mutedColor } = useTheme()
  const balances = useQuery({
    queryFn: () =>
      Promise.all(
        tokensForCluster(cluster.id).map(async (t) => {
          try {
            const asset = await resolveAsset(client.rpc, t.mint)
            const amount = await balanceOf(client, owner, asset)
            return { amount: fmtAmount(Number(fromBaseUnits(amount, asset.decimals))), symbol: t.symbol }
          } catch {
            // The token doesn't exist on this network (devnet USDC on a local validator, say).
            return { amount: null, symbol: t.symbol }
          }
        }),
      ),
    queryKey: ['sawa-token-balances', cluster.id, owner],
    refetchInterval: 20_000,
  })

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Balances</Text>
        {/* Pull the screen down to refresh; this only shows that a background update is running. */}
        {balances.isFetching && balances.data ? <ActivityIndicator color={mutedColor} size="small" /> : null}
      </View>
      {balances.data ? (
        balances.data.map((b) => (
          <View className="flex-row items-baseline justify-between gap-4" key={b.symbol}>
            <Text className="font-display-bold text-lg text-ink dark:text-ink-dark">{b.symbol}</Text>
            {b.amount === null ? (
              <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Not on this network</Text>
            ) : (
              <Text
                className="font-display-bold text-2xl text-ink dark:text-ink-dark"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {b.amount}
              </Text>
            )}
          </View>
        ))
      ) : (
        <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
          {balances.isError ? "Couldn't load balances. Pull down to try again." : 'Loading balances…'}
        </Text>
      )}
    </View>
  )
}
