import type { ComicSettings, ReaderSettings, TextSettings } from './types'

// Shared by the reader's localStorage copy, the API schema (request bodies and responses) and the server (spec 2026-12-13-dong-bo-cai-dat-doc).

export const DEFAULT_TEXT_SETTINGS: TextSettings = { fontSize: 18, font: 'serif', lineHeight: 1.8, bg: 'paper', width: 'md' }

// Reader backgrounds are the one place hex colours are allowed (spec 6.7).
export const RBG: Record<TextSettings['bg'], { bg: string; fg: string; name: string }> = {
  white: { bg: '#ffffff', fg: '#18181b', name: 'Trắng' },
  paper: { bg: '#f8f5ee', fg: '#2b2620', name: 'Vàng giấy' },
  green: { bg: '#e3ebdf', fg: '#1f2a1d', name: 'Xanh dịu' },
  gray: { bg: '#1f1f23', fg: '#d4d4d8', name: 'Xám đen' },
  black: { bg: '#000000', fg: '#a1a1aa', name: 'Đen' },
}
export const WIDTHS: Record<TextSettings['width'], string> = { sm: '640px', md: '760px', lg: '960px', full: 'none' }

export const FONT_CHOICES: { value: TextSettings['font']; label: string }[] = [{ value: 'serif', label: 'Có chân' }, { value: 'sans', label: 'Không chân' }]
export const LINE_HEIGHT_CHOICES: { value: TextSettings['lineHeight']; label: string }[] = [{ value: 1.5, label: 'Hẹp' }, { value: 1.8, label: 'Vừa' }, { value: 2.1, label: 'Rộng' }]

export const clampFontSize = (n: number): number => Math.min(28, Math.max(14, Math.round(n)))

const isKey = <T extends string>(obj: Record<T, unknown>, v: unknown): v is T => typeof v === 'string' && Object.hasOwn(obj, v)
const fields = (o: unknown): Record<string, unknown> => (typeof o === 'object' && o !== null ? { ...o } : {})

// Untrusted input: a bad field falls back to its default, field by field.
export function toTextSettings(o: unknown): TextSettings {
  const d = DEFAULT_TEXT_SETTINGS
  const r = fields(o)
  return {
    fontSize: typeof r.fontSize === 'number' && Number.isFinite(r.fontSize) ? clampFontSize(r.fontSize) : d.fontSize,
    font: r.font === 'serif' || r.font === 'sans' ? r.font : d.font,
    lineHeight: r.lineHeight === 1.5 || r.lineHeight === 1.8 || r.lineHeight === 2.1 ? r.lineHeight : d.lineHeight,
    bg: isKey(RBG, r.bg) ? r.bg : d.bg,
    width: isKey(WIDTHS, r.width) ? r.width : d.width,
  }
}

// Bad JSON reads as nothing stored.
export function parseJson(raw: string | null): unknown {
  try { return raw ? JSON.parse(raw) : null } catch { return null }
}

export const parseSettings = (raw: string | null): TextSettings => toTextSettings(parseJson(raw))

export const DEFAULT_COMIC_SETTINGS: ComicSettings = { gap: false, quality: 'auto', bg: 'black', width: 'md', mode: 'scroll', direction: 'ltr' }

// Comic backgrounds, spec 6.9.
export const CBG: Record<ComicSettings['bg'], { bg: string; fg: string; name: string }> = {
  black: { bg: '#000000', fg: '#a1a1aa', name: 'Đen' },
  gray: { bg: '#1f1f23', fg: '#d4d4d8', name: 'Xám đen' },
  white: { bg: '#f4f4f5', fg: '#18181b', name: 'Trắng' },
}
export const COMIC_WIDTHS: Record<ComicSettings['width'], string> = { sm: '600px', md: '760px', lg: '960px' }

