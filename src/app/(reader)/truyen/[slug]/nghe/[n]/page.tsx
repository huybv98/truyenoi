import { notFound } from 'next/navigation'
import { AudioPlayer } from '@/components/listen/AudioPlayer'
import { getAudioNeighbours, getChapter, getChapterAudio } from '@/server/services/chapters'
import { getStory } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export default async function ListenPage({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) notFound()
  const num = Number(n)
  const audio = await getChapterAudio(slug, num)
  if (!audio) notFound() // unknown story, unpublished chapter or no narration
  const viewer = await getViewer()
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
