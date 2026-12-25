import { ACCENTS, type Accent } from '@truyenoi/api/theme'
import config from '../../app.config'
import { FONT, FONT_SIZE, RADIUS, TOKENS, palette, shadows } from '@/theme/tokens'

// No @types/node here: with it, app code that runs on Hermes could use Node's globals and still pass typecheck.
declare const __dirname: string
const { existsSync, readFileSync } = jest.requireActual<{
  existsSync(path: string): boolean
  readFileSync(path: string, encoding: 'utf8'): string
}>('node:fs')

const css = readFileSync(`${__dirname}/../../../web/src/app/globals.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Custom properties of every top-level block with exactly this selector, later blocks winning as in CSS. */
function vars(selector: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, sel, body] of css.matchAll(/^([^\s{};][^{};]*?)\s*\{([^{}]*)\}/gm)) {
    if (sel.trim() !== selector) continue
    for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[name] = value.trim()
  }
  return out
}

const LIGHT = vars(':root')
const DARK = { ...LIGHT, ...vars('[data-theme="dark"]') }
const COLOUR = /^(#|(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(|(white|black|transparent)$)/
const LEFT_OUT = /^(sidebar|ux|sh)-/

/** What the app must have: every literal colour, plus --line, which is an alias in dark mode. */
function colours(all: Record<string, string>) {
  return Object.fromEntries(Object.entries(all)
    .filter(([name, value]) => name === 'line' || (COLOUR.test(value) && !LEFT_OUT.test(name)))
    .map(([name, value]) => [name, value === 'var(--bd)' ? all.bd : value]))
}

it('mọi token khớp globals.css ở :root và .dark', () => {
  expect(Object.keys(colours(LIGHT)).length).toBeGreaterThan(20)
  expect(TOKENS.light).toEqual(colours(LIGHT))
  expect(TOKENS.dark).toEqual(colours(DARK))
})

it('đủ 3 màu nhấn ở cả sáng và tối, khớp globals.css', () => {
  const accents = Object.keys(ACCENTS) as Accent[]
  expect(accents).toHaveLength(3)
  for (const accent of accents) {
    const light = { ...LIGHT, ...vars(`[data-accent="${accent}"]`) }
    const dark = { ...DARK, ...vars(`[data-accent="${accent}"]`), ...vars(`[data-theme="dark"][data-accent="${accent}"]`) }
    expect(palette('light', accent)).toEqual(colours(light))
    expect(palette('dark', accent)).toEqual(colours(dark))
  }
})

it('bóng khớp globals.css; bóng của nút theo màu nhấn', () => {
  for (const [theme, all] of [['light', LIGHT], ['dark', DARK]] as const) {
    const shadow = shadows(theme, 'emerald')
    expect(shadow(1)).toEqual({ boxShadow: all['sh-1'] })
    expect(shadow(2)).toEqual({ boxShadow: all['sh-2'] })
    expect(shadow(3)).toEqual({ boxShadow: all['sh-3'] })
    // React Native has no color-mix(): 70% of a colour over transparent is that colour with alpha b3.
    const mix = 'color-mix(in oklch, var(--acb) 70%, transparent)'
    expect(all['sh-btn']).toContain(mix)
    expect(shadow('btn')).toEqual({ boxShadow: all['sh-btn'].replace(mix, `${ACCENTS.emerald.acb}b3`) })
  }
})

it('bo góc và cỡ chữ khớp @theme của globals.css', () => {
  const theme = vars('@theme inline')
  const px = (value: string) => parseFloat(value) * (value.endsWith('rem') ? 16 : 1)
  const radii = Object.entries(theme).flatMap(([name, value]) => name.startsWith('radius-') ? [[name.slice(7), px(value)]] : [])
  expect(RADIUS).toEqual(Object.fromEntries(radii))

  const sizes = Object.keys(theme).filter((name) => /^text-[\w]+$/.test(name)).map((name) => name.slice(5))
  expect(sizes).toEqual(expect.arrayContaining(['2xs', 'body', '3xl']))
  for (const size of sizes) {
    expect(FONT_SIZE).toHaveProperty(size, { fontSize: px(theme[`text-${size}`]), lineHeight: px(theme[`text-${size}--line-height`]) })
  }
})

it('phông đóng gói trong app đúng tên, đủ độ đậm như web và có chữ nghiêng cho trình đọc, ở cả Android và iOS', () => {
  type Fonts = {
    android: { fonts: { fontFamily: string; fontDefinitions: { path: string; weight: number; style?: string }[] }[] }
    ios: { fonts: string[] }
  }
  const plugin = config.plugins?.find((p) => Array.isArray(p) && p[0] === 'expo-font')
  const { android, ios } = (plugin as unknown as [string, Fonts])[1]
  const weights = Object.fromEntries(android.fonts.map((f) => [f.fontFamily, f.fontDefinitions.map((d) => `${d.weight}${d.style === 'italic' ? 'i' : ''}`)]))
  // iOS does not slant a font that has no italic file.
  expect(weights).toEqual({ [FONT.ui]: ['400', '500', '600', '700', '800', '400i', '700i'], [FONT.read]: ['400', '600', '700', '400i', '700i'] })

  const files = android.fonts.flatMap((f) => f.fontDefinitions)
  expect(ios.fonts).toEqual(files.map((f) => f.path))
  for (const { path, weight, style } of files) {
    expect(path).toContain(`${weight}`)
    expect(path.includes('Italic')).toBe(style === 'italic')
    expect(existsSync(`${__dirname}/../../${path}`)).toBe(true)
  }
})
