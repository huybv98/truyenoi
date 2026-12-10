import type { HomeFeed, StorySummary } from '@/lib/api/types'
import { PRESETS } from '@/lib/story-query'
import { getRepo } from '@/server/repo'
import { queryStories } from './stories'
import { toSummary } from './shared'

export async function getHomeFeed(viewerId: string | null): Promise<HomeFeed & { continueReading: { story: StorySummary; readChapter: number }[] }> {
  const repo = getRepo()
  const list = async (key: keyof typeof PRESETS, pageSize: number) => (await queryStories({ ...PRESETS[key].query, pageSize })).items
  const recent = await repo.listRecentComments(10)
  const recentComments = []
  for (const c of recent) {
    const s = await repo.findStoryById(c.storyId)
    if (s) recentComments.push({ id: c.id, userName: c.user.name, body: c.body, createdAt: c.createdAt, story: { slug: s.slug, title: s.title, coverUrl: s.coverUrl }, chapterN: c.chapterN })
  }
  const continueReading: { story: StorySummary; readChapter: number }[] = []
  if (viewerId) {
    const rows = (await repo.listProgress(viewerId)).filter((p) => p.progress.read !== null && p.progress.lastReadAt !== null)
    rows.sort((a, b) => b.progress.lastReadAt!.localeCompare(a.progress.lastReadAt!))
    for (const p of rows) {
      const s = await repo.findStoryById(p.storyId)
      if (s) continueReading.push({ story: toSummary(s), readChapter: p.progress.read! })
    }
  }
  const hero = await Promise.all((await list('hot', 5)).map(async (s) => ({ ...s, bannerUrl: (await repo.findStoryById(s.id))?.bannerUrl ?? null })))
  return {
    hero, editorPicks: await list('btv', 50), updated: await list('updated', 12), recentComments,
    newNovels: await list('novelNew', 12), newComics: await list('comicNew', 12), newAudio: await list('audioNew', 12), continueReading,
  }
}
