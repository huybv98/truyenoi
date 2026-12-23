import type { HomeFeed, StorySummary } from '@truyenoi/api/types'
import { PRESETS } from '@truyenoi/api/story-query'
import { getRepo } from '@/server/repo'
import { queryStories } from './stories'
import { isListed, toSummary } from './shared'

// "Đọc tiếp" keeps 18+ stories the viewer read (their own choice); every other section follows showAdult.
export async function getHomeFeed(viewerId: string | null, showAdult = false): Promise<HomeFeed & { continueReading: { story: StorySummary; readChapter: number }[] }> {
  const repo = getRepo()
  const list = async (key: keyof typeof PRESETS, pageSize: number) => (await queryStories({ ...PRESETS[key].query, pageSize }, showAdult)).items
  const recent = await repo.listRecentComments(10, showAdult, viewerId)
  const progress = viewerId ? (await repo.listProgress(viewerId)).filter((p) => p.progress.read !== null && p.progress.lastReadAt !== null) : []
  const hot = await list('hot', 5)
  const editorPicks = await list('btv', 50)
  // One lookup instead of a findStoryById per hero, comment and progress row.
  const byId = new Map((await repo.findStoriesByIds([...recent.map((c) => c.storyId), ...progress.map((p) => p.storyId), ...hot.map((s) => s.id), ...editorPicks.map((s) => s.id)])).map((s) => [s.id, s]))
  const recentComments = []
  for (const c of recent) {
    const s = byId.get(c.storyId)
    if (s) recentComments.push({ id: c.id, userName: c.user.name, body: c.body, createdAt: c.createdAt, story: { slug: s.slug, title: s.title, coverUrl: s.coverUrl }, chapterN: c.chapterN })
  }
  const continueReading: { story: StorySummary; readChapter: number }[] = []
  progress.sort((a, b) => b.progress.lastReadAt!.localeCompare(a.progress.lastReadAt!))
  for (const p of progress) {
    const s = byId.get(p.storyId)
    if (s && isListed(s)) continueReading.push({ story: toSummary(s), readChapter: p.progress.read! })
  }
  // Carousel: editor picks that have a banner first (an admin chose both), then the hot stories as before; five in all.
  const withBanner = (s: StorySummary) => ({ ...s, bannerUrl: byId.get(s.id)?.bannerUrl ?? null })
  const picked = editorPicks.map(withBanner).filter((s) => s.bannerUrl)
  const hero = [...picked, ...hot.filter((s) => !picked.some((p) => p.id === s.id)).map(withBanner)].slice(0, 5)
  return {
    hero, editorPicks, updated: await list('updated', 12), recentComments,
    newNovels: await list('novelNew', 12), newComics: await list('comicNew', 12), newAudio: await list('audioNew', 12), continueReading,
  }
}
