import type { UploadKind } from '@truyenoi/api/types'
import type { ChapterRow, StoryRow } from '@/server/repo'

// Rough mock sizes so quota bars and the storage panel have plausible numbers; audio is the sample WAV every mock chapter plays.
export const MOCK_FILE_BYTES: Record<UploadKind, number> = { cover: 200_000, page: 120_000, audio: 480_044, banner: 150_000, avatar: 20_000 }
// Seeded comic chapters carry no page list; the mock repo serves this many generated pages.
const SEEDED_PAGES = 8

export function storyBytes(story: StoryRow, chapters: ChapterRow[]): { image: number; audio: number } {
  let image = MOCK_FILE_BYTES.cover
  let audio = 0
  for (const c of chapters) {
    audio += c.audio?.sizeBytes ?? 0
    if (story.type === 'comic') image += (c.pages?.length ?? SEEDED_PAGES) * MOCK_FILE_BYTES.page
  }
  return { image, audio }
}
