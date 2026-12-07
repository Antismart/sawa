import * as Haptics from 'expo-haptics'

// Haptics are a nicety: a phone without a vibration motor (or an emulator) just stays quiet.
const quiet = () => undefined

/** The small set of touches Sawa uses, so every screen feels the same in the hand. */
export const haptics = {
  /** A button press. */
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet),
  /** Picking one option out of several: a chip, a tab, a theme. */
  select: () => void Haptics.selectionAsync().catch(quiet),
  /** A camera read a code. */
  scanned: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(quiet),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet),
  warning: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(quiet),
  error: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(quiet),
}
