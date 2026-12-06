import { useQuery } from '@tanstack/react-query'
import type { Address } from '@solana/kit'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fromBaseUnits } from '@/features/sawa/core/amount'
import { resolveAsset } from '@/features/sawa/core/chain'
import { balanceOf } from '@/features/sawa/data-access/preflight'
import { tokensForCluster } from '@/features/sawa/tokens'
import { fmtAmount } from '@/features/sawa/ui/format'

/** What this wallet holds of each token Sawa can swap on the current network. */
export function SawaTokenBalances({ owner }: { owner: Address }) {
  const { client, cluster } = useAppCluster()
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
    <View className="gap-3 rounded-[28px] bg-ticket px-6 py-5 dark:bg-ticket-dark">
      <Text className="font-display-bold text-xl text-ink dark:text-ink-dark">Tokens you can swap</Text>
      {balances.data ? (
        balances.data.map((b) => (
          <View className="flex-row items-baseline justify-between" key={b.symbol}>
            <Text className="font-body-medium text-[16px] text-ink dark:text-ink-dark">{b.symbol}</Text>
            {b.amount === null ? (
              <Text className="font-body text-[15px] text-muted dark:text-muted-dark">Not on this network</Text>
            ) : (
              <Text
                className="font-display-bold text-lg text-ink dark:text-ink-dark"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {b.amount}
              </Text>
            )}
          </View>
        ))
      ) : (
        <Text className="font-body text-[15px] text-muted dark:text-muted-dark">
          {balances.isError ? "Couldn't load balances." : 'Loading balances…'}
        </Text>
      )}
    </View>
  )
}
