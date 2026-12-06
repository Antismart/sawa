import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

/** Bump to show the intro again to everyone after it changes meaningfully. */
const ONBOARDING_VERSION = 1
const KEY = 'sawa:onboarding-seen'
const storage = createMMKV({ id: 'sawa' })

/** Whether this device has finished (or skipped) the intro. */
export const $onboardingSeen = atom<boolean>(storage.getNumber(KEY) === ONBOARDING_VERSION)

export function finishOnboarding() {
  storage.set(KEY, ONBOARDING_VERSION)
  $onboardingSeen.set(true)
}

export function replayOnboarding() {
  storage.remove(KEY)
  $onboardingSeen.set(false)
}
