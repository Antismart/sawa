import * as Brightness from 'expo-brightness'
import * as Clipboard from 'expo-clipboard'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Platform, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { SawaButton } from '@/features/sawa/ui/button'
import { haptics } from '@/features/sawa/ui/haptics'

const KEEP_AWAKE_TAG = 'sawa-qr'

/**
 * While a code is on screen, the other phone has to read it: keep the screen on and bright, the way
 * boarding passes do, and hand both back when the screen goes away.
 */
function useScannableScreen() {
  useFocusEffect(
    useCallback(() => {
      let previous: number | null = null
      let left = false
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined)
      void Brightness.getBrightnessAsync()
        .then((level) => {
          if (left) return
          previous = level
          return Brightness.setBrightnessAsync(Math.max(level, 0.9))
        })
        .catch(() => undefined)
      return () => {
        left = true
        deactivateKeepAwake(KEEP_AWAKE_TAG)
        // Android: hand the window back to the system level (and auto-brightness). iOS: put it back.
        const restore =
          Platform.OS === 'android'
            ? Brightness.restoreSystemBrightnessAsync()
            : previous === null
              ? Promise.resolve()
              : Brightness.setBrightnessAsync(previous)
        void restore.catch(() => undefined)
      }
    }, []),
  )
}

/**
 * The code on the ticket's top half. Black on white whatever the theme: scanners need the contrast.
 * The copy button lets the handoff work between two emulators, which can't scan each other.
 */
export function SawaQrDisplay({ caption, value }: { caption: string; value: string }) {
  const [copied, setCopied] = useState(false)
  useScannableScreen()
  return (
    <View className="items-center gap-4">
      <View className="rounded-3xl bg-white p-4">
        <QRCode backgroundColor="#FFFFFF" color="#10231C" ecl="L" size={260} value={value} />
      </View>
      <Text className="text-center font-body text-[15px] leading-5 text-muted dark:text-muted-dark">{caption}</Text>
      <SawaButton
        icon={copied ? 'checkmark' : 'copy-outline'}
        onPress={() =>
          void Clipboard.setStringAsync(value).then(() => {
            haptics.success()
            setCopied(true)
          })
        }
        variant="quiet"
      >
        {copied ? 'Copied' : 'Copy code instead'}
      </SawaButton>
    </View>
  )
}