export const MODE_CHOICES: { value: ComicSettings['mode']; label: string }[] = [{ value: 'scroll', label: 'Cuộn dọc' }, { value: 'page', label: 'Lật trang' }]
export const DIRECTION_CHOICES: { value: ComicSettings['direction']; label: string }[] = [{ value: 'ltr', label: 'Trái → phải' }, { value: 'rtl', label: 'Phải → trái' }]
export const GAP_CHOICES: { value: 'tight' | 'gap'; label: string }[] = [{ value: 'tight', label: 'Liền ảnh' }, { value: 'gap', label: 'Cách nhỏ' }]
export const QUALITY_CHOICES: { value: ComicSettings['quality']; label: string }[] = [{ value: 'auto', label: 'Tự động' }, { value: 'save', label: 'Tiết kiệm' }]

export function toComicSettings(o: unknown): ComicSettings {
  const d = DEFAULT_COMIC_SETTINGS
  const r = fields(o)
  return {
    gap: typeof r.gap === 'boolean' ? r.gap : d.gap,
    quality: r.quality === 'auto' || r.quality === 'save' ? r.quality : d.quality,
    bg: isKey(CBG, r.bg) ? r.bg : d.bg,
    width: isKey(COMIC_WIDTHS, r.width) ? r.width : d.width,
    mode: r.mode === 'scroll' || r.mode === 'page' ? r.mode : d.mode,
    direction: r.direction === 'ltr' || r.direction === 'rtl' ? r.direction : d.direction,
  }
}

export const parseComicSettings = (raw: string | null): ComicSettings => toComicSettings(parseJson(raw))

const PART_AT = { text: 'textUpdatedAt', comic: 'comicUpdatedAt' } as const
type Part = keyof typeof PART_AT

// A part's own edit time; a copy from before per-part times (or an old client's request) uses the whole copy's time.
export const partEditedAt = (s: ReaderSettings, k: Part): string => s[PART_AT[k]] ?? s.updatedAt

// Last write wins per part, so a comic edit on one device cannot make a pending text edit from another look older.
// Shared by both repos so mock and Postgres keep the same copy; times must already be ISO strings (the service normalizes them).
export function mergeReaderSettings(cur: ReaderSettings | null, s: ReaderSettings): ReaderSettings {
  const next: ReaderSettings = cur ? { ...cur } : { updatedAt: s.updatedAt }
  for (const k of ['text', 'comic'] as const) {
    // Pin a stored part's time before updatedAt moves on, or an old part would look as new as the latest edit.
    if (cur?.[k] !== undefined) next[PART_AT[k]] = partEditedAt(cur, k)
    if (s[k] === undefined) continue
    const t = partEditedAt(s, k)
    const keptAt = next[PART_AT[k]]
    if (cur?.[k] !== undefined && keptAt !== undefined && Date.parse(keptAt) > Date.parse(t)) continue
    Object.assign(next, { [k]: s[k], [PART_AT[k]]: t })
  }
  const times = (['text', 'comic'] as const).flatMap((k) => (next[k] !== undefined ? [Date.parse(partEditedAt(next, k))] : []))
  if (times.length) next.updatedAt = new Date(Math.max(...times)).toISOString()
  return next
}

// Syncing the copy on a device with the account copy (spec 2026-12-13-dong-bo-cai-dat-doc): the newer one is shown, and a
// newer device copy is sent up this long after its last edit.
export const SYNC_DELAY_MS = 1000

// A device copy saved before sync existed has no time: it counts as older than any account copy and is never sent up on its own.
export function editedAt(copy: unknown): string | null {
  const v = fields(copy).updatedAt
  return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null
}

const at = (time: string | null): number => (time === null ? -Infinity : Date.parse(time))

// Takes the times of the two copies of one part; null when there is no such copy, or it has no time.
export const accountWins = (accountAt: string | null, deviceAt: string | null): boolean => at(accountAt) >= at(deviceAt)

// An edit made while the account copy is shown is newer than it, even if this device's clock runs behind the server's.
export const editTime = (accountAt: string | null, now: number): string => new Date(Math.max(now, at(accountAt) + 1)).toISOString()

// Where "Đọc tiếp" left off inside the chapter it opens: a 0–1 share (scroll modes) or a page (comic page mode).
export interface ReadResume { offset: number | null; page: number | null }
