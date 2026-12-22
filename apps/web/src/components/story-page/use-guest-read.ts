import { useSyncExternalStore } from 'react'
import { safeGet } from '@/lib/storage'

const subscribe = (cb: () => void) => { window.addEventListener('storage', cb); return () => window.removeEventListener('storage', cb) }

// Guests' reading position lives on the device (written by useReadProgress); null on the server so hydration matches.
export function useGuestRead(slug: string, enabled: boolean, chapterCount: number): number | null {
  const raw = useSyncExternalStore(subscribe, () => (enabled ? safeGet(`truyen-progress-${slug}`) : null), () => null)
  const n = raw !== null && /^\d+$/.test(raw) ? Number(raw) : 0
  return n >= 1 && n <= chapterCount ? n : null
}
