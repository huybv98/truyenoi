import { useMemo } from 'react'
import { useFreshViewer } from '@/story/use-fresh-viewer'

/** `known` is false when the server did not say in time: then there may be a place, and the top of the chapter must not replace it. */
export interface SavedPlace { offset: number | null; page: number | null; known: boolean }

const TOP: SavedPlace = { offset: null, page: null, known: true }

/** Where the person stopped in chapter `n`, when `wanted` ("Đọc tiếp"); null until that is clear. */
export function useSavedPlace(slug: string, n: number, wanted: boolean, openedAt: number): SavedPlace | null {
  const fresh = useFreshViewer(slug, wanted, openedAt)
  return useMemo(() => {
    if (!wanted) return TOP
    if (!fresh) return null
    const viewer = fresh.known ? fresh.viewer : null
    return viewer?.readChapter === n ? { offset: viewer.readOffset ?? null, page: viewer.readPage ?? null, known: fresh.known } : { ...TOP, known: fresh.known }
  }, [fresh, n, wanted])
}
