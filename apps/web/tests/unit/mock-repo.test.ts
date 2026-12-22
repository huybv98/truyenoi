import { mockDb } from '@/server/mock/data'
import { mockRepo, resetMockState, seedChapters } from '@/server/mock/repo'

beforeEach(resetMockState)

it('truyện audio dưới 3 chương vẫn có audio ở mọi chương', () => {
  const s = mockDb.stories.find((x) => x.slug === 'quan-tro-cuoi-duong')!
  const [c] = seedChapters({ ...s, id: 'ngan-id', slug: 'ngan', chapterCount: 1, hasAudio: true, coverKey: s.coverUrl })
  expect(c.audio).not.toBeNull()
})

it('followers chỉ đổi khi trạng thái theo dõi đổi', async () => {
  const followers = async () => (await mockRepo.findStoryById('hai-tac-id'))!.followers
  const before = await followers()
  await mockRepo.setFollowing('u-khac', 'hai-tac-id', false)
  expect(await followers()).toBe(before)
  await mockRepo.setFollowing('u-khac', 'hai-tac-id', true)
  await mockRepo.setFollowing('u-khac', 'hai-tac-id', true)
  expect(await followers()).toBe(before + 1)
})
