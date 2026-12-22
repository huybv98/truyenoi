'use client'

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { safeGet, safeRemove, safeSet } from '@/lib/storage'
import { splitParagraphs } from './chapterFile'

export interface DraftFields { n: string; title: string; text: string }
// savedAt is an ISO time, shown to the author when offering the backup.
export interface SavedDraft extends DraftFields { savedAt: string }

export const backupKey = (storyId: string, chapterId?: string): string => `truyenoi:ban-sao:${chapterId ?? `${storyId}:moi`}`

// Compares what would be saved, so whitespace and line-break differences do not count as unsaved work.
export const sameDraft = (a: DraftFields, b: DraftFields): boolean =>
  a.n.trim() === b.n.trim() && a.title.trim() === b.title.trim() && splitParagraphs(a.text).join('\n\n') === splitParagraphs(b.text).join('\n\n')

const DELAY_MS = 1000

function parse(raw: string): SavedDraft | null {
  try {
    const v: unknown = JSON.parse(raw)
    if (typeof v !== 'object' || v === null) return null
    const { n, title, text, savedAt } = v as Record<string, unknown>
    return typeof n === 'string' && typeof title === 'string' && typeof text === 'string' && typeof savedAt === 'string' ? { n, title, text, savedAt } : null
  } catch { return null }
}

export function useDraftBackup(key: string | null, current: DraftFields, base: DraftFields): { pending: SavedDraft | null; restore: () => DraftFields; discard: () => void; clear: () => void; dirty: boolean } {
  const [pending, setPending] = useState<SavedDraft | null>(null)
  // Writes wait until the stored copy has been read, or the first render would delete it as "same as server".
  const [loaded, setLoaded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // The write the debounce is holding; flushed if the form unmounts first (Hủy, or a link out, within the delay).
  const queued = useRef<(() => void) | null>(null)
  const dirty = key !== null && !sameDraft(current, base)

  // Read after mount: localStorage does not exist during server rendering. A copy equal to the server's data
  // (saved, then reloaded) or unreadable is dropped instead of offered.
  const load = useEffectEvent((k: string) => {
    const raw = safeGet(k)
    const saved = raw === null ? null : parse(raw)
    if (raw !== null && (!saved || sameDraft(saved, base))) safeRemove(k)
    else if (saved) setPending(saved)
    setLoaded(true)
  })
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from browser-only storage
  useEffect(() => { if (key !== null) load(key) }, [key])

  const { n, title, text } = current
  useEffect(() => {
    // While the author has not answered the "unsaved copy" banner, keep that copy untouched.
    queued.current = null
    if (key === null || !loaded || pending) return
    if (!dirty) { safeRemove(key); return }
    const write = () => { queued.current = null; safeSet(key, JSON.stringify({ n, title, text, savedAt: new Date().toISOString() })) }
    queued.current = write
    timer.current = setTimeout(write, DELAY_MS)
    return () => clearTimeout(timer.current)
  }, [key, loaded, pending, dirty, n, title, text])
  useEffect(() => () => queued.current?.(), [])

  useLeaveWarning(dirty)

  const restore = useCallback((): DraftFields => {
    const d = pending
    setPending(null)
    return d ? { n: d.n, title: d.title, text: d.text } : current
  }, [pending, current])
  const discard = useCallback(() => { if (key !== null) safeRemove(key); setPending(null) }, [key])
  const clear = useCallback(() => { clearTimeout(timer.current); queued.current = null; if (key !== null) safeRemove(key) }, [key])

  return { pending, restore, discard, clear, dirty }
}

// Asks the browser to confirm leaving while there are changes the server does not have yet.
export function useLeaveWarning(when: boolean): void {
  useEffect(() => {
    if (!when) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Older Chromium and Android WebViews show the dialog only when returnValue is set.
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])
}
