import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRef } from 'react'
import { Text, View } from 'react-native'

import { SawaButton } from '@/features/sawa/ui/button'
import { SawaNote } from '@/features/sawa/ui/note'

const CORNER = 'absolute h-10 w-10 border-white'

/** Full-width QR scanner that reports the first code it reads. */
export function SawaQrScanner({ hint, onScan }: { hint: string; onScan: (data: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()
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
          facing="back"
          onBarcodeScanned={({ data }) => {
            if (handled.current) return
            handled.current = true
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
      </View>
      <Text className="text-center font-body-medium text-[16px] text-ink dark:text-ink-dark">{hint}</Text>
    </View>
  )
}
