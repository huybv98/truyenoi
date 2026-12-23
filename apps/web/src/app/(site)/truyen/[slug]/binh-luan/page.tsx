import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CommentList } from '@/components/comments/CommentList'
import { countChapterComments, countVisibleComments, listComments } from '@/server/services/comments'
import { getStory, storyOpenToViewer } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// Thin page with ?chapter= variants, so keep it out of the index.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  if (!(await storyOpenToViewer(slug))) return {}
  const story = await getStory(slug, null)
  if (!story) return {}
  return { title: `Bình luận ${story.title} · Truyện Ơi`, robots: { index: false } }
}

export default async function CommentsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: string | string[]; chapter?: string | string[] }> }) {
  const { slug } = await params
  const sp = await searchParams
  const raw = sp.sort
  const chapter = typeof sp.chapter === 'string' && /^[1-9]\d*$/.test(sp.chapter) ? Number(sp.chapter) : undefined
  const sort = raw === 'top' ? 'top' : 'new'
  const viewer = await getViewer()
  const viewerId = viewer?.id ?? null
  const story = await getStory(slug, viewerId)
  if (!story) notFound()
  const initial = await listComments(slug, { chapter, sort, page: 1, viewerId })
  if (!initial) notFound()
  // initial.total counts root comments only (it pages them); the heading counts replies too, like story.commentCount.
  const total = chapter ? await countChapterComments(story.id, chapter, viewerId) : viewer ? await countVisibleComments(story, viewer.id) : story.commentCount
  return <CommentList slug={slug} title={story.title} initial={initial} total={total} sort={sort} chapter={chapter} loggedIn={viewer !== null} now={new Date().toISOString()} />
}
