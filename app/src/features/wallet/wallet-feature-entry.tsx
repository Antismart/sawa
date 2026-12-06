import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { SawaNote } from '@/features/sawa/ui/note'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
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
