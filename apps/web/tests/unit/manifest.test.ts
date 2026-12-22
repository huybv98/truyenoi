// @vitest-environment node
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import manifest from '@/app/manifest'

const size = async (file: string) => {
  const m = await sharp(file).metadata()
  return `${m.width}x${m.height}`
}

it('manifest: tên, standalone, màu nền theme sáng, icon 192, 512 và maskable có thật', async () => {
  const m = manifest()
  expect(m).toMatchObject({ name: 'Truyện Ơi', short_name: 'Truyện Ơi', start_url: '/', scope: '/', display: 'standalone', lang: 'vi' })
  const bg = /:root\s*\{[^}]*?--bg:\s*(#[0-9a-fA-F]{6})/.exec(readFileSync('src/app/globals.css', 'utf8'))?.[1]
  expect(bg).toBeDefined()
  expect(m.theme_color).toBe(bg)
  expect(m.background_color).toBe(bg)
  const icons = m.icons ?? []
  expect(icons.map((i) => [i.sizes, i.purpose ?? 'any'])).toEqual([['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']])
  for (const i of icons) {
    expect(i.type).toBe('image/png')
    expect(await size(`public${i.src}`)).toBe(i.sizes)
  }
  expect(await size('src/app/apple-icon.png')).toBe('180x180')
})

it('service worker chỉ để cài: không chặn request, không dùng cache', () => {
  const sw = readFileSync('public/sw.js', 'utf8')
  expect(sw).not.toMatch(/['"]fetch['"]|caches\./)
  expect(sw).toMatch(/addEventListener\('install'/)
})
