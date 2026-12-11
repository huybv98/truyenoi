import { useEffect } from 'react'

// Silent URL sync so a refresh resumes at the chapter being read.
// Pass the current history.state through: Next keeps its router state there and null would break back/forward.
export function useChapterUrlSync(slug: string, n: number, enabled: boolean) {
  useEffect(() => {
    if (enabled) window.history.replaceState(window.history.state, '', `/truyen/${slug}/chuong/${n}`)
  }, [enabled, slug, n])
}
