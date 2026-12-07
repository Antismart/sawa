import Ionicons from '@expo/vector-icons/Ionicons'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { Chip } from 'heroui-native/chip'
import { Description } from 'heroui-native/description'
import { Label } from 'heroui-native/label'
import { cn } from 'heroui-native/utils'
import { Pressable, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { haptics } from '@/features/sawa/ui/haptics'

export function AppClusterSwitcher({
  onSelectCluster,
  selectedClusterId,
}: {
  onSelectCluster?: (clusterId: SolanaClusterId) => void
  selectedClusterId?: SolanaClusterId
}) {
  const { cluster: activeCluster, clusters, setCluster } = useAppCluster()
  const selectedId = selectedClusterId ?? activeCluster.id

  return (
    <View className="gap-3">
      {clusters.map((cluster) => {
        const isActive = activeCluster.id === cluster.id
        const isSelected = selectedId === cluster.id

        return (
          <Pressable
            accessibilityRole="button"
            className={cn(
              'w-full flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-3',
              isSelected
                ? 'border-jade bg-jade-soft dark:bg-jade-deep'
                : 'border-ink/15 bg-ticket dark:border-ink-dark/20 dark:bg-ticket-dark',
            )}
            key={cluster.id}
            onPress={() => {
              if (!isSelected) haptics.select()
              onSelectCluster?.(cluster.id)

              if (cluster.isEnabled) {
                setCluster(cluster.id)
              }
            }}
          >
            <View className="flex-1 gap-1">
              <View className="flex-row items-center gap-2">
                <Label
                  className={cn(
                    'text-base font-semibold',
                    isSelected ? 'text-jade-deep dark:text-ink-dark' : 'text-ink dark:text-ink-dark',
                  )}
                >
                  {cluster.label}
                </Label>
                {isActive ? <Ionicons color="#0B7A55" name="checkmark-circle" size={16} /> : null}
              </View>
              <Description>{cluster.url || 'Add an RPC URL to use this network.'}</Description>
            </View>
            <ClusterStatusChip isActive={isActive} isEnabled={cluster.isEnabled} />
          </Pressable>
        )
      })}
    </View>
  )
}

function ClusterStatusChip({ isActive, isEnabled }: { isActive: boolean; isEnabled: boolean }) {
  if (isActive) {
    return (
      <Chip color="success" size="sm" variant="soft">
        Active
      </Chip>
    )
  }

  if (isEnabled) {
    return (
      <Chip color="default" size="sm" variant="soft">
        Ready
      </Chip>
    )
  }

  return (
    <Chip color="warning" size="sm" variant="soft">
      Disabled
    </Chip>
  )
}
