import { DOUBLE_TAP_MS } from '@truyenoi/api/reader'
import { useRef } from 'react'

/** For the `onPress` of what lies around the page: buttons in it take their own taps. */
export function useDoubleTap(onDouble: () => void): () => void {
  const last = useRef(0)
  return () => {
    const now = Date.now()
    const double = now - last.current < DOUBLE_TAP_MS
    // A third tap begins anew.
    last.current = double ? 0 : now
    if (double) onDouble()
  }
}
