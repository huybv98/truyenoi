import { activeFilters } from '../src/story-filters'
import { toSearchParams } from '../src/story-query'
import type { StoryQuery } from '../src/types'

const GENRES = [{ slug: 'tien-hiep', name: 'Tiên hiệp' }]
const labels = (q: StoryQuery) => activeFilters(q, GENRES).map((f) => f.label)

it('nhãn và thứ tự của các bộ lọc đang bật; thể loại lạ hiện slug', () => {
  expect(labels({
    author: 'Lăng Vân', tag: 'trong-sinh', minChapters: 100, genres: ['tien-hiep', 'moi'], editorPick: true, translated: true, status: 'completed', type: 'comic',
  })).toEqual(['Truyện tranh', 'Hoàn thành', 'Truyện dịch', 'BTV đề cử', 'Tiên hiệp', 'moi', 'Trên 100 chương', '#trong-sinh', 'Tác giả: Lăng Vân'])
  expect([labels({ type: 'text' }), labels({ type: 'audio' }), labels({ status: 'ongoing' })]).toEqual([['Tiểu thuyết'], ['Audio'], ['Đang ra']])
})

it('khoảng chương: mốc có sẵn thì "Trên n", còn lại là khoảng', () => {
  expect(labels({ minChapters: 1000 })).toEqual(['Trên 1000 chương'])
  expect(labels({ minChapters: 70 })).toEqual(['70 – ∞ chương'])
  expect(labels({ maxChapters: 50 })).toEqual(['0 – 50 chương'])
  expect(labels({ minChapters: 100, maxChapters: 500 })).toEqual(['100 – 500 chương'])
})

it('bỏ một bộ lọc giữ nguyên các bộ lọc khác và từ khóa', () => {
  const q: StoryQuery = { q: 'kiem', type: 'comic', genres: ['tien-hiep', 'moi'], minChapters: 10, maxChapters: 50 }
  expect(activeFilters(q, GENRES).map((f) => toSearchParams(f.clear(q)).toString())).toEqual([
    'q=kiem&genres=tien-hiep%2Cmoi&minChapters=10&maxChapters=50',
    'q=kiem&type=comic&genres=moi&minChapters=10&maxChapters=50',
    'q=kiem&type=comic&genres=tien-hiep&minChapters=10&maxChapters=50',
    'q=kiem&type=comic&genres=tien-hiep%2Cmoi',
  ])
})

// `Required`: a new field of StoryQuery does not compile here until it has a value, and then needs a chip or a place in `noChip`.
it('mọi trường lọc của StoryQuery đều có chip, và bỏ chip là hết lọc', () => {
  const every: Required<StoryQuery> = {
    q: 'kiem', type: 'comic', status: 'ongoing', genres: ['tien-hiep'], sort: 'views', period: 'week', minChapters: 10, maxChapters: 50,
    author: 'Lăng Vân', translated: true, editorPick: true, page: 2, pageSize: 24, tag: 'trong-sinh',
  }
  const noChip = ['q', 'sort', 'period', 'page', 'pageSize']
  for (const [key, value] of Object.entries(every)) {
    const q: StoryQuery = { [key]: value }
    const chips = activeFilters(q, GENRES)
    expect([key, chips.length]).toEqual([key, noChip.includes(key) ? 0 : 1])
    for (const chip of chips) expect([key, toSearchParams(chip.clear(q)).toString()]).toEqual([key, ''])
  }
})
