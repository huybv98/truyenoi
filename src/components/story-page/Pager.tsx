'use client'

import { CaretLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { cn } from '@/lib/utils'

// 1, the neighbours of the current page, and the last page; 'gap' marks skipped numbers.
export function pageList(current: number, total: number): (number | 'gap')[] {
  const nums = [...new Set([1, current - 1, current, current + 1, total])].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  nums.forEach((x, i) => {
    if (i > 0 && x - nums[i - 1] > 1) out.push('gap')
    out.push(x)
  })
  return out
}

const pg = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-bd px-2 text-[13px] tabular-nums focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40 md:min-h-9 md:pointer-coarse:min-h-11 md:min-w-9 md:pointer-coarse:min-w-11'

export function Pager({ page, pages, onGo }: { page: number; pages: number; onGo: (p: number) => void }) {
  const [text, setText] = useState('')
  const jump = () => {
    const n = Number(text)
    if (Number.isInteger(n) && n >= 1) onGo(Math.min(n, pages))
    setText('')
  }
  return (
    <nav aria-label="Phân trang chương" className="flex flex-wrap items-center justify-center gap-1.5 py-4">
      <button type="button" className={pg} aria-label="Trang trước" disabled={page <= 1} onClick={() => onGo(page - 1)}><CaretLeft size={14} aria-hidden /></button>
      {pageList(page, pages).map((x, i) =>
        x === 'gap' ? <span key={`g${i}`} aria-hidden className="px-1 text-mu">…</span> : (
          <button key={x} type="button" aria-current={x === page ? 'page' : undefined} onClick={() => onGo(x)} className={cn(pg, x === page && 'border-acb bg-acb font-semibold text-white')}>{x}</button>
        ))}
      <button type="button" className={pg} aria-label="Trang sau" disabled={page >= pages} onClick={() => onGo(page + 1)}><CaretRight size={14} aria-hidden /></button>
      <span className="ml-2 inline-flex items-center gap-1.5 text-[13px] text-mu">
        <label htmlFor="pager-jump">Đến trang</label>
        <input
          id="pager-jump" inputMode="numeric" value={text} placeholder={String(page)}
          onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => { if (e.key === 'Enter') jump() }}
          className="h-11 w-14 rounded-lg border border-bd bg-transparent px-2 text-center text-fg focus-visible:outline-2 focus-visible:outline-ac md:h-9 md:pointer-coarse:h-11"
        />
        / {pages}
        <button type="button" onClick={jump} className={cn(pg, 'text-fg')}>Đi</button>
      </span>
    </nav>
  )
}
