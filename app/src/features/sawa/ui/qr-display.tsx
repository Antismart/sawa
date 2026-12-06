import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { SawaButton } from '@/features/sawa/ui/button'

/**
 * The code on the ticket's top half. Black on white whatever the theme: scanners need the contrast.
 * The copy button lets the handoff work between two emulators, which can't scan each other.
 */
export function SawaQrDisplay({ caption, value }: { caption: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <View className="items-center gap-4">
      <View className="rounded-3xl bg-white p-4">
        <QRCode backgroundColor="#FFFFFF" color="#10231C" ecl="L" size={260} value={value} />
      </View>
      <Text className="text-center font-body text-[15px] leading-5 text-muted dark:text-muted-dark">{caption}</Text>
      <SawaButton
        icon={copied ? 'checkmark' : 'copy-outline'}
        onPress={() => void Clipboard.setStringAsync(value).then(() => setCopied(true))}
        variant="quiet"
      >
        {copied ? 'Copied' : 'Copy code instead'}
      </SawaButton>
    </View>
  )
}
