import { notFound } from 'next/navigation'
import { TextReader } from '@/components/reader/TextReader'
import { getChapter } from '@/server/services/chapters'
import { getViewer } from '@/server/session'

export default async function ChapterPage({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params
  if (!/^[1-9]\d*$/.test(n)) notFound()
  const chapter = await getChapter(slug, Number(n))
  if (!chapter) notFound() // unknown slug, or n beyond the published chapters
  const viewer = await getViewer()
  if (chapter.kind === 'comic') return <p className="p-6">Đọc truyện tranh sẽ có ở bản sau.</p>
  return <TextReader key={chapter.n} slug={slug} first={chapter} total={chapter.story.chapterCount} isLoggedIn={viewer !== null} />
}
