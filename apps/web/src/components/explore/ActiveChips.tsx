'use client'

import { Chip } from '@/components/common/Chip'
import { activeFilters } from '@truyenoi/api/story-filters'
import type { Genre, StoryQuery } from '@truyenoi/api/types'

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
