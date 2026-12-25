import { cumulative, fromOffset, toOffset } from '@/reader/text-place'

const long = (length: number) => 'a'.repeat(length)

it('text-place: đầu chương 0, cuối chương 1, đi về lệch dưới 0,001', () => {
  const cum = cumulative([long(300), long(20), long(900), long(60)])
  expect(toOffset(cum, 0, 0)).toBe(0)
  expect(toOffset(cum, 3, 1)).toBe(1)
  for (let offset = 0; offset <= 1; offset += 0.01) {
    const { index, frac } = fromOffset(cum, offset)
    expect(Math.abs(toOffset(cum, index, frac) - offset)).toBeLessThan(0.001)
  }
  // A long paragraph is more of the chapter than a short one: 340 + 60 of 1440 lie before the third, which weighs 940.
  expect(fromOffset(cum, 0.5)).toEqual({ index: 2, frac: 320 / 940 })
})

it('text-place: một đoạn, đoạn rỗng, 5.000 đoạn, offset ngoài 0–1 đều cho chỉ số hợp lệ', () => {
  const chapters = [[long(30_000)], [''], ['', '', ''], Array.from({ length: 5000 }, (_, i) => long(i % 40))]
  for (const paragraphs of chapters) {
    const cum = cumulative(paragraphs)
    for (const offset of [-1, 0, 0.004, 0.5, 0.999, 1, 7, NaN]) {
      const { index, frac } = fromOffset(cum, offset)
      expect(paragraphs[index]).toBeDefined()
      expect(frac).toBeGreaterThanOrEqual(0)
      expect(frac).toBeLessThanOrEqual(1)
    }
  }
  // Nothing to read at all: still a number, not NaN.
  expect(toOffset(cumulative([]), 0, 0)).toBe(0)
  expect(fromOffset(cumulative([]), 0.5)).toEqual({ index: 0, frac: 0 })
  // Around the top edge of a real screen: outside the list or the paragraph means its nearest end.
  expect(toOffset(cumulative(['a', 'b']), 1, 1.7)).toBe(1)
  expect(toOffset(cumulative(['a', 'b']), 0, -0.4)).toBe(0)
})
