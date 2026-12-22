'use client'

import { useEffect, type RefObject } from 'react'

// A bar pinned to the bottom of the screen publishes its height as a CSS variable on <html>, so the mini player can sit
// above it and pages can leave room below their content (spec 2026-12-20-trinh-phat-nho 5.4). A hidden bar (height 0,
// e.g. md:hidden) publishes nothing.
export function useBottomChrome(ref: RefObject<HTMLElement | null>, name = '--bottom-chrome'): void {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement.style
    const update = () => {
      const h = el.getBoundingClientRect().height
      if (h > 0) root.setProperty(name, `${h}px`); else root.removeProperty(name)
    }
    // Without ResizeObserver (old browsers, jsdom) the height is read once.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    ro?.observe(el)
    update()
    return () => { ro?.disconnect(); root.removeProperty(name) }
  }, [ref, name])
}
