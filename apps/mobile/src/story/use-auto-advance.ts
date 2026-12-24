import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, AppState } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

/**
 * Which of `count` places a list that moves by itself stands at: the next one every `everyMs`, the first after the last.
 * It stands still while nobody can see it, when the phone asks for less motion, and with a screen reader on, which would
 * lose its place. Call `onTouch` when the person touches the list, with the place they moved it to: it then waits `pauseMs`.
 */
export function useAutoAdvance({ count, everyMs, pauseMs, visible = true }: { count: number; everyMs: number; pauseMs: number; visible?: boolean }): { index: number; onTouch(index?: number): void } {
  const [turn, setTurn] = useState({ index: 0, wait: everyMs })
  const reduced = useReducedMotion()
  const focused = useIsFocused()
  const inUse = useInUse()
  const moving = count > 1 && visible && focused && inUse && !reduced

  // Every touch makes a new `turn`, which starts the wait again.
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setTurn({ index: (turn.index + 1) % count, wait: everyMs }), turn.wait)
    return () => clearTimeout(timer)
  }, [moving, turn, count, everyMs])

  return {
    // A refresh can leave fewer places than before.
    index: Math.min(turn.index, Math.max(count - 1, 0)),
    onTouch: (index) => setTurn((t) => ({ index: index ?? t.index, wait: pauseMs })),
  }
}

/** The app is in front and no screen reader is on. */
function useInUse(): boolean {
  const [front, setFront] = useState(AppState.currentState !== 'background')
  const [reader, setReader] = useState(false)
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => setFront(state === 'active'))
    const spoken = AccessibilityInfo.addEventListener('screenReaderChanged', setReader)
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader)
    return () => { app.remove(); spoken.remove() }
  }, [])
  return front && !reader
}
