import { AppError } from '@truyenoi/api/errors'

const nav = vi.hoisted(() => ({
  redirect: (u: string) => { throw new Error(`REDIRECT ${u}`) },
  notFound: () => { throw new Error('NOT_FOUND') },
}))
vi.mock('next/navigation', () => nav)
const ctx = vi.hoisted(() => vi.fn())
vi.mock('@/server/session', () => ({
  requireViewer: async (next: string) => {
    if (!globalThis.__viewer) nav.redirect(`/dang-nhap?next=${encodeURIComponent(next)}`)
    return globalThis.__viewer
  },
}))
vi.mock('@/server/services/author', () => ({ getAuthorChapterContext: ctx, getStoryQuotas: async () => ({ image: { usedBytes: 0, limitBytes: 1 }, audio: { usedBytes: 0, limitBytes: 1 } }) }))

import Page from '@/app/(site)/tac-gia/chuong/[chapterId]/sua/page'

declare global { var __viewer: unknown }
const props = (chapterId: string) => ({ params: Promise.resolve({ chapterId }), searchParams: Promise.resolve({}) })

afterEach(() => { globalThis.__viewer = undefined })

it('khách mở id hỏng mã hóa được đưa sang đăng nhập, không phải 404', async () => {
  await expect(Page(props('%E0%A4%A'))).rejects.toThrow(/REDIRECT \/dang-nhap/)
})
it('tác giả mở id hỏng mã hóa nhận 404', async () => {
  globalThis.__viewer = { id: 'u1', role: 'author' }
  await expect(Page(props('%E0%A4%A'))).rejects.toThrow('NOT_FOUND')
})
it('chương không tồn tại là notFound(), lỗi khác vẫn ném tiếp', async () => {
  globalThis.__viewer = { id: 'u1', role: 'author' }
  ctx.mockRejectedValueOnce(new AppError('NOT_FOUND', 404, 'Không tìm thấy chương'))
  await expect(Page(props('s:1'))).rejects.toThrow('NOT_FOUND')
  ctx.mockRejectedValueOnce(new AppError('FORBIDDEN', 403, 'cấm'))
  await expect(Page(props('s:1'))).rejects.toMatchObject({ code: 'FORBIDDEN' })
})
