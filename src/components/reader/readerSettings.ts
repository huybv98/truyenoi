import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { safeGet, safeSet } from '@/lib/storage'

export interface TextSettings {
  fontSize: number
  font: 'serif' | 'sans'
  lineHeight: 1.5 | 1.8 | 2.1
  bg: 'white' | 'paper' | 'green' | 'gray' | 'black'
  width: 'sm' | 'md' | 'lg' | 'full'
}

export const DEFAULT_TEXT_SETTINGS: TextSettings = { fontSize: 18, font: 'serif', lineHeight: 1.8, bg: 'paper', width: 'md' }
export const TEXT_SETTINGS_KEY = 'truyen-reader-text'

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

// Stored JSON is untrusted: bad JSON or bad fields fall back to defaults field by field.
export function parseSettings(raw: string | null): TextSettings {
  const d = DEFAULT_TEXT_SETTINGS
  let o: unknown
  try { o = raw ? JSON.parse(raw) : null } catch { return d }
  if (typeof o !== 'object' || o === null) return d
  const r = o as Record<string, unknown>
  return {
    fontSize: typeof r.fontSize === 'number' && Number.isFinite(r.fontSize) ? clampFontSize(r.fontSize) : d.fontSize,
    font: r.font === 'serif' || r.font === 'sans' ? r.font : d.font,
    lineHeight: r.lineHeight === 1.5 || r.lineHeight === 1.8 || r.lineHeight === 2.1 ? r.lineHeight : d.lineHeight,
    bg: isKey(RBG, r.bg) ? r.bg : d.bg,
    width: isKey(WIDTHS, r.width) ? r.width : d.width,
  }
}

// Tiny external store so SSR renders defaults and the client picks up storage right after hydration.
const listeners = new Set<() => void>()
let memory: string | null | undefined
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }
const getRaw = () => (memory !== undefined ? memory : safeGet(TEXT_SETTINGS_KEY))

export function useTextSettings() {
  const raw = useSyncExternalStore(subscribe, getRaw, () => null)
  const settings = useMemo(() => parseSettings(raw), [raw])
  const update = useCallback((patch: Partial<TextSettings>) => {
    // memory keeps the choice alive when storage is blocked
    memory = JSON.stringify({ ...settings, ...patch })
    safeSet(TEXT_SETTINGS_KEY, memory)
    listeners.forEach((l) => l())
  }, [settings])
  return [settings, update] as const
}

export interface ComicSettings {
  gap: boolean
  quality: 'auto' | 'save'
  bg: 'black' | 'gray' | 'white'
  width: 'sm' | 'md' | 'lg'
  mode: 'scroll' | 'page'
  direction: 'ltr' | 'rtl'
}

export const DEFAULT_COMIC_SETTINGS: ComicSettings = { gap: false, quality: 'auto', bg: 'black', width: 'md', mode: 'scroll', direction: 'ltr' }
export const COMIC_SETTINGS_KEY = 'truyen-reader-comic'

// Comic backgrounds, spec 6.9.
export const CBG: Record<ComicSettings['bg'], { bg: string; fg: string; name: string }> = {
  black: { bg: '#000000', fg: '#a1a1aa', name: 'Đen' },
  gray: { bg: '#1f1f23', fg: '#d4d4d8', name: 'Xám đen' },
  white: { bg: '#f4f4f5', fg: '#18181b', name: 'Trắng' },
}
export const COMIC_WIDTHS: Record<ComicSettings['width'], string> = { sm: '600px', md: '760px', lg: '960px' }

export function parseComicSettings(raw: string | null): ComicSettings {
  const d = DEFAULT_COMIC_SETTINGS
  let o: unknown
  try { o = raw ? JSON.parse(raw) : null } catch { return d }
  if (typeof o !== 'object' || o === null) return d
  const r = o as Record<string, unknown>
  return {
    gap: typeof r.gap === 'boolean' ? r.gap : d.gap,
    quality: r.quality === 'auto' || r.quality === 'save' ? r.quality : d.quality,
    bg: isKey(CBG, r.bg) ? r.bg : d.bg,
    width: isKey(COMIC_WIDTHS, r.width) ? r.width : d.width,
    mode: r.mode === 'scroll' || r.mode === 'page' ? r.mode : d.mode,
    direction: r.direction === 'ltr' || r.direction === 'rtl' ? r.direction : d.direction,
  }
}

let comicMemory: string | null | undefined
const getComicRaw = () => (comicMemory !== undefined ? comicMemory : safeGet(COMIC_SETTINGS_KEY))

export function useComicSettings() {
  const raw = useSyncExternalStore(subscribe, getComicRaw, () => null)
  const settings = useMemo(() => parseComicSettings(raw), [raw])
  const update = useCallback((patch: Partial<ComicSettings>) => {
    comicMemory = JSON.stringify({ ...settings, ...patch })
    safeSet(COMIC_SETTINGS_KEY, comicMemory)
    listeners.forEach((l) => l())
  }, [settings])
  return [settings, update] as const
}
