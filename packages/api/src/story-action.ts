import type { ChapterListItem, ReadMode, StoryDetail } from './types'

// Mode only matters for text stories that have audio; everything else is plain reading.
// guestRead is the on-device reading position of a guest; only reading has one.
export const isListen = (mode: ReadMode, story: StoryDetail): boolean => mode === 'listen' && story.hasAudio && story.type === 'text'

/** The chapter this person has got to in the given mode, null when they have not begun. */
export const currentChapter = (mode: ReadMode, story: StoryDetail, guestRead: number | null = null): number | null =>
  (isListen(mode, story) ? story.viewer?.listenChapter : (story.viewer?.readChapter ?? guestRead)) ?? null

export function primaryAction(mode: ReadMode, story: StoryDetail, guestRead: number | null = null): { label: string; href: string } {
  const listen = isListen(mode, story)
  const n = currentChapter(mode, story, guestRead)
  const verb = listen ? 'Nghe' : 'Đọc'
  return {
    label: n ? `${verb} tiếp chương ${n}` : `${verb} từ đầu`,
    // ?tiep=1: the reader opens at the saved place inside the chapter; any other way in starts at its top.
    href: `/truyen/${story.slug}/${listen ? 'nghe' : 'chuong'}/${n ?? (listen ? story.firstAudioN : null) ?? 1}${n && !listen ? '?tiep=1' : ''}`,
  }
}

// Audio has gaps: a chapter without narration has no listen page (404), so it opens in the reader instead.
export const chapterHref = (mode: ReadMode, slug: string, c: Pick<ChapterListItem, 'n' | 'hasAudio'>): string =>
  `/truyen/${slug}/${mode === 'listen' && c.hasAudio ? 'nghe' : 'chuong'}/${c.n}`
