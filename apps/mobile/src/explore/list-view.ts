import { useSyncExternalStore } from 'react'
import { kv } from '@/api/storage'

export type ListView = 'list' | 'grid'

const KEY = 'truyen-list-view'
const listeners = new Set<() => void>()
// Held here too: on a full disk the choice still lasts until the app is closed.
let current: ListView = kv.get(KEY) === 'grid' ? 'grid' : 'list'

function set(view: ListView): void {
  current = view
  kv.set(KEY, view)
  listeners.forEach((changed) => changed())
}
function subscribe(changed: () => void): () => void {
  listeners.add(changed)
  return () => { listeners.delete(changed) }
}

/** Rows or a grid: one choice for all lists, also those already open. It belongs to the phone, so signing out keeps it. */
export const useListView = () => [useSyncExternalStore(subscribe, () => current), set] as const
