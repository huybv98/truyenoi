import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { AudioPlayer } from '@/components/listen/AudioPlayer'
import { MiniPlayer } from '@/components/listen/MiniPlayer'
import { ReadTooFast } from '@/components/reader/ReadTooFast'
import { clientIp } from '@/server/rate-limit'
import { readTooFast } from '@/server/services/read-limit'
import { getAudioNeighbours, getChapter, getChapterAudio as loadAudio } from '@/server/services/chapters'
import { getStory, storyOpenToViewer } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// generateMetadata and the page both need the audio; cache() makes it one lookup per request.
const getChapterAudio = cache(loadAudio)

export async function generateMetadata({ params }: { params: Promise<{ slug: string; n: string }> }): Promise<Metadata> {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) return {}
  if (!(await storyOpenToViewer(slug))) return {}
  if (!(await getChapterAudio(slug, Number(n)))) return {} // the page 404s
  const story = await getStory(slug, null)
  if (!story) return {}
  return { title: `Nghe ${story.title} – Chương ${n} · Truyện Ơi`, alternates: { canonical: `/truyen/${slug}/nghe/${n}` } }
}

export default async function ListenPage({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) notFound()
  const num = Number(n)
  const viewer = await getViewer()
  if (await readTooFast(viewer?.id ?? `ip:${clientIp(await headers())}`, slug, num)) return <><ReadTooFast slug={slug} /><MiniPlayer onListenPath /></>
  const audio = await getChapterAudio(slug, num)
  if (!audio) notFound() // unknown story, unpublished chapter or no narration
  const [story, chapter, nb] = await Promise.all([getStory(slug, viewer?.id ?? null), getChapter(slug, num), getAudioNeighbours(slug, num)])
  if (!story || !chapter) notFound()
  const resume = story.viewer?.listenChapter === num ? story.viewer.listenPositionSec ?? 0 : 0
  return (
    <AudioPlayer
      slug={slug} storyTitle={story.title} coverUrl={story.coverUrl} total={story.chapterCount}
      n={num} chapterTitle={chapter.title} audio={audio} prevN={nb.prevN} nextN={nb.nextN}
      isLoggedIn={viewer !== null} startSec={resume}
    />
  )
}
