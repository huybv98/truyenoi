'use client'

import { Gear, X } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import type { ToolItem } from './ReaderShell'

// Web only: one round button on the right edge, vertically centred; opening shows the tool buttons plus "Đóng".
export function ToolRail({ tools, bg, fg }: { tools: ToolItem[]; bg: string; fg: string }) {
  const [open, setOpen] = useState(false)
  const btn = 'flex size-10 pointer-coarse:size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac'
  return (
    <nav
      aria-label="Công cụ đọc"
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
      style={{ background: bg, color: fg }}
      className="fixed top-1/2 right-4 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-current/20 p-1 shadow-3"
    >
      {open ? (
        <>
          {tools.map((t) => (
            <button key={t.key} type="button" aria-label={t.label} title={t.label} onClick={t.onSelect} className={btn}>{t.icon}</button>
          ))}
          <button type="button" aria-label="Đóng" title="Đóng" aria-expanded onClick={() => setOpen(false)} className={btn}><X size={20} aria-hidden /></button>
        </>
      ) : (
        <button type="button" aria-label="Mở công cụ đọc" title="Công cụ đọc" aria-expanded={false} onClick={() => setOpen(true)} className={btn}><Gear size={20} aria-hidden /></button>
      )}
    </nav>
  )
}
