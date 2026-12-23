import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { PRESETS } from '@truyenoi/api/story-query'
import { getHomeFeed } from '@/server/services/home'
import { queryStories } from '@/server/services/stories'

beforeEach(resetMockState)

it('hero có bannerUrl mà không tra từng truyện một', async () => {
  const find = vi.spyOn(getRepo(), 'findStoryById')
  const feed = await getHomeFeed(null)
  expect(feed.hero).toHaveLength(5)
  expect(feed.hero.some((s) => s.bannerUrl)).toBe(true)
  expect(find).not.toHaveBeenCalled()
})
it('băng chuyền: truyện BTV đề cử có banner đứng trước, rồi tới truyện hot, không trùng', async () => {
  const repo = getRepo()
  const hot = (await queryStories({ ...PRESETS.hot.query, pageSize: 5 })).items.map((s) => s.slug)
  // Two picks only, so the rest of the five comes from the hot list as before.
  for (const s of (await repo.queryAdminStories({ page: 1, pageSize: 200 })).rows) if (s.editorPick) await repo.updateStory(s.id, { editorPick: false })
  await repo.updateStory('hai-tac-id', { editorPick: true })
  await repo.updateStory('kiem-tam-id', { editorPick: true })
  // A pick without a banner has nothing to show in the carousel.
  await repo.updateStory('mua-ha-id', { editorPick: true, bannerKey: null })
  const hero = (await getHomeFeed(null)).hero
  expect(hero).toHaveLength(5)
  expect(hero.slice(0, 2).map((s) => s.slug).sort()).toEqual(['hai-tac-bien-suong', 'kiem-tam-van-dao'])
  expect(hero.every((s, i) => i < 2 || hot.includes(s.slug))).toBe(true)
  expect(new Set(hero.map((s) => s.slug)).size).toBe(5)
})
