import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []))

// Spec C 6.3–6.5, 9: radii, type sizes and colours come from theme tokens.
const RULES: [string, RegExp][] = [
  ['bo góc viết tay', /rounded-\[[^\]]*\]/g],
  ['cỡ chữ viết tay', /text-\[\d+(\.\d+)?px\]/g],
  ['mã màu viết tay', /#[0-9a-fA-F]{6}\b/g],
]
// The accent palette (theme.ts) is data for the picker swatches; reader backgrounds are their own palette (spec 6.7).
const ALLOW_HEX = /packages[\\/]api[\\/]src[\\/](reader-settings|theme)\.ts$/

it('không còn bo góc, cỡ chữ, mã màu viết tay trong src và packages/api', () => {
  const bad: string[] = []
  for (const f of [...walk('src'), ...walk('../../packages/api/src')]) {
    const src = readFileSync(f, 'utf8')
    for (const [name, re] of RULES) {
      if (name === 'mã màu viết tay' && ALLOW_HEX.test(f)) continue
      for (const m of src.matchAll(re)) bad.push(`${f}: ${name} ${m[0]}`)
    }
  }
  expect(bad).toEqual([])
})
