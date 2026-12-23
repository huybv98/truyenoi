import { genreTone } from '../src/genre-tone'
import { slugify } from '../src/text'

const FIXED: [string, number][] = [['Tiên hiệp', 1], ['Huyền huyễn', 6], ['Kiếm hiệp', 5], ['Ngôn tình', 2], ['Đô thị', 5], ['Học đường', 4],
  ['Hành động', 3], ['Phiêu lưu', 4], ['Kỳ ảo', 6], ['Kinh dị', 3], ['Trinh thám', 6], ['Hài hước', 4], ['Đời thường', 1]]

it.each(FIXED)('%s ra tông %i', (name, tone) => expect(genreTone(slugify(name))).toBe(tone))

it('slug lạ ra tông 1–6 và luôn như nhau', () => {
  const t = genreTone('vo-hiep-moi')
  expect(t).toBeGreaterThanOrEqual(1)
  expect(t).toBeLessThanOrEqual(6)
  expect(genreTone('vo-hiep-moi')).toBe(t)
})
