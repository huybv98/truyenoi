import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : []))

// md:min-h-8 and friends are fine for a mouse but drop below 44px on touch tablets (>= 768px, coarse pointer).
it('mọi kích thước nhỏ từ md trở lên có bản pointer-coarse 44px', () => {
  const small = /\bmd:(min-h|h|size|min-w)-(0|7|8|9|10)\b/g
  const bad: string[] = []
  for (const f of walk('src')) {
    const src = readFileSync(f, 'utf8')
    for (const m of src.matchAll(small)) {
      const util = m[1]
      if (!new RegExp(`md:pointer-coarse:${util}-11\\b`).test(src.slice(Math.max(0, m.index - 200), m.index + 200))) bad.push(`${f}: ${m[0]}`)
    }
  }
  expect(bad).toEqual([])
})

// The reading tool rail is web-only (md and up) with no md: prefix, so the generic check above cannot see it.
it('nút thanh công cụ đọc đủ 44px khi chạm', () => {
  const src = readFileSync('src/components/reader/ToolRail.tsx', 'utf8')
  expect(src).toMatch(/\bsize-10\b[^'"]*\bpointer-coarse:size-11\b/)
})

// The "Khám phá" mega menu opens on hover or focus, also on a touch laptop; its list and genre links are short text rows.
it('mục trong menu Khám phá đủ 44px khi chạm', () => {
  const src = readFileSync('src/components/shell/MegaMenu.tsx', 'utf8')
  expect(src).toMatch(/const item = '[^']*\bpointer-coarse:min-h-11\b/)
})
