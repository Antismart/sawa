import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useState } from 'react'

import { SAWA_OFFER_PREFIX } from '@/features/sawa/core/chain'
import { SAWA_TX_PREFIX } from '@/features/sawa/core/swap-transaction'
import { SawaButton } from '@/features/sawa/ui/button'
import { haptics } from '@/features/sawa/ui/haptics'
import { SawaNote } from '@/features/sawa/ui/note'
import { SawaQrScanner } from '@/features/sawa/ui/qr-scanner'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

/** mode "offer": the taker scans the maker's offer. mode "tx": the maker scans the taker's signed swap. */
export function SawaFeatureScan({ mode }: { mode: 'offer' | 'tx' }) {
  const [error, setError] = useState<string | null>(null)
  const prefix = mode === 'offer' ? SAWA_OFFER_PREFIX : SAWA_TX_PREFIX

  function handle(data: string) {
    if (!data.startsWith(prefix)) {
      haptics.warning()
      setError(
        mode === 'offer'
          ? "That code isn't a Sawa offer. Ask them to open Make an offer."
          : "That code isn't a signed Sawa swap. Ask them to sign your offer first.",
      )
      return
    }
    router.replace({ params: { payload: data }, pathname: mode === 'offer' ? '/accept' : '/confirm' })
  }

  return (
    <ShellUiPage
      footer={
        <SawaButton
          icon="clipboard-outline"
          onPress={async () => handle((await Clipboard.getStringAsync()).trim())}
          variant="quiet"
        >
          Paste a copied code
        </SawaButton>
      }
    >
      <SawaQrScanner
        hint={mode === 'offer' ? 'Point at the offer code on their phone' : 'Point at the signed code on their phone'}
        onScan={handle}
      />
      {error ? <SawaNote title={error} tone="bad" /> : null}
    </ShellUiPage>
  )
}
