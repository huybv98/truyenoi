import { render, screen } from '@testing-library/react'
import { resetMockState } from '@/server/mock/repo'
import { addComment } from '@/server/services/comments'

vi.mock('@/server/session', () => ({ getViewer: async () => null }))
vi.mock('@/components/comments/CommentList', () => ({ CommentList: ({ total }: { total: number }) => <h1>Bình luận ({total})</h1> }))
import Page from '@/app/(site)/truyen/[slug]/binh-luan/page'

const slug = 'dem-trang-sai-gon' // no seeded comment

const render_ = async (sp: Record<string, string>) => render(await Page({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(sp) }))

// One root comment in the chapter, with a reply the heading must count too (the reader's link does).
beforeEach(async () => {
  resetMockState()
  const root = await addComment(slug, 'u-lam-nhi', { body: 'gốc', chapterN: 3 })
  await addComment(slug, 'u-hoang-long', { body: 'trả lời', parentId: root.id })
  await addComment(slug, 'u-hoang-long', { body: 'về cả truyện' })
})

it('tiêu đề bình luận theo chương đếm cả trả lời, khớp số ở trình đọc', async () => {
  await render_({ chapter: '3' })
  expect(screen.getByRole('heading')).toHaveTextContent('Bình luận (2)')
})
it('không lọc chương thì dùng tổng bình luận của truyện', async () => {
  await render_({})
  expect(screen.getByRole('heading')).toHaveTextContent('Bình luận (3)')
})
