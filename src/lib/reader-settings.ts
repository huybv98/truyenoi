import type { ComicSettings, TextSettings } from '@/lib/api/types'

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
