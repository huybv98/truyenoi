import { Crumbs } from '@/components/author/Crumbs'
import { ChapterForm } from '@/components/author/ChapterForm'
import { getAuthorChapterContext, getAuthorDashboard } from '@/server/services/author'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Sửa chương · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params, searchParams }: { params: Promise<{ chapterId: string }>; searchParams: Promise<{ xem?: string }> }) {
  // Chapter ids contain ':' which arrives percent-encoded in params.
  const [{ chapterId: raw }, { xem }] = await Promise.all([params, searchParams])
  const chapterId = decodeURIComponent(raw)
  const viewer = await requireViewer(`/tac-gia/chuong/${chapterId}/sua`, 'author')
  const [ctx, { image, audio }] = await Promise.all([getAuthorChapterContext(chapterId, viewer.id), getAuthorDashboard(viewer.id)])
  return (
    <>
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: ctx.storyTitle, href: `/tac-gia/truyen/${ctx.storyId}` }, { label: `Sửa chương ${ctx.input.n}` }]} />
      <ChapterForm
        key={chapterId} storyId={ctx.storyId} storyTitle={ctx.storyTitle} type={ctx.type} chapter={ctx.chapter} initial={ctx.input} startPreview={xem === '1'}
        imageRemaining={image.limitBytes - image.usedBytes} audioRemaining={audio.limitBytes - audio.usedBytes}
      />
    </>
  )
}
