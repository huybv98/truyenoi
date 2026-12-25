import { useCallback, useRef, type MouseEvent } from 'react'
import { DOUBLE_TAP_MS } from '@truyenoi/api/reader'

export const isDoubleTap = (prevTs: number, ts: number): boolean => ts - prevTs < DOUBLE_TAP_MS

// Click-based so touch taps and mouse double clicks (two clicks, then dblclick) share one path.
export function useDoubleTap(onDouble: () => void) {
  const last = useRef(0)
  return useCallback((e: MouseEvent) => {
    if ((e.target as Element).closest('a,button,input')) return
    const now = Date.now()
    if (isDoubleTap(last.current, now)) { last.current = 0; onDouble() } else last.current = now
  }, [onDouble])
}
