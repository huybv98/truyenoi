import type { Period, SortKey, StoryQuery, StoryStatus } from '@/lib/api/types'
import { AppError } from '@/lib/errors'

export type ListKey = 'all' | 'hot' | 'rank' | 'done' | 'updated' | 'dich' | 'comic' | 'audio' | 'btv' | 'novelNew' | 'comicNew' | 'audioNew'

// Under sort 'rating', stories with fewer reviews than this come after the rest, so one 5-star review cannot top the list.
export const MIN_RATINGS = 3

// Each list is a preset filter; the default sort ('updated') applies when none is given.
export const PRESETS: Record<ListKey, { title: string; query: StoryQuery }> = {
  all: { title: 'Khám phá', query: {} },
  hot: { title: 'Truyện hot', query: { sort: 'views' } },
  rank: { title: 'Bảng xếp hạng', query: { sort: 'views', period: 'week' } },
  done: { title: 'Truyện hoàn thành', query: { status: 'completed' } },
  updated: { title: 'Mới cập nhật', query: {} },
  dich: { title: 'Truyện dịch', query: { translated: true } },
  comic: { title: 'Truyện tranh', query: { type: 'comic' } },
  audio: { title: 'Truyện audio', query: { type: 'audio' } },
  btv: { title: 'BTV đề cử', query: { editorPick: true } },
  novelNew: { title: 'Tiểu thuyết mới', query: { type: 'text', sort: 'newest' } },
  comicNew: { title: 'Truyện tranh mới', query: { type: 'comic', sort: 'newest' } },
  audioNew: { title: 'Truyện audio mới', query: { type: 'audio', sort: 'newest' } },
}

const SORTS: SortKey[] = ['updated', 'newest', 'views', 'rating']
const PERIODS: Period[] = ['day', 'week', 'month']
const TYPES = ['text', 'comic', 'audio'] as const
const STATUSES: StoryStatus[] = ['ongoing', 'completed']

const int = (min: number, max = Infinity) => (v: string) => {
  const n = Number(v)
  if (!/^\d+$/.test(v) || n < min || n > max) throw new Error(max === Infinity ? `Phải là số nguyên từ ${min}` : `Phải là số nguyên ${min}–${max}`)
  return n
}
const oneOf = <T extends string>(list: readonly T[]) => (v: string) => {
  if (!(list as readonly string[]).includes(v)) throw new Error('Giá trị không hợp lệ')
  return v as T
}
const bool = (v: string) => {
  if (v === '1' || v === 'true') return true
  if (v === '0' || v === 'false') return false
  throw new Error('Phải là 1 hoặc 0')
}
const text = (v: string) => {
  if (!v.trim()) throw new Error('Không được để trống')
  return v.trim()
}
const list = (v: string) => {
  const items = v.split(',').map((x) => x.trim()).filter(Boolean)
  if (!items.length) throw new Error('Không được để trống')
  return items
}

const FIELDS: { [K in keyof StoryQuery]-?: (v: string) => StoryQuery[K] } = {
  q: text, type: oneOf(TYPES), status: oneOf(STATUSES), genres: list, sort: oneOf(SORTS), period: oneOf(PERIODS), minChapters: int(0), maxChapters: int(0),
  author: text, translated: bool, editorPick: bool, page: int(1), pageSize: int(1, 50), tag: text,
}

// lenient (pages) drops each bad field; strict (API) reports every bad field at once.
export function parseStoryQuery(sp: URLSearchParams, mode: 'strict' | 'lenient'): StoryQuery {
  const out: Record<string, unknown> = {}
  const fields: Record<string, string> = {}
  for (const [key, parse] of Object.entries(FIELDS)) {
    const raw = sp.get(key)
    if (raw === null) continue
    try { out[key] = parse(raw) } catch (e) { fields[key] = (e as Error).message }
  }
  const { minChapters: lo, maxChapters: hi } = out as StoryQuery
  if (lo !== undefined && hi !== undefined && lo > hi) {
    delete out.minChapters
    delete out.maxChapters
    fields.minChapters = 'Không được lớn hơn maxChapters'
  }
  if (mode === 'strict' && Object.keys(fields).length) throw new AppError('VALIDATION_ERROR', 400, 'Tham số không hợp lệ', fields)
  return out as StoryQuery
}

const DEFAULTS: StoryQuery = { sort: 'updated', page: 1, pageSize: 20 }

export function toSearchParams(q: StoryQuery): URLSearchParams {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    // An empty list (every genre chip removed) means no filter; `genres=` would be a 400 from the strict API parse.
    if (v === undefined || DEFAULTS[k as keyof StoryQuery] === v || (Array.isArray(v) && !v.length)) continue
    sp.set(k, Array.isArray(v) ? v.join(',') : typeof v === 'boolean' ? (v ? '1' : '0') : String(v))
  }
  return sp
}

// Link to the explore screen for a preset; `list` lets the screen show the preset's title.
export function listHref(key: ListKey): string {
  const sp = new URLSearchParams({ list: key })
  toSearchParams(PRESETS[key].query).forEach((v, k) => sp.set(k, v))
  return `/kham-pha?${sp}`
}

// Canonical for the explore screen keeps only the preset: filters, sort and page would split one list into many URLs.
export function exploreCanonical(list: string | null | undefined): string {
  return list && Object.hasOwn(PRESETS, list) ? `/kham-pha?list=${list}` : '/kham-pha'
}
