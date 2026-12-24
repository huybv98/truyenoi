'use client'

/* Lucian UX/UI Prompt #092 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#092 */
import { useEffect, useState, type CSSProperties } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { paginated, storySummarySchema } from '@truyenoi/api/schemas'
import { activeFilters } from '@truyenoi/api/story-filters'
import type { Genre, StoryQuery } from '@truyenoi/api/types'
import { toSearchParams } from '@truyenoi/api/story-query'
import { Button } from '@/components/ui/button'
import './empty-search.css'

const pageSchema = paginated(storySummarySchema)
interface Option { key: string; label: string; total: number; next: StoryQuery }

// With no results, count what each active filter would give if dropped and offer the best two (as #092 does).
// pending: a new page is on its way, so counts for the query in between would be thrown away.
export function EmptySearch({ query, genres, pending, onChange, onClearSearch }: {
  query: StoryQuery; genres: Genre[]; pending: boolean; onChange: (q: StoryQuery) => void; onClearSearch: () => void
}) {
  const sig = toSearchParams(query).toString()
  const [found, setFound] = useState<{ sig: string; options: Option[] } | null>(null)
  const hasFilters = activeFilters(query, genres).length > 0
  const keyword = query.q?.trim()

  useEffect(() => {
    const filters = activeFilters(query, genres)
    if (!filters.length || pending) return
    let stale = false
    const key = toSearchParams(query).toString()
    Promise.all(filters.map((f) => {
      const next = f.clear(query)
      // A failed count only hides that suggestion.
      return apiFetch(`/api/v1/stories?${toSearchParams({ ...next, page: 1, pageSize: 1 })}`, pageSchema)
        .then((r): Option => ({ key: f.key, label: f.label, total: r.total, next }), () => null)
    })).then((all) => {
      if (stale) return
      const options = all.filter((o): o is Option => o !== null && o.total > 0).sort((a, b) => b.total - a.total).slice(0, 2)
      setFound({ sig: key, options })
    })
    return () => { stale = true }
  }, [query, genres, pending])

  const options = found?.sig === sig ? found.options : []

  return (
    <div className="ux u092">
      <div className="u092-none">
        <div className="u092-art" aria-hidden="true">
          <svg viewBox="0 0 150 92"><path className="u092-shelf" d="M8 30h134M8 56h134M8 82h134" /><g className="u092-lens"><circle cx="34" cy="38" r="20" /><path className="gl" d="M24 30a12 12 0 0 1 8-5" /><path d="M48 52l14 14" /></g></svg>
        </div>
        <p className="u092-nt">
          {hasFilters ? 'Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện.' : keyword ? `Không tìm thấy truyện nào cho “${keyword}”.` : 'Chưa có truyện nào.'}
        </p>
        {!hasFilters && keyword && <Button variant="outline" onClick={onClearSearch}>Xóa từ khóa</Button>}
        {options.length > 0 && (
          <div className="u092-sgs">
            {options.map((o, i) => (
              <button key={o.key} type="button" className="u092-sg" style={{ '--i': i } as CSSProperties} aria-label={`Bỏ ${o.label} · ${o.total} truyện`} onClick={() => onChange(o.next)}>
                <s>{o.label}</s>
                <span><b>{o.total} truyện</b></span>
                <svg viewBox="0 0 15 15" aria-hidden="true"><path d="M3 7.5h9M8.5 4l3.5 3.5L8.5 11" /></svg>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
