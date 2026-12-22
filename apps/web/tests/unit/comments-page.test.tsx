import { render, screen } from '@testing-library/react'

vi.mock('@/server/session', () => ({ getViewer: async () => null }))
vi.mock('@/server/services/stories', () => ({ getStory: async () => ({ id: 's1', title: 'Truyện', commentCount: 40 }) }))
// One root comment on the page, with replies the heading must count too (the reader's link does).
vi.mock('@/server/services/comments', () => ({
  listComments: async () => ({ items: [], total: 1, page: 1, pageSize: 20, hasMore: false }),
  countChapterComments: async (storyId: string, n: number) => (storyId === 's1' && n === 3 ? 4 : 0),
}))
vi.mock('@/components/comments/CommentList', () => ({ CommentList: ({ total }: { total: number }) => <h1>Bình luận ({total})</h1> }))
import Page from '@/app/(site)/truyen/[slug]/binh-luan/page'

const render_ = async (sp: Record<string, string>) => render(await Page({ params: Promise.resolve({ slug: 'x' }), searchParams: Promise.resolve(sp) }))

it('tiêu đề bình luận theo chương đếm cả trả lời, khớp số ở trình đọc', async () => {
  await render_({ chapter: '3' })
  expect(screen.getByRole('heading')).toHaveTextContent('Bình luận (4)')
})
it('không lọc chương thì dùng tổng bình luận của truyện', async () => {
  await render_({})
  expect(screen.getByRole('heading')).toHaveTextContent('Bình luận (40)')
})
