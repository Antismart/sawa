import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { useTheme } from '@/features/shell/data-access/use-theme'

/** Same size and place as the native splash image, so the hand-over is invisible. */
const SIZE = 112
const u = SIZE / 100
const GAP = 18
const WORD_LINE = 88
const JADE = '#0B7A55'
const MARIGOLD = '#F0B429'

const easeInOut = Easing.bezier(0.65, 0, 0.35, 1)
const easeOut = Easing.bezier(0.22, 1, 0.36, 1)

/**
 * The launch moment. It starts on the frame the native splash shows. The two bars slide into line
 * to make a perfect "=", the moment both people agree, and the ticket gives a small pulse. Then
 * they settle back into the logo as the wordmark arrives, and the whole thing fades into the app.
 * With reduce motion on, it hands straight over to the app.
 */
export function SawaLaunchAnimation({ onDone }: { onDone: () => void }) {
  const { backgroundColor, isDark } = useTheme()
  const reduceMotion = useReducedMotion()
  const [wordWidth, setWordWidth] = useState<number | null>(null)

  const whiteX = useSharedValue(0)
  const goldX = useSharedValue(0)
  const pulse = useSharedValue(1)
  const markX = useSharedValue(0)
  const wordOpacity = useSharedValue(0)
  const wordX = useSharedValue(14)
  const overlay = useSharedValue(1)

  useEffect(() => {
    if (reduceMotion) {
      overlay.value = withTiming(0, { duration: 180 }, (done) => {
        if (done) runOnJS(onDone)()
      })
      return
    }
    if (wordWidth === null) return
    const meet = 7 * u // each bar's distance to the centre line
    whiteX.value = withDelay(
      150,
      withSequence(
        withTiming(meet, { duration: 380, easing: easeInOut }),
        withDelay(220, withTiming(0, { duration: 420, easing: easeOut })),
      ),
    )
    goldX.value = withDelay(
      150,
      withSequence(
        withTiming(-meet, { duration: 380, easing: easeInOut }),
        withDelay(220, withTiming(0, { duration: 420, easing: easeOut })),
      ),
    )
    pulse.value = withDelay(
      500,
      withSequence(
        withTiming(1.06, { duration: 140, easing: easeOut }),
        withTiming(1, { duration: 260, easing: easeInOut }),
      ),
    )
    markX.value = withDelay(1050, withTiming(-(wordWidth + GAP) / 2, { duration: 460, easing: easeOut }))
    wordOpacity.value = withDelay(1150, withTiming(1, { duration: 380, easing: easeOut }))
    wordX.value = withDelay(1150, withTiming(0, { duration: 420, easing: easeOut }))
    overlay.value = withDelay(
      1950,
      withTiming(0, { duration: 320, easing: easeInOut }, (done) => {
        if (done) runOnJS(onDone)()
      }),
    )
  }, [goldX, markX, onDone, overlay, pulse, reduceMotion, whiteX, wordOpacity, wordWidth, wordX])

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.value }))
  const markStyle = useAnimatedStyle(() => ({ transform: [{ translateX: markX.value }, { scale: pulse.value }] }))
  const whiteStyle = useAnimatedStyle(() => ({ transform: [{ translateX: whiteX.value }] }))
  const goldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: goldX.value }] }))
  const wordStyle = useAnimatedStyle(() => ({
    opacity: wordOpacity.value,
    transform: [{ translateX: markX.value + wordX.value }],
  }))

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={() => void SplashScreen.hideAsync().catch(() => undefined)}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.center, { backgroundColor }, overlayStyle]}
    >
      <Animated.View style={[styles.mark, markStyle]}>
        <View style={styles.tile} />
        {/* Notches, cut in the page colour, level with the seam between the bars */}
        <View style={[styles.notch, { backgroundColor, left: -4 * u }]} />
        <View style={[styles.notch, { backgroundColor, right: -4 * u }]} />
        <Animated.View style={[styles.bar, { backgroundColor: '#FFFFFF', left: 18 * u, top: 29.5 * u }, whiteStyle]} />
        <Animated.View style={[styles.bar, { backgroundColor: MARIGOLD, left: 32 * u, top: 55.5 * u }, goldStyle]} />
      </Animated.View>
      <Animated.View style={[styles.word, wordStyle]}>
        <Text
          onLayout={(e) => setWordWidth((w) => w ?? e.nativeEvent.layout.width)}
          style={[styles.wordText, { color: isDark ? '#E6EFEA' : '#10231C' }]}
        >
          sawa
        </Text>
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  bar: { borderRadius: 7.5 * u, height: 15 * u, position: 'absolute', width: 50 * u },
  center: { alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  mark: { height: SIZE, width: SIZE },
  notch: { borderRadius: 8 * u, height: 16 * u, position: 'absolute', top: 42 * u, width: 16 * u },
  tile: {
    backgroundColor: JADE,
    borderRadius: 28 * u,
    height: 92 * u,
    left: 4 * u,
    position: 'absolute',
    top: 4 * u,
    width: 92 * u,
  },
  // Starts just right of the centred mark; slides with it as the mark moves left.
  word: { left: '50%', marginLeft: SIZE / 2 + GAP, marginTop: -WORD_LINE / 2 - 6, position: 'absolute', top: '50%' },
  wordText: {
    fontFamily: 'BricolageGrotesque_800ExtraBold',
    fontSize: 80,
    includeFontPadding: false,
    lineHeight: WORD_LINE,
  },
})
