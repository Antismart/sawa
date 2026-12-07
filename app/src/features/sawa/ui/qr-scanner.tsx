import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { SawaButton } from '@/features/sawa/ui/button'
import { haptics } from '@/features/sawa/ui/haptics'
import { SawaNote } from '@/features/sawa/ui/note'

const CORNER = 'absolute h-10 w-10 border-white'

/** Full-width QR scanner that reports the first code it reads. */
export function SawaQrScanner({ hint, onScan }: { hint: string; onScan: (data: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  const handled = useRef(false)

  if (!permission) return null
  if (!permission.granted) {
    return (
      <View className="gap-3">
        <SawaNote title="Sawa needs the camera to read their code" tone="plain">
          The camera is only used on this screen, and nothing is recorded.
        </SawaNote>
        <SawaButton icon="camera-outline" onPress={() => void requestPermission()}>
          Allow camera
        </SawaButton>
      </View>
    )
  }

  return (
    <View className="gap-4">
      <View className="aspect-square w-full overflow-hidden rounded-[28px] bg-ink">
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          enableTorch={torch}
          facing="back"
          onBarcodeScanned={({ data }) => {
            if (handled.current) return
            handled.current = true
            haptics.scanned()
            onScan(data)
            setTimeout(() => (handled.current = false), 1500)
          }}
          style={{ flex: 1 }}
        />
        {/* Corner marks show where to aim. */}
        <View className="absolute inset-12" pointerEvents="none">
          <View className={`${CORNER} left-0 top-0 rounded-tl-2xl border-l-4 border-t-4`} />
          <View className={`${CORNER} right-0 top-0 rounded-tr-2xl border-r-4 border-t-4`} />
          <View className={`${CORNER} bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4`} />
          <View className={`${CORNER} bottom-0 right-0 rounded-br-2xl border-b-4 border-r-4`} />
        </View>
        {/* Swaps happen in bars and markets: a dim room shouldn't stop the scan. */}
        <Pressable
          accessibilityLabel={torch ? 'Turn the light off' : 'Turn the light on'}
          accessibilityRole="switch"
          accessibilityState={{ checked: torch }}
          className={`absolute items-center justify-center rounded-full ${torch ? 'bg-marigold' : 'bg-black/45'}`}
          style={{ alignSelf: 'center', bottom: 12, height: 44, width: 44 }}
          hitSlop={8}
          onPress={() => {
            haptics.select()
            setTorch((on) => !on)
          }}
        >
          <Ionicons
            color={torch ? '#10231C' : '#FFFFFF'}
            name={torch ? 'flashlight' : 'flashlight-outline'}
            size={22}
          />
        </Pressable>
      </View>
      <Text className="text-center font-body-medium text-[16px] text-ink dark:text-ink-dark">{hint}</Text>
    </View>
  )
}
