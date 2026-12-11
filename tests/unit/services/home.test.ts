import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { getHomeFeed } from '@/server/services/home'

beforeEach(resetMockState)

it('hero có bannerUrl mà không tra từng truyện một', async () => {
  const find = vi.spyOn(getRepo(), 'findStoryById')
  const feed = await getHomeFeed(null)
  expect(feed.hero).toHaveLength(5)
  expect(feed.hero.some((s) => s.bannerUrl)).toBe(true)
  expect(find).not.toHaveBeenCalled()
})
