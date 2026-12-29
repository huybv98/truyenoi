import { ACCENTS, type Accent } from '@truyenoi/api/theme'
import type { ViewStyle } from 'react-native'

// Values of apps/web/src/app/globals.css; tests/theme/tokens.test.ts compares them. The only file with colour codes.
const light = {
  bg: '#f5f6fb',
  sf: '#ffffff',
  sf2: '#eef0f7',
  fg: '#0f1222',
  mu: '#5d6178',
  bd: '#e6e8f2',
  acb: ACCENTS.indigo.acb,
  ac: ACCENTS.indigo.acLight,
  acs: ACCENTS.indigo.acsLight,
  brand: '#4f46e5',
  'brand-text': '#0f1222',
  adult: '#b42318',
  'adult-fg': '#ffffff',
  'primary-foreground': '#ffffff',
  destructive: '#dc2626',
  'g1-bg': '#e0f5ee', 'g1-fg': '#0a7457',
  'g2-bg': '#fde7f1', 'g2-fg': '#b4236a',
  'g3-bg': '#fdecea', 'g3-fg': '#b42318',
  'g4-bg': '#fef3e2', 'g4-fg': '#985606',
  'g5-bg': '#e3f1fd', 'g5-fg': '#1a62a3',
  'g6-bg': '#f1eafe', 'g6-fg': '#6d3fc0',
  /** Border of raised blocks: only dark mode shows it, light mode has the shadow. */
  line: 'transparent',
}

export type Palette = Record<keyof typeof light, string>
type Theme = 'light' | 'dark'

export const TOKENS: Record<Theme, Palette> = {
  light,
  dark: {
    ...light,
    bg: '#0b0c14',
    sf: '#161827',
    sf2: '#20233a',
    fg: '#eef0fb',
    mu: '#a0a5c0',
    bd: '#262a42',
    ac: ACCENTS.indigo.acDark,
    acs: ACCENTS.indigo.acsDark,
    brand: '#a5b4fc',
    'brand-text': '#eef0fb',
    adult: '#fca5a5',
    'adult-fg': '#3b1412',
    destructive: '#f87171',
    'g1-bg': '#0e2f26', 'g1-fg': '#6ee7b7',
    'g2-bg': '#3a1228', 'g2-fg': '#f9a8d4',
    'g3-bg': '#3b1412', 'g3-fg': '#fca5a5',
    'g4-bg': '#3a2608', 'g4-fg': '#fcd34d',
    'g5-bg': '#0e2740', 'g5-fg': '#93c5fd',
    'g6-bg': '#2a1b4a', 'g6-fg': '#c4b5fd',
    line: '#262a42',
  },
}

export function palette(theme: Theme, accent: Accent): Palette {
  const a = ACCENTS[accent]
  return { ...TOKENS[theme], acb: a.acb, ...(theme === 'dark' ? { ac: a.acDark, acs: a.acsDark } : { ac: a.acLight, acs: a.acsLight }) }
}

const SHADOWS = {
  light: {
    1: '0 2px 8px rgb(30 34 90 / .08)',
    2: '0 8px 18px -8px rgb(30 34 90 / .35)',
    3: '0 12px 30px -12px rgb(30 34 90 / .22)',
  },
  dark: { 1: 'none', 2: '0 8px 18px -10px rgb(0 0 0 / .9)', 3: 'none' },
}

export type Shadow = (level: 1 | 2 | 3 | 'btn') => ViewStyle

export function shadows(theme: Theme, accent: Accent): Shadow {
  return (level) => ({ boxShadow: level === 'btn' ? `0 6px 14px -6px ${ACCENTS[accent].acb}b3` : SHADOWS[theme][level] })
}

/** Google allows only its own colours for its button (developers.google.com/identity/branding-guidelines). */
export const GOOGLE = {
  light: { fill: '#FFFFFF', stroke: '#747775', text: '#1F1F1F' },
  dark: { fill: '#131314', stroke: '#8E918F', text: '#E3E3E3' },
}

/** Behind an open sheet, the same in both themes (web: bg-black/10). */
export const SCRIM = 'rgb(0 0 0 / .1)'

/** Behind the white words that lie over a page being read, whatever its colour (web: bg-black/70). */
export const HINT = 'rgb(0 0 0 / .7)'

export const RADIUS = { sm: 8, md: 12, lg: 14, xl: 16, '2xl': 20, '3xl': 24 } as const

/** Text styles, not numbers: a size always goes with its line height, as in Tailwind's text-* classes. */
export const FONT_SIZE = {
  '2xs': { fontSize: 11, lineHeight: 16 },
  xs: { fontSize: 12, lineHeight: 16 },
  body: { fontSize: 13, lineHeight: 20 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  '2xl': { fontSize: 24, lineHeight: 32 },
  '3xl': { fontSize: 28, lineHeight: 36 },
} as const

/** Font families embedded by app.config.ts: the interface, and the text reader. */
export const FONT = { ui: 'Be Vietnam Pro', read: 'Lora' } as const

/** Space between content and the screen edge. */
export const GUTTER = 16
