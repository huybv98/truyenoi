import { describe, expect, it } from 'vitest'
import { pageLabel, pageProgressText, pageText, placeShare, progressText } from '../src/reader'

describe('luật chung của trình đọc', () => {
  it('chỗ đọc là phần 0–1 với hai chữ số, ngoài khoảng thì về đầu hoặc cuối', () => {
    expect([0.376, 0.374, -0.2, 1.4, 0, 1].map(placeShare)).toEqual([0.38, 0.37, 0, 1, 0, 1])
  })
  it('chữ tiến độ như trên web', () => {
    expect(progressText(3, 8)).toBe('Chương 3/8 · 38%')
    expect(progressText(8, 8)).toBe('Chương 8/8 · 100%')
  })
  it('chữ của trang tranh', () => {
    expect(pageText(2, 14)).toBe('Trang 2 / 14')
    expect(pageProgressText(2, 14, 3, 8)).toBe('Trang 2 / 14 · Chương 3/8')
    expect(pageLabel(3, 2)).toBe('Chương 3, trang 2')
  })
})
