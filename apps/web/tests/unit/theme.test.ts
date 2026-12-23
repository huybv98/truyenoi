import { afterEach, expect, it, vi } from 'vitest'
import { ACCENTS, contrastRatio, resolveTheme } from '@truyenoi/api/theme'
import { safeGet } from '@/lib/storage'

afterEach(() => vi.restoreAllMocks())

it('system theo máy', () => { expect(resolveTheme('system', true)).toBe('dark'); expect(resolveTheme('system', false)).toBe('light') })
it('chọn tay thắng', () => { expect(resolveTheme('light', true)).toBe('light') })
it.each(['indigo', 'emerald', 'amber'] as const)('nút chữ trắng trên %s đạt 4.5:1', a => {
  expect(contrastRatio('#ffffff', ACCENTS[a].acb)).toBeGreaterThanOrEqual(4.5)
})
it('giá trị màu đúng spec', () => {
  expect(ACCENTS.indigo.acDark).toBe('#a5b4fc')
  expect(ACCENTS.emerald.acb).toBe('#047857')
  expect(ACCENTS.amber.acsDark).toBe('#3a1a0b')
})
it('safeGet không ném lỗi khi localStorage hỏng', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
  expect(safeGet('truyen-theme')).toBeNull()
})
