import type { Genre, Period, SortKey, StoryQuery } from './types'

// Names and choices of the explore filters. The web and the app show the same ones, so they live here once.
export const TYPE_LABEL = { text: 'Tiểu thuyết', comic: 'Truyện tranh', audio: 'Audio' } as const
export const STATUS_LABEL = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const

export const TYPES: { value: NonNullable<StoryQuery['type']> | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả' }, { value: 'text', label: TYPE_LABEL.text }, { value: 'comic', label: TYPE_LABEL.comic }, { value: 'audio', label: TYPE_LABEL.audio },
]
export const STATUSES: { value: NonNullable<StoryQuery['status']> | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả' }, { value: 'ongoing', label: STATUS_LABEL.ongoing }, { value: 'completed', label: STATUS_LABEL.completed },
]
export const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Mới cập nhật' }, { value: 'newest', label: 'Mới nhất' }, { value: 'views', label: 'Xem nhiều' }, { value: 'rating', label: 'Đánh giá cao' },
]
export const PERIODS: { value: Period | 'all'; label: string }[] = [
  { value: 'day', label: 'Ngày' }, { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }, { value: 'all', label: 'Tất cả' },
]
export const CHAPTER_STEPS = [50, 100, 500, 1000]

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
    const onlyMin = q.maxChapters === undefined && q.minChapters !== undefined && CHAPTER_STEPS.includes(q.minChapters)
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
