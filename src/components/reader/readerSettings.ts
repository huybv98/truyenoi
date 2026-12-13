import { useCallback, useMemo, useSyncExternalStore } from 'react'
import type { ComicSettings, TextSettings } from '@/lib/api/types'
import { safeGet, safeSet } from '@/lib/storage'
import { parseComicSettings, parseSettings } from '@/lib/reader-settings'

export const TEXT_SETTINGS_KEY = 'truyen-reader-text'
export const COMIC_SETTINGS_KEY = 'truyen-reader-comic'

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
