'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { safeGet, safeSet } from '@/lib/storage'
import {
  ACCENT_KEY,
  THEME_KEY,
  isAccent,
  isThemePref,
  resolveTheme,
  type Accent,
  type ThemePref,
} from '@truyenoi/api/theme'

type ThemeCtx = {
  pref: ThemePref
  theme: 'light' | 'dark'
  accent: Accent
  setPref(p: ThemePref): void
  setAccent(a: Accent): void
  toggle(): void
}

const Ctx = createContext<ThemeCtx | null>(null)
const DARK_QUERY = '(prefers-color-scheme: dark)'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Defaults match SSR; real values are read after mount to avoid hydration mismatch.
  const [pref, setPrefState] = useState<ThemePref>('system')
  const [accent, setAccentState] = useState<Accent>('indigo')
  const [systemDark, setSystemDark] = useState(false)
  // DOM writes wait for this so defaults never overwrite what ThemeScript applied.
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const t = safeGet(THEME_KEY)
    const a = safeGet(ACCENT_KEY)
    const mq = window.matchMedia(DARK_QUERY)
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from browser-only storage */
    if (isThemePref(t)) setPrefState(t)
    if (isAccent(a)) setAccentState(a)
    setSystemDark(mq.matches)
    setHydrated(true)
    /* eslint-enable react-hooks/set-state-in-effect */
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const theme = resolveTheme(pref, systemDark)

  useEffect(() => {
    if (hydrated) document.documentElement.dataset.theme = theme
  }, [theme, hydrated])
  useEffect(() => {
    if (hydrated) document.documentElement.dataset.accent = accent
  }, [accent, hydrated])

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p)
    safeSet(THEME_KEY, p)
  }, [])
  const setAccent = useCallback((a: Accent) => {
    setAccentState(a)
    safeSet(ACCENT_KEY, a)
  }, [])
  const toggle = useCallback(() => setPref(theme === 'dark' ? 'light' : 'dark'), [theme, setPref])

  const value = useMemo(
    () => ({ pref, theme, accent, setPref, setAccent, toggle }),
    [pref, theme, accent, setPref, setAccent, toggle],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTheme must be used inside ThemeProvider')
  return v
}
