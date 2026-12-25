import { SYNC_DELAY_MS, accountWins, editTime, editedAt, parseJson, partEditedAt, toComicSettings, toTextSettings } from '@truyenoi/api/reader-settings'
import { readerSettingsSchema } from '@truyenoi/api/schemas'
import type { ComicSettings, TextSettings } from '@truyenoi/api/types'
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { onSignOut } from '@/api/auth'
import { api } from '@/api/client'
import { useSession } from '@/api/session'
import { kv } from '@/api/storage'

type Settings = { text: TextSettings; comic: ComicSettings }
type Kind = keyof Settings

// Field by field: what is stored may be older than this version of the app.
const TO: { [K in Kind]: (stored: unknown) => Settings[K] } = { text: toTextSettings, comic: toComicSettings }
const KEY: Record<Kind, string> = { text: 'truyen-reader-text', comic: 'truyen-reader-comic' }
const kinds: Kind[] = ['text', 'comic']

// The phone's copy: the last edit, with its time and the person it belongs to. Held here too: on a full disk it still
// lasts until the app is closed.
const held = new Map<Kind, string | null>()
const listeners = new Set<() => void>()
const subscribe = (changed: () => void) => { listeners.add(changed); return () => { listeners.delete(changed) } }
function read(kind: Kind): string | null {
  if (!held.has(kind)) held.set(kind, kv.get(KEY[kind]))
  return held.get(kind) ?? null
}
function write(kind: Kind, owner: string, copy: object): void {
  const raw = JSON.stringify({ ...copy, owner })
  held.set(kind, raw)
  kv.set(KEY[kind], raw)
  listeners.forEach((changed) => changed())
}
/** null when it is somebody else's: a session can end without a sign-out, for example with the phone's key store. */
function copyOf(raw: string | null, owner: string): object | null {
  const copy = parseJson(raw)
  return typeof copy === 'object' && copy !== null && 'owner' in copy && copy.owner === owner ? copy : null
}

// Not in the hook: an edit still goes up when the reader is closed right after it.
const timers = new Map<Kind, ReturnType<typeof setTimeout>>()
// app/_layout.tsx loads this file, so that this also runs when no reader was open since the app started.
onSignOut(() => {
  for (const kind of kinds) {
    clearTimeout(timers.get(kind))
    timers.delete(kind)
    held.set(kind, null)
    kv.remove(KEY[kind])
  }
})

async function push(kind: Kind, owner: string, saved: () => void): Promise<void> {
  const raw = read(kind)
  const copy = copyOf(raw, owner)
  const updatedAt = editedAt(copy)
  if (!updatedAt) return
  try {
    const kept = await api('/api/v1/me/reader-settings', readerSettingsSchema, { method: 'PUT', body: JSON.stringify({ [kind]: TO[kind](copy), updatedAt }) })
    // The server answers with what it keeps: perhaps a newer edit from elsewhere, or a time pulled back to its own clock.
    // An edit made meanwhile goes up on its own.
    if (kept[kind] && read(kind) === raw) write(kind, owner, { ...kept[kind], updatedAt: partEditedAt(kept, kind) })
    saved()
  } catch { /* The phone's copy stays newer, so the next reader sends it again. */ }
}

/**
 * How this person reads, and a function to change it. The newer of the account's copy and the phone's is shown; an edit
 * counts at once and goes to the account a second after the last one. Each kind goes by its own time.
 */
export function useReaderSettings<K extends Kind>(kind: K): [Settings[K], (patch: Partial<Settings[K]>) => void] {
  const { me, refresh } = useSession()
  const owner = me?.id ?? ''
  const account = me?.readerSettings ?? null
  const accountAt = account && partEditedAt(account, kind)
  const raw = useSyncExternalStore(subscribe, () => read(kind))
  const copy = useMemo(() => copyOf(raw, owner), [raw, owner])
  const copyAt = editedAt(copy)
  const newer = !accountWins(accountAt, copyAt)
  const settings = useMemo(() => TO[kind]((newer ? copy : account?.[kind]) ?? copy), [kind, newer, copy, account])

  useEffect(() => {
    if (!newer) return
    clearTimeout(timers.get(kind))
    // `refresh`: until this session knows what the account keeps, every reader would send it again.
    timers.set(kind, setTimeout(() => { timers.delete(kind); void push(kind, owner, () => void refresh()) }, SYNC_DELAY_MS))
  }, [newer, copyAt, kind, owner, refresh])

  const update = useCallback((patch: Partial<Settings[K]>) => {
    write(kind, owner, { ...settings, ...patch, updatedAt: editTime(accountAt, Date.now()) })
  }, [kind, owner, settings, accountAt])
  return [settings, update]
}
