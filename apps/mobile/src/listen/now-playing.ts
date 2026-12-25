import { queryOptions } from '@tanstack/react-query'
import { chapterAudioWithNavSchema } from '@truyenoi/api/schemas'
import type { ChapterAudio, ChapterAudioWithNav } from '@truyenoi/api/types'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

/** What the one player of the app plays. `total` counts the chapters of the story; audio has gaps, so only `prevN` and `nextN` say where it goes on. */
export interface NowPlaying {
  slug: string; storyTitle: string; coverUrl: string; total: number
  n: number; chapterTitle: string; audio: ChapterAudio; prevN: number | null; nextN: number | null
}

export const nowPlaying = ({ slug, storyTitle, coverUrl, total }: Pick<NowPlaying, 'slug' | 'storyTitle' | 'coverUrl' | 'total'>, { title, prevN, nextN, ...audio }: ChapterAudioWithNav): NowPlaying =>
  ({ slug, storyTitle, coverUrl, total, n: audio.n, chapterTitle: title, audio, prevN, nextN })

/** Shared by the listen screen and the player, so that a chapter which was queued is not asked for again when its screen opens. */
export const audioQuery = (slug: string, n: number) => queryOptions({
  queryKey: qk.audio(slug, n),
  // Not the chapter itself: loading that counts a read.
  queryFn: () => api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters/${n}/audio`, chapterAudioWithNavSchema),
  staleTime: 10 * 60_000,
})
