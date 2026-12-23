'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { Chip } from '@/components/common/Chip'
import { Segmented } from '@/components/common/Segmented'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@truyenoi/api/client'
import { authorRefSchema } from '@truyenoi/api/schemas'
import type { Genre, SortKey, StoryQuery } from '@truyenoi/api/types'

const TYPES = [{ value: 'all', label: 'Tất cả' }, { value: 'text', label: 'Tiểu thuyết' }, { value: 'comic', label: 'Truyện tranh' }, { value: 'audio', label: 'Audio' }] as const
const STATUSES = [{ value: 'all', label: 'Tất cả' }, { value: 'ongoing', label: 'Đang ra' }, { value: 'completed', label: 'Hoàn thành' }] as const
export const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Mới cập nhật' }, { value: 'newest', label: 'Mới nhất' }, { value: 'views', label: 'Xem nhiều' }, { value: 'rating', label: 'Đánh giá cao' },
]
const CHAPTER_STEPS = [50, 100, 500, 1000]

type ChapterMode = 'all' | 'custom' | `${number}`
const chapterMode = (q: StoryQuery): ChapterMode => {
  if (q.minChapters === undefined && q.maxChapters === undefined) return 'all'
  if (q.maxChapters === undefined && q.minChapters !== undefined && CHAPTER_STEPS.includes(q.minChapters)) return `${q.minChapters}`
  return 'custom'
}

function Block({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'mb-4 md:col-span-3' : 'mb-4'}>
      <h4 className="mb-2 text-body font-semibold">{title}</h4>
      {children}
    </div>
  )
}

const digits = (v: string) => v.replace(/\D/g, '')

// Controlled by `value`; local state only holds text that is not yet a valid query value.
// Remount (key) to resync after changes made outside the panel.
// onChange takes an updater so two edits in one tick both apply, instead of the second overwriting the first.
export function FilterPanel({ value, onChange, genres }: { value: StoryQuery; onChange: (update: (q: StoryQuery) => StoryQuery) => void; genres: Genre[] }) {
  const set = (patch: Partial<StoryQuery>) => onChange((q) => ({ ...q, ...patch }))
  const [custom, setCustom] = useState(chapterMode(value) === 'custom')
  const [min, setMin] = useState(value.minChapters?.toString() ?? '')
  const [max, setMax] = useState(value.maxChapters?.toString() ?? '')
  const mode: ChapterMode = custom ? 'custom' : chapterMode(value)

  const setRange = (lo: string, hi: string) => {
    setMin(lo)
    setMax(hi)
    const a = lo === '' ? undefined : Number(lo)
    const b = hi === '' ? undefined : Number(hi)
    // An inverted range is invalid; wait until the user fixes it.
    if (a !== undefined && b !== undefined && a > b) return
    set({ minChapters: a, maxChapters: b })
  }

  return (
    <div className="md:grid md:grid-cols-3 md:gap-x-7">
      <Block title="Loại truyện">
        <Segmented label="Loại truyện" options={[...TYPES]} value={value.type ?? 'all'} onChange={(v) => set({ type: v === 'all' ? undefined : v })} />
      </Block>
      <Block title="Trạng thái">
        <Segmented label="Trạng thái" options={[...STATUSES]} value={value.status ?? 'all'} onChange={(v) => set({ status: v === 'all' ? undefined : v })} />
      </Block>
      <Block title="Sắp xếp">
        <div className="flex flex-wrap gap-2">
          {SORTS.map((o) => <Chip key={o.value} selected={(value.sort ?? 'updated') === o.value} onClick={() => set({ sort: o.value })}>{o.label}</Chip>)}
        </div>
      </Block>
      <Block title="Thể loại" wide>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => {
            const on = value.genres?.includes(g.slug) ?? false
            return (
              <Chip key={g.slug} selected={on} onClick={() => onChange((q) => {
                const cur = q.genres ?? []
                const next = cur.includes(g.slug) ? cur.filter((x) => x !== g.slug) : [...cur, g.slug]
                return { ...q, genres: next.length ? next : undefined }
              })}>{g.name}</Chip>
            )
          })}
        </div>
      </Block>
      <Block title="Số chương">
        <div className="flex flex-wrap gap-2">
          <Chip selected={mode === 'all'} onClick={() => { setCustom(false); setRange('', '') }}>Tất cả</Chip>
          {CHAPTER_STEPS.map((n) => (
            <Chip key={n} selected={mode === `${n}`} onClick={() => { setCustom(false); setMin(''); setMax(''); set({ minChapters: n, maxChapters: undefined }) }}>Trên {n}</Chip>
          ))}
          <Chip selected={mode === 'custom'} onClick={() => setCustom(true)}>Tự nhập</Chip>
        </div>
        {mode === 'custom' && (
          <div className="mt-2 flex items-center gap-2">
            <Input aria-label="Từ chương" inputMode="numeric" placeholder="Từ" value={min} onChange={(e) => setRange(digits(e.target.value), max)} className="h-11 md:h-8 md:pointer-coarse:h-11" />
            <span className="text-mu">–</span>
            <Input aria-label="Đến chương" inputMode="numeric" placeholder="Đến" value={max} onChange={(e) => setRange(min, digits(e.target.value))} className="h-11 md:h-8 md:pointer-coarse:h-11" />
          </div>
        )}
      </Block>
      <Block title="Tác giả">
        <AuthorInput value={value.author ?? ''} onCommit={(author) => set({ author })} />
      </Block>
    </div>
  )
}

function AuthorInput({ value, onCommit }: { value: string; onCommit: (author: string | undefined) => void }) {
  const listId = useId()
  const [text, setText] = useState(value)
  const [options, setOptions] = useState<string[]>([])

  useEffect(() => {
    const q = text.trim()
    if (!q) return
    let stale = false
    const t = setTimeout(() => {
      apiFetch(`/api/v1/authors?q=${encodeURIComponent(q)}`, z.array(authorRefSchema))
        .then((r) => { if (!stale) setOptions(r.map((a) => a.name)) })
        .catch(() => { if (!stale) setOptions([]) })
    }, 250)
    return () => { stale = true; clearTimeout(t) }
  }, [text])

  // The service matches author names exactly, so only commit a complete name, Enter or blur.
  const commit = (v: string) => { const a = v.trim() || undefined; if (a !== (value || undefined)) onCommit(a) }
  const change = (v: string) => {
    setText(v)
    if (!v.trim() || options.includes(v)) commit(v)
  }
  return (
    <>
      <Input
        aria-label="Tác giả"
        list={listId}
        placeholder="Nhập tên tác giả"
        value={text}
        onChange={(e) => change(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(e.currentTarget.value) }}
        className="h-11 md:h-8 md:pointer-coarse:h-11"
      />
      <datalist id={listId}>{options.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  )
}
