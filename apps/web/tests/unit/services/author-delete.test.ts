import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createChapter, deleteAuthorChapter, deleteAuthorStory, listAuthorChapters, publishChapter } from '@/server/services/author'
import { listNotifications } from '@/server/services/notifications'
import { setFollow } from '@/server/services/library'

let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = viewerOf('u1', 'author')
const KHAC = viewerOf('u-khac', 'author')
const ADMIN = viewerOf('u-thu-ha', 'admin')
const READER = viewerOf('u-kiem-khach', 'reader')

beforeEach(() => { resetMockState(); session = U1 })

const story = async () => (await getRepo().findStoryById('kiem-tam-id'))!

it('xóa chương: chỉ chủ truyện hoặc admin; chương lạ 404', async () => {
  const ch = (await listAuthorChapters('kiem-tam-id', U1, { pageSize: 1 })).items[0]
  await expect(deleteAuthorChapter(ch.id, KHAC)).rejects.toMatchObject({ status: 403 })
  await expect(deleteAuthorChapter(ch.id, READER)).rejects.toMatchObject({ status: 403 })
  await expect(deleteAuthorChapter(ch.id, null)).rejects.toMatchObject({ status: 401 })
  await expect(deleteAuthorChapter('khong-co', U1)).rejects.toMatchObject({ status: 404 })
  await deleteAuthorChapter(ch.id, ADMIN)
  expect(await getRepo().findChapterById(ch.id)).toBeNull()
})

it('xóa chương đã đăng mới nhất: số chương tính lại, thông báo chương đó bị xóa, chương khác giữ nguyên', async () => {
  const before = await story()
  const n = before.chapterCount + 1
  await setFollow('kiem-tam-van-dao', READER.id, true)
  const ch = await createChapter('kiem-tam-id', U1, { n, title: 'Chương sẽ xóa', paragraphs: ['a'] })
  await publishChapter(ch.id, U1)
  expect((await story()).chapterCount).toBe(n)
  const href = `/truyen/kiem-tam-van-dao/chuong/${n}`
  await deleteAuthorChapter(ch.id, U1)
  expect((await story()).chapterCount).toBe(before.chapterCount)
  expect((await listNotifications(READER.id)).some((x) => x.href === href)).toBe(false)
  expect(await getRepo().findChapter('kiem-tam-id', n - 1)).not.toBeNull()
})

it('xóa truyện: chỉ chủ hoặc admin, truyện biến mất', async () => {
  await expect(deleteAuthorStory('kiem-tam-id', KHAC)).rejects.toMatchObject({ status: 403 })
  await expect(deleteAuthorStory('khong-co', U1)).rejects.toMatchObject({ status: 404 })
  await deleteAuthorStory('kiem-tam-id', U1)
  expect(await getRepo().findStoryById('kiem-tam-id')).toBeNull()
})
