'use client'

import { Chip } from '@/components/common/Chip'
import type { Genre, StoryQuery } from '@truyenoi/api/types'

export const TYPE_LABEL = { text: 'Tiểu thuyết', comic: 'Truyện tranh', audio: 'Audio' } as const
export const STATUS_LABEL = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const

export interface ActiveFilter { key: string; label: string; clear: (q: StoryQuery) => StoryQuery }

// Sort is an ordering, not a filter, so it never shows as a chip or counts (same as the prototype).
export function activeFilters(q: StoryQuery, genres: Genre[]): ActiveFilter[] {
  const out: ActiveFilter[] = []
  if (q.type) out.push({ key: 'type', label: TYPE_LABEL[q.type], clear: (x) => ({ ...x, type: undefined }) })
  if (q.status) out.push({ key: 'status', label: STATUS_LABEL[q.status], clear: (x) => ({ ...x, status: undefined }) })
  if (q.translated) out.push({ key: 'translated', label: 'Truyện dịch', clear: (x) => ({ ...x, translated: undefined }) })
  if (q.editorPick) out.push({ key: 'editorPick', label: 'BTV đề cử', clear: (x) => ({ ...x, editorPick: undefined }) })
  for (const slug of q.genres ?? []) {
    out.push({
      key: `genre:${slug}`,
      label: genres.find((g) => g.slug === slug)?.name ?? slug,
      clear: (x) => ({ ...x, genres: x.genres?.filter((g) => g !== slug) }),
    })
  }
  if (q.minChapters !== undefined || q.maxChapters !== undefined) {
    const onlyMin = q.maxChapters === undefined && q.minChapters !== undefined && [50, 100, 500, 1000].includes(q.minChapters)
    out.push({
      key: 'chapters',
      label: onlyMin ? `Trên ${q.minChapters} chương` : `${q.minChapters ?? 0} – ${q.maxChapters ?? '∞'} chương`,
      clear: (x) => ({ ...x, minChapters: undefined, maxChapters: undefined }),
    })
  }
  if (q.tag) out.push({ key: 'tag', label: `#${q.tag}`, clear: (x) => ({ ...x, tag: undefined }) })
  if (q.author) out.push({ key: 'author', label: `Tác giả: ${q.author}`, clear: (x) => ({ ...x, author: undefined }) })
  return out
}

export const activeFilterCount = (q: StoryQuery): number => activeFilters(q, []).length

export function ActiveChips({ query, genres, onChange, onReset }: {
  query: StoryQuery; genres: Genre[]; onChange: (update: (q: StoryQuery) => StoryQuery) => void; onReset: () => void
}) {
  const items = activeFilters(query, genres)
  if (!items.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-2.5">
      {items.map((f) => (
        <Chip key={f.key} removable aria-pressed={undefined} aria-label={`Bỏ ${f.label}`} className="border-acs bg-acs font-semibold text-ac" onClick={() => onChange(f.clear)}>
          {f.label}
        </Chip>
      ))}
      <button type="button" onClick={onReset} className="min-h-11 px-2 text-xs font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11">Xóa hết</button>
    </div>
  )
}
