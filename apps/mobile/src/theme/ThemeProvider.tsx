import { ACCENT_KEY, THEME_KEY, isAccent, isThemePref, resolveTheme, type Accent, type ThemePref } from '@truyenoi/api/theme'
import * as SystemUI from 'expo-system-ui'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Appearance, useColorScheme } from 'react-native'
import { kv } from '@/api/storage'
import { palette, shadows, type Palette, type Shadow } from './tokens'

type Theme = {
  c: Palette
  dark: boolean
  shadow: Shadow
  pref: ThemePref
  accent: Accent
  setPref(p: ThemePref): void
  setAccent(a: Accent): void
}

const ThemeContext = createContext<Theme | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, savePref] = useState<ThemePref>(() => {
    const saved = kv.get(THEME_KEY)
    return isThemePref(saved) ? saved : 'system'
  })
  const [accent, saveAccent] = useState<Accent>(() => {
    const saved = kv.get(ACCENT_KEY)
    return isAccent(saved) ? saved : 'indigo'
  })
  const theme = resolveTheme(pref, useColorScheme() === 'dark')

  // What the app does not draw itself follows the choice too: native dialogs, navigation bar buttons, the iOS keyboard.
  useEffect(() => Appearance.setColorScheme(pref === 'system' ? 'auto' : pref), [pref])

  const value = useMemo<Theme>(() => ({
    c: palette(theme, accent),
    dark: theme === 'dark',
    shadow: shadows(theme, accent),
    pref,
    accent,
    setPref: (p) => { savePref(p); kv.set(THEME_KEY, p) },
    setAccent: (a) => { saveAccent(a); kv.set(ACCENT_KEY, a) },
  }), [theme, accent, pref])

  // The window behind every screen, seen while the keyboard slides or a screen changes.
  const { bg } = value.c
  useEffect(() => void SystemUI.setBackgroundColorAsync(bg), [bg])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext)
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider')
  return theme
}
