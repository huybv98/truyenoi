'use client'

import { BookOpen, MagnifyingGlass } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useState } from 'react'
import { Chip } from '@/components/common/Chip'
import { EmptyState } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'
import type { LibraryItem, StoryType } from '@truyenoi/api/types'
import { norm } from '@truyenoi/api/text'
import { LibraryRow, type Shelf } from './LibraryList'

type View = 'all' | Shelf
const TYPES: [StoryType | 'all', string][] = [['all', 'Mọi loại'], ['text', 'Tiểu thuyết'], ['comic', 'Truyện tranh']]
const EMPTY: Record<View, string> = { all: 'Tủ truyện còn trống.', reading: 'Chưa đọc truyện nào.', following: 'Chưa theo dõi truyện nào.' }

// Web library (spec 6.10, changed 2026-12-13): filters on top, one list below, like Explore. The app keeps the two tabs.
// The whole library is already on the page, so filtering is local and instant.
export function LibraryBrowser({ reading, following }: { reading: LibraryItem[]; following: LibraryItem[] }) {
  const [view, setView] = useState<View>('all')
  const [type, setType] = useState<StoryType | 'all'>('all')
  const [q, setQ] = useState('')

  const readingIds = new Set(reading.map((i) => i.story.id))
  // "Tất cả": what you are reading first (most recent read first), then followed stories you have not opened.
  const all = [...reading, ...following.filter((i) => !readingIds.has(i.story.id))]
  const source = { all, reading, following }[view]
  const nq = norm(q)
  const items = source.filter((i) => (type === 'all' || i.story.type === type) && (!nq || norm(i.story.title).includes(nq)))
  const kind = (i: LibraryItem): Shelf => (view === 'all' ? (readingIds.has(i.story.id) ? 'reading' : 'following') : view)
  const filtered = type !== 'all' || nq !== ''

  return (
    <div className="pb-8">
      <div className="flex items-center justify-between gap-3 pt-6">
        <h1 className="text-xl font-extrabold tracking-tight">Tủ truyện</h1>
        <label className="flex h-9 w-80 items-center gap-2 rounded-lg border border-line bg-sf px-3.5 shadow-1 focus-within:outline-2 focus-within:outline-ac pointer-coarse:h-11">
          <MagnifyingGlass size={16} aria-hidden className="flex-none text-mu" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong tủ truyện…" aria-label="Tìm trong tủ truyện" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mu" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-3.5">
        <div role="group" aria-label="Kệ truyện" className="flex flex-wrap gap-2">
          {([['all', 'Tất cả', all.length], ['reading', 'Đang đọc', reading.length], ['following', 'Theo dõi', following.length]] as const).map(([v, label, n]) => (
            <Chip key={v} selected={view === v} onClick={() => setView(v)}>{`${label} (${n})`}</Chip>
          ))}
        </div>
        <span aria-hidden className="mx-1.5 h-6 w-px bg-bd" />
        <div role="group" aria-label="Loại truyện" className="flex flex-wrap gap-2">
          {TYPES.map(([v, label]) => <Chip key={v} selected={type === v} onClick={() => setType(v)}>{label}</Chip>)}
        </div>
      </div>

      <div className="pt-2.5 pb-1 text-xs text-mu" aria-live="polite">{items.length} truyện</div>

      {items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-4 pt-2">
          {items.map((i) => <li key={i.story.id}><LibraryRow item={i} kind={kind(i)} /></li>)}
        </ul>
      ) : filtered ? (
        <EmptyState icon={MagnifyingGlass} title="Không có truyện nào khớp bộ lọc.">
          <Button variant="outline" onClick={() => { setQ(''); setType('all') }}>Bỏ lọc</Button>
        </EmptyState>
      ) : (
        <EmptyState icon={BookOpen} title={EMPTY[view]}>
          <Button asChild variant="outline"><Link href="/kham-pha">Khám phá truyện</Link></Button>
        </EmptyState>
      )}
    </div>
  )
}
