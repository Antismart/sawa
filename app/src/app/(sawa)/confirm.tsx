import { useLocalSearchParams } from 'expo-router'

import { SawaFeatureConfirm } from '@/features/sawa/sawa-feature-confirm'

export default function SawaConfirm() {
  const { payload } = useLocalSearchParams<{ payload: string }>()
  // Keyed so a new code starts fresh instead of keeping the last one's state.
  return <SawaFeatureConfirm key={payload} payload={payload ?? ''} />
}
