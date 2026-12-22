'use client'

import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAutoplay } from '@/lib/use-autoplay'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'

// App: horizontal strip showing ~2.3 cards (comments: ~1.15) that auto-advances one card.
// Web: plain grid, 6 columns (comments: 5).
export function Rail({ children, variant = 'default' }: { children: ReactNode; variant?: 'default' | 'comments' }) {
  const ref = useRef<HTMLDivElement>(null)
  const isWeb = useMediaQuery('(min-width: 768px)')
  const comments = variant === 'comments'
  // Off-screen rails must not scroll themselves; without IntersectionObserver assume visible.
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const { pause } = useAutoplay(() => {
    const el = ref.current
    const [a, b] = [el?.children[0], el?.children[1]] as (HTMLElement | undefined)[]
    if (!el || !a) return
    const step = b ? b.offsetLeft - a.offsetLeft : a.offsetWidth
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
    el.scrollTo({ left: atEnd ? 0 : (Math.round(el.scrollLeft / step) + 1) * step, behavior: 'smooth' })
  }, { intervalMs: 6000, pauseMs: 8000, enabled: !isWeb && visible })

  return (
    <div
      ref={ref}
      onPointerDown={() => pause()}
      onWheel={() => pause()}
      onFocus={() => pause()}
      // scroll-padding = page margin: without it snapping pulls cards flush to the screen edge.
      className={cn(
        // App: bleed to the screen edge so cards scroll off it; the first card stays on the gutter line, and the gap must be at least the gutter so a passed card leaves no sliver.
        'bleed flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1 [scroll-padding-inline:var(--gutter)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        'md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0',
        comments ? 'md:grid-cols-5' : 'md:grid-cols-6',
      )}
    >
      {Children.map(children, (child) => (
        // min-w-0: otherwise a flex item grows to its longest unbreakable line (the truncated meta) and cards differ in width.
        <div className={cn('min-w-0 flex-none snap-start md:w-auto', comments ? 'basis-[calc((100%-16px)/1.15)]' : 'basis-[calc((100%-32px)/2.3)]')}>
          {child}
        </div>
      ))}
    </div>
  )
}
