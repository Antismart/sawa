import { useLocalSearchParams } from 'expo-router'

import { SawaFeatureScan } from '@/features/sawa/sawa-feature-scan'

export default function SawaScan() {
  const { mode } = useLocalSearchParams<{ mode: 'offer' | 'tx' }>()
  return <SawaFeatureScan mode={mode === 'tx' ? 'tx' : 'offer'} />
}
