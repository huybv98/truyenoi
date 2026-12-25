export type ThemePref = 'light' | 'dark' | 'system'
export type Accent = 'indigo' | 'emerald' | 'amber'

export const THEME_PREFS: readonly ThemePref[] = ['light', 'dark', 'system']
export const THEME_CHOICES: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo hệ thống' },
]
// Light theme page background (--bg in globals.css :root), for places CSS variables cannot reach: the web app manifest.
export const LIGHT_BG = '#f5f6fb'
export const THEME_KEY = 'truyen-theme'
export const ACCENT_KEY = 'truyen-accent'

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
}

export const ACCENTS: Record<
  Accent,
  { label: string; acb: string; acLight: string; acDark: string; acsLight: string; acsDark: string }
> = {
  indigo: { label: 'Chàm', acb: '#4f46e5', acLight: '#4f46e5', acDark: '#a5b4fc', acsLight: '#eef0ff', acsDark: '#23214f' },
  emerald: { label: 'Xanh ngọc', acb: '#047857', acLight: '#047857', acDark: '#34d399', acsLight: '#e6f6ef', acsDark: '#0b2e24' },
  amber: { label: 'Cam đất', acb: '#c2410c', acLight: '#c2410c', acDark: '#fb923c', acsLight: '#fff0e5', acsDark: '#3a1a0b' },
}

export function isThemePref(v: unknown): v is ThemePref {
  return typeof v === 'string' && (THEME_PREFS as readonly string[]).includes(v)
}
export function isAccent(v: unknown): v is Accent {
  return typeof v === 'string' && Object.hasOwn(ACCENTS, v)
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(hexA: string, hexB: string): number {
  const [a, b] = [luminance(hexA), luminance(hexB)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}
