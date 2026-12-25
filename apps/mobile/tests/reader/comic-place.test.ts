import { comicOffset, comicY, pageHeight, pageStep, spotAt } from '@/reader/comic-place'

const W = 390
const pages = [{ width: 800, height: 1200 }, { width: 800, height: 12_000 }, { width: 1000, height: 700 }, { width: 720, height: 1024 }]
const heights = pages.map((page) => (W * page.height) / page.width)
const total = heights.reduce((sum, height) => sum + height, 0)

it('comicOffset và comicY ngược nhau, có và không có khoảng cách trang', () => {
  expect(comicY(pages, W, 0, 1)).toBeCloseTo(total)
  expect(comicY(pages, W, 8, 1)).toBeCloseTo(total + 4 * 8)
  for (const gap of [0, 8]) {
    for (const y of [0, 1, 500, 585, 6000, 6435, total - 1]) expect(comicY(pages, W, gap, comicOffset(pages, W, gap, y))).toBeCloseTo(y)
    for (const offset of [0, 0.01, 0.37, 0.5, 0.99, 1]) expect(comicOffset(pages, W, gap, comicY(pages, W, gap, offset))).toBeCloseTo(offset)
  }
  // Above the first page and below the last one.
  expect([-50, total + 50].map((y) => comicOffset(pages, W, 0, y))).toEqual([0, 1])
  expect([-1, 2, NaN].map((offset) => comicY(pages, W, 0, offset))).toEqual([0, comicY(pages, W, 0, 1), 0])
})

it('trang thiếu kích thước cao như một trang 2:3; chương không có trang nào không chia cho 0', () => {
  for (const size of [{ width: 0, height: 0 }, { width: 800, height: 0 }, { width: 0, height: 1200 }]) expect(pageHeight(size, W)).toBe(585)
  expect(comicOffset([{ width: 0, height: 0 }, { width: 0, height: 0 }], W, 0, 585)).toBe(0.5)
  expect(comicOffset([], W, 8, 100)).toBe(0)
  expect(comicY([], W, 8, 0.5)).toBe(0)
  expect(spotAt([], W, 8, 0.5)).toEqual({ index: 0, frac: 0 })
})

it('chỗ cuộn đã lưu đổi ra trang ở mép trên; phần làm tròn không lùi một trang', () => {
  // Seven equal pages begin at 0.142…, 0.285…, and so on: what is saved is 0.14, 0.29.
  const seven = Array.from({ length: 7 }, () => ({ width: 800, height: 1200 }))
  for (const gap of [0, 8]) {
    seven.forEach((_, index) => {
      const saved = Math.round(comicOffset(seven, W, gap, index * (585 + gap)) * 100) / 100
      expect(spotAt(seven, W, gap, saved)).toEqual({ index, frac: 0 })
    })
  }
  const inside = spotAt(seven, W, 0, 0.5)
  expect(inside.index).toBe(3)
  expect(inside.frac).toBeCloseTo(0.5)
  // The end of the chapter is the end of its last page.
  expect(spotAt(seven, W, 0, 1)).toEqual({ index: 6, frac: 1 })
  // Two hundred pages: two of them begin at the same rounded share, and the nearer one is meant.
  const many = Array.from({ length: 200 }, () => ({ width: 800, height: 1200 }))
  expect(spotAt(many, W, 0, 0.5)).toEqual({ index: 100, frac: 0 })
})

it('lật từ trang này sang trang bên cạnh, hoặc sang chương bên cạnh', () => {
  expect([pageStep(1, 3, 1), pageStep(2, 3, 1), pageStep(3, 3, 1)]).toEqual([2, 3, 'next'])
  expect([pageStep(3, 3, -1), pageStep(2, 3, -1), pageStep(1, 3, -1)]).toEqual([2, 1, 'prev'])
  expect([pageStep(1, 0, 1), pageStep(1, 0, -1)]).toEqual(['next', 'prev'])
})
