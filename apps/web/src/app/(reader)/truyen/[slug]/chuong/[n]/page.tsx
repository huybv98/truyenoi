import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ComicReader } from '@/components/reader/ComicReader'
import { ReadTooFast } from '@/components/reader/ReadTooFast'
import { TextReader } from '@/components/reader/TextReader'
import { getChapter as loadChapter } from '@/server/services/chapters'
import { getReadResume } from '@/server/services/library'
import { clientIp } from '@/server/rate-limit'
import { readTooFast } from '@/server/services/read-limit'
import { storyOpenToViewer } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// generateMetadata and the page both need the chapter; cache() makes it one lookup per request.
// The viewer is read in here, so both callers always share the same entry and the view is counted once.
const getChapter = cache(async (slug: string, n: number) => loadChapter(slug, n, (await getViewer())?.id ?? null))

export async function generateMetadata({ params }: { params: Promise<{ slug: string; n: string }> }): Promise<Metadata> {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) return {}
  // Before getChapter, which also counts a view.
  if (!(await storyOpenToViewer(slug))) return {}
  const chapter = await getChapter(slug, Number(n))
  if (!chapter) return {}
  return {
    title: `${chapter.story.title} - Chương ${chapter.n} · Truyện Ơi`,
    alternates: { canonical: `/truyen/${slug}/chuong/${chapter.n}` },
  }
}

export default async function ChapterPage({ params, searchParams }: { params: Promise<{ slug: string; n: string }>; searchParams: Promise<{ tiep?: string | string[] }> }) {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) notFound()
  const viewer = await getViewer()
  // Before the chapter is loaded, so a refused read serves no content.
  if (await readTooFast(viewer?.id ?? `ip:${clientIp(await headers())}`, slug, Number(n))) return <ReadTooFast slug={slug} />
  const chapter = await getChapter(slug, Number(n))
  if (!chapter) notFound() // unknown slug, or n beyond the published chapters
  // Only "Đọc tiếp" (?tiep=1) reopens the saved place, and only when it is in this chapter.
  const saved = (await searchParams).tiep === '1' ? await getReadResume(slug, viewer?.id ?? null) : null
  const resume = saved && saved.n === chapter.n ? { offset: saved.offset, page: saved.page } : null
  const total = chapter.story.chapterCount
  // The bar shows the chapter in view and each chapter has its own h2, so the screen's h1 names the story, for screen readers only.
  return (
    <>
      <h1 className="sr-only">{chapter.story.title}</h1>
      {chapter.kind === 'comic'
        ? <ComicReader key={chapter.n} slug={slug} first={chapter} total={total} isLoggedIn={viewer !== null} account={viewer?.readerSettings ?? null} resume={resume} />
        : <TextReader key={chapter.n} slug={slug} first={chapter} total={total} isLoggedIn={viewer !== null} account={viewer?.readerSettings ?? null} resume={resume} />}
    </>
  )
}
