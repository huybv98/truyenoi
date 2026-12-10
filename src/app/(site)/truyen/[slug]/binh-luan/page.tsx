import { notFound } from 'next/navigation'
import { CommentList } from '@/components/comments/CommentList'
import { listComments } from '@/server/services/comments'
import { getStory } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export default async function CommentsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: string | string[]; chapter?: string | string[] }> }) {
  const { slug } = await params
  const sp = await searchParams
  const raw = sp.sort
  const chapter = typeof sp.chapter === 'string' && /^[1-9]\d*$/.test(sp.chapter) ? Number(sp.chapter) : undefined
  const sort = raw === 'top' ? 'top' : 'new'
  const viewer = await getViewer()
  const story = await getStory(slug, viewer?.id ?? null)
  if (!story) notFound()
  const initial = await listComments(slug, { chapter, sort, page: 1, viewerId: viewer?.id ?? null })
  if (!initial) notFound()
  return <CommentList slug={slug} title={story.title} initial={initial} total={chapter ? initial.total : story.commentCount} sort={sort} chapter={chapter} loggedIn={viewer !== null} now={new Date().toISOString()} />
}
