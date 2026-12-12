import { notFound } from 'next/navigation'
import { Crumbs } from '@/components/author/Crumbs'
import { ChapterForm } from '@/components/author/ChapterForm'
import { AppError } from '@/lib/errors'
import { decodeParam } from '@/lib/params'
import { previewUrl } from '@/server/preview-url'
import { getAuthorChapterContext, getAuthorDashboard } from '@/server/services/author'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Sửa chương · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params, searchParams }: { params: Promise<{ chapterId: string }>; searchParams: Promise<{ xem?: string }> }) {
  // Chapter ids contain ':' which arrives percent-encoded in params.
  const [{ chapterId: raw }, { xem }] = await Promise.all([params, searchParams])
  const chapterId = decodeParam(raw)
  // Auth first: a guest hitting a malformed id should still get the login redirect, not a 404.
  const viewer = await requireViewer(`/tac-gia/chuong/${chapterId ?? raw}/sua`, 'author')
  if (chapterId === null) notFound()
  let loaded
  try {
    loaded = await Promise.all([getAuthorChapterContext(chapterId, viewer), getAuthorDashboard(viewer)])
  } catch (e) {
    if (e instanceof AppError && e.code === 'NOT_FOUND') notFound()
    throw e
  }
  const [ctx, { image, audio }] = loaded
  return (
    <>
      <div className="container-page"><Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: ctx.storyTitle, href: `/tac-gia/truyen/${ctx.storyId}` }, { label: `Sửa chương ${ctx.input.n}` }]} /></div>
      <ChapterForm
        key={chapterId} storyId={ctx.storyId} storyTitle={ctx.storyTitle} type={ctx.type} chapter={ctx.chapter} initial={ctx.input} pageUrls={ctx.input.pageKeys?.map(previewUrl)} startPreview={xem === '1'}
        imageRemaining={image.limitBytes - image.usedBytes} audioRemaining={audio.limitBytes - audio.usedBytes}
      />
    </>
  )
}
