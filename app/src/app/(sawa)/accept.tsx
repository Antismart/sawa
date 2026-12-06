import { useLocalSearchParams } from 'expo-router'

import { SawaFeatureAccept } from '@/features/sawa/sawa-feature-accept'

export default function SawaAccept() {
  const { payload } = useLocalSearchParams<{ payload: string }>()
  // Keyed so a new offer starts fresh instead of keeping the last one's signed state.
  return <SawaFeatureAccept key={payload} payload={payload ?? ''} />
}
