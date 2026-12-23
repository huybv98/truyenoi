import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { readerSettingsSchema } from '@truyenoi/api/schemas'
import type { ComicSettings, ReaderSettings, TextSettings } from '@truyenoi/api/types'
import { safeGet, safeSet } from '@/lib/storage'
import { parseJson, partEditedAt, toComicSettings, toTextSettings } from '@truyenoi/api/reader-settings'

export const TEXT_SETTINGS_KEY = 'truyen-reader-text'
export const COMIC_SETTINGS_KEY = 'truyen-reader-comic'
const SYNC_DELAY_MS = 1000

// The device copy lives in localStorage with the time of the edit; the account copy comes from the server render
// (spec 2026-12-13-dong-bo-cai-dat-doc). The newer one is shown, and a newer device copy is sent up.
type Kind = 'text' | 'comic'
const listeners = new Set<() => void>()
// memory keeps the choice alive when storage is blocked
const memory = new Map<string, string>()
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }
const getRaw = (key: string) => memory.get(key) ?? safeGet(key)
function write(key: string, value: object) {
  const raw = JSON.stringify(value)
  memory.set(key, raw)
  safeSet(key, raw)
  listeners.forEach((l) => l())
}

// A copy saved before sync existed has no time: it counts as older than any account copy and is never sent up on its own.
function editedAt(raw: string | null): string | null {
  const o = parseJson(raw)
  const v = typeof o === 'object' && o !== null && 'updatedAt' in o ? o.updatedAt : null
  return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null
}

const at = (s: string | null) => (s === null ? -Infinity : Date.parse(s))

// Module-level, not per component: moving to the next chapter remounts the reader and must not drop a pending save.
const timers = new Map<Kind, ReturnType<typeof setTimeout>>()
function schedulePush(kind: Kind, key: string, to: (o: unknown) => object) {
  clearTimeout(timers.get(kind))
  timers.set(kind, setTimeout(() => { timers.delete(kind); void push(kind, key, to) }, SYNC_DELAY_MS))
}
async function push(kind: Kind, key: string, to: (o: unknown) => object) {
  const raw = getRaw(key)
  const updatedAt = editedAt(raw)
  if (!updatedAt) return
  try {
    const saved = await apiFetch('/api/v1/me/reader-settings', readerSettingsSchema, { method: 'PUT', body: JSON.stringify({ [kind]: to(parseJson(raw)), updatedAt }) })
    // The server answers with what it keeps (a newer copy from another device, or the time pulled back to its clock).
    // Skipped when the user changed it again meanwhile: that edit goes up on its own.
    // The body carries one part, so its top-level updatedAt is that part's time; the answer's part time is the one to keep.
    const part = saved[kind]
    if (part && getRaw(key) === raw) write(key, { ...part, updatedAt: partEditedAt(saved, kind) })
  } catch {
    // Offline or API error: the device copy stays newer, so the next reader visit sends it again.
  }
}

function useSynced<T extends object>(kind: Kind, key: string, to: (o: unknown) => T, remote: T | undefined, remoteAt: string | null, isLoggedIn: boolean) {
  // The server snapshot is "nothing on this device", so the server render and hydration both show the account copy: no flash.
  const raw = useSyncExternalStore(subscribe, () => getRaw(key), () => null)
  const local = useMemo(() => ({ settings: to(parseJson(raw)), updatedAt: editedAt(raw) }), [raw, to])
  const showRemote = remote !== undefined && at(remoteAt) >= at(local.updatedAt)
  const settings = showRemote ? remote : local.settings

  useEffect(() => {
    if (showRemote) {
      if (local.updatedAt !== remoteAt) write(key, { ...remote, updatedAt: remoteAt })
    } else if (isLoggedIn && local.updatedAt !== null && at(local.updatedAt) > at(remoteAt)) {
      schedulePush(kind, key, to)
    }
  }, [showRemote, remote, remoteAt, local.updatedAt, isLoggedIn, kind, key, to])

  const update = useCallback((patch: Partial<T>) => {
    // An edit made while the account copy is shown is newer than it, even if this device's clock runs behind the server's.
    const now = Math.max(Date.now(), at(remoteAt) + 1)
    write(key, { ...settings, ...patch, updatedAt: new Date(now).toISOString() })
  }, [settings, remoteAt, key])
  return [settings, update] as const
}

// account: the signed-in user's copy from the server render (null for guests or before the first save).
// Each kind compares against its own part's time: the whole copy's time also moves when the other kind is edited.
export const useTextSettings = (account: ReaderSettings | null, isLoggedIn: boolean) =>
  useSynced<TextSettings>('text', TEXT_SETTINGS_KEY, toTextSettings, account?.text, account && partEditedAt(account, 'text'), isLoggedIn)

export const useComicSettings = (account: ReaderSettings | null, isLoggedIn: boolean) =>
  useSynced<ComicSettings>('comic', COMIC_SETTINGS_KEY, toComicSettings, account?.comic, account && partEditedAt(account, 'comic'), isLoggedIn)
