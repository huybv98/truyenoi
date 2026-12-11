import type { ChapterRow, StoryRow } from '@/server/repo'

// Rough mock sizes so quota bars and the storage panel have plausible numbers.
const COVER_BYTES = 200_000
const PAGE_BYTES = 120_000
// Seeded comic chapters carry no page list; the mock repo serves this many generated pages.
const SEEDED_PAGES = 8

export function storyBytes(story: StoryRow, chapters: ChapterRow[]): { image: number; audio: number } {
  let image = COVER_BYTES
  let audio = 0
  for (const c of chapters) {
    audio += c.audio?.sizeBytes ?? 0
    if (story.type === 'comic') image += (c.pageKeys?.length ?? SEEDED_PAGES) * PAGE_BYTES
  }
  return { image, audio }
}
