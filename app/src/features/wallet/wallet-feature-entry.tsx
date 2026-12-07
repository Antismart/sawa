import { useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { SawaNote } from '@/features/sawa/ui/note'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const queryClient = useQueryClient()
  const refresh = () =>
    Promise.all(
      ['sawa-token-balances', 'get-primary-skr-domain', 'has-seeker-genesis-token'].map((key) =>
        queryClient.refetchQueries({ queryKey: [key], type: 'active' }),
      ),
    )

  return (
    <ShellUiPage onRefresh={account ? refresh : undefined}>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <>
          <SawaNote title="No wallet connected" tone="plain">
            Connect a wallet to see your balance, the tokens you can swap and your recent activity.
          </SawaNote>
          <WalletUiConnectButton connect={connect} />
        </>
      )}
    </ShellUiPage>
  )
}
