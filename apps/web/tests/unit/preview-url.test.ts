import { afterEach, expect, it, vi } from 'vitest'
import { previewUrl } from '@/server/preview-url'

vi.mock('@/server/env', () => ({ serverEnv: () => ({ mediaBaseUrl: 'https://media.example' }) }))
afterEach(() => vi.unstubAllEnvs())

it('chế độ giả trả nguyên khóa', () => {
  vi.stubEnv('MOCK', '1')
  expect(previewUrl('/mock/covers/a.svg')).toBe('/mock/covers/a.svg')
})
it('backend ghép MEDIA_BASE_URL với khóa', () => {
  vi.stubEnv('MOCK', '0')
  expect(previewUrl('cover/a.webp')).toBe('https://media.example/cover/a.webp')
})
