'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

// 3 clamped lines with "… Xem thêm" pinned to the end of the last line; the toggle only exists when the text overflows.
export function ReadMore({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [overflow, setOverflow] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (open || !el) return
    const measure = () => setOverflow(el.scrollHeight > el.clientHeight + 1)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [open, text])

  // Invisible pseudo-element stretches the tap area to >= 44px on touch screens without moving the text.
  // It grows upward only (over the paragraph's own earlier lines), so it never covers content below.
  const hit = "before:absolute before:inset-x-0 before:-top-[18px] before:bottom-0 before:content-[''] md:before:hidden"
  const link = 'font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac'
  return (
    <div className="relative mt-3 leading-[1.65]">
      <p ref={ref} className={cn(!open && 'line-clamp-3')}>
        {text}
        {open && overflow && <> <button type="button" onClick={() => setOpen(false)} className={cn(link, 'relative', hit)}>Thu gọn</button></>}
      </p>
      {!open && overflow && (
        <button type="button" onClick={() => setOpen(true)} className={cn(link, 'absolute right-0 bottom-0 bg-[linear-gradient(90deg,transparent,var(--bg)_40px)] pl-10', hit)}>… Xem thêm</button>
      )}
    </div>
  )
}
