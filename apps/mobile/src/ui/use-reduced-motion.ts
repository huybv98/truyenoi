import { useScrollToTop } from 'expo-router'
import { useRef, useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'

// One listener for all, since every button asks. Reanimated's own hook says for good what it was when the app started.
let reduced = false
const listeners = new Set<() => void>()
const change = (on: boolean) => { reduced = on; listeners.forEach((listener) => listener()) }
AccessibilityInfo.addEventListener('reduceMotionChanged', change)
void AccessibilityInfo.isReduceMotionEnabled().then(change)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Whether the person wants less motion, also when they say so while the app is open. */
export const useReducedMotion = (): boolean => useSyncExternalStore(subscribe, () => reduced)

/** `go` brings the list of this screen to its top. It is called when the tab that is open is pressed again. */
export const useTopOnTabPress = (go: (animated: boolean) => void): void => useScrollToTop(useRef({ scrollToTop: () => go(!reduced) }))
