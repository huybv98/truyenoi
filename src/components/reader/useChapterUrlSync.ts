import { useEffect } from 'react'

// Silent URL sync so a refresh resumes at the chapter being read.
// null on purpose: Next's patched replaceState copies its own __NA/tree state and syncs the router (usePathname);
// passing history.state back skips that sync.
export function useChapterUrlSync(slug: string, n: number, enabled: boolean) {
  useEffect(() => {
    if (enabled) window.history.replaceState(null, '', `/truyen/${slug}/chuong/${n}`)
  }, [enabled, slug, n])
}
