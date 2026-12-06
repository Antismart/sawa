import type { SignInPayload } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

export function WalletUiSignInPayload({ data, label }: { data: SignInPayload; label: string }) {
  return (
    <View className="gap-2 rounded-md border border-ink/15 bg-paper p-3 dark:border-ink-dark/20 dark:bg-paper-dark">
      <Text className="text-sm font-semibold text-ink dark:text-ink-dark">{label}</Text>
      <Text className="font-mono text-xs leading-5 text-muted dark:text-muted-dark" selectable>
        {JSON.stringify(data, null, 2)}
      </Text>
    </View>
  )
}
