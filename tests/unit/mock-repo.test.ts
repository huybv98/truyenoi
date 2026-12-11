import { mockDb } from '@/server/mock/data'
import { resetMockState, seedChapters } from '@/server/mock/repo'

beforeEach(resetMockState)

it('truyện audio dưới 3 chương vẫn có audio ở mọi chương', () => {
  const s = mockDb.stories.find((x) => x.slug === 'quan-tro-cuoi-duong')!
  const [c] = seedChapters({ ...s, id: 'ngan-id', slug: 'ngan', chapterCount: 1, hasAudio: true, coverKey: s.coverUrl })
  expect(c.audio).not.toBeNull()
})
