import type { ChapterRow, StoryRow } from '@/server/repo'
import { chapterTitle } from './data'
import { st } from './state'

const SAMPLE_AUDIO = { url: '/mock/audio/sample.wav', durationSec: 60, sizeBytes: 480044 }

export function seedChapters(story: StoryRow): ChapterRow[] {
  const end = Date.parse(story.updatedAt)
  const step = (end - Date.parse(story.createdAt)) / Math.max(story.chapterCount, 1)
  return Array.from({ length: story.chapterCount }, (_, i) => {
    const n = i + 1
    const at = new Date(end - (story.chapterCount - n) * step).toISOString()
    // Audio stories narrate chapters whose n % 3 is not 1 (gaps exercise prev/next skipping; e2e opens ch 305).
    // Stories under 3 chapters are narrated throughout so a short audio story is never silent.
    const audio = story.hasAudio && (story.chapterCount < 3 || n % 3 !== 1) ? { n, ...SAMPLE_AUDIO, narrator: story.author.name } : null
    return { id: `${story.id}:${n}`, storyId: story.id, n, title: chapterTitle(n), status: 'published' as const, updatedAt: at, publishedAt: at, scheduledAt: null, audio, audioKey: audio?.url ?? null }
  })
}

export function chaptersOf(storyId: string): ChapterRow[] {
  let list = st().chapters.get(storyId)
  if (!list) {
    const story = st().stories.find((s) => s.id === storyId)
    list = story ? seedChapters(story) : []
    st().chapters.set(storyId, list)
  }
  return list
}

// Mock chapter ids are `${storyId}:${n}`, so the story's list is found without a scan.
export const chapterRow = (id: string) => chaptersOf(id.slice(0, id.lastIndexOf(':'))).find((c) => c.id === id)
