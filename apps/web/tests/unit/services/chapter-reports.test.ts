import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo, isMockMode } from '@/server/repo'
import { closeChapterReports, listChapterReports, reportChapter } from '@/server/services/chapter-reports'
import { createChapter } from '@/server/services/author'
import { listNotifications } from '@/server/services/notifications'
import { dismissReports, hideReported, listReports } from '@/server/services/reports'

let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
// Seed: Kiếm Tâm Vấn Đạo (kiem-tam-id) belongs to u1.
const OWNER = viewerOf('u1', 'author')
const KHAC = viewerOf('u-khac', 'author')
const READER = viewerOf('u-kiem-khach', 'reader')
const LAM_NHI = viewerOf('u-lam-nhi', 'reader')
const MOD = viewerOf('u-phuong-linh', 'mod')
const SLUG = 'kiem-tam-van-dao'

beforeEach(() => { resetMockState(); session = null })

const chapter = async (n: number) => (await getRepo().findChapter('kiem-tam-id', n))!
const hrefOf = (chapterId: string) => `/tac-gia/truyen/kiem-tam-id?baoloi=${chapterId}`
const noticesFor = async (chapterId: string) => (await listNotifications(OWNER.id)).filter((x) => x.href === hrefOf(chapterId))

it('báo lỗi chương: chủ truyện nhận một thông báo mỗi chương mỗi ngày, mỗi người một báo cáo đang mở', async () => {
  const ch = await chapter(1)
  await reportChapter(SLUG, 1, READER, { reason: 'typo', note: '  Sai tên nhân vật ở đoạn 3  ' })
  const [notice] = await noticesFor(ch.id)
  expect(notice).toMatchObject({ kind: 'system', read: false })
  expect(notice.text).toContain('Chương 1')
  await expect(reportChapter(SLUG, 1, READER, { reason: 'other' })).rejects.toMatchObject({ status: 409, message: 'Bạn đã báo lỗi chương này, tác giả đang xử lý' })
  await reportChapter(SLUG, 1, LAM_NHI, { reason: 'order' })
  expect(await noticesFor(ch.id)).toHaveLength(1)

  const [row] = await listChapterReports('kiem-tam-id', OWNER)
  expect(row).toMatchObject({ chapterId: ch.id, n: 1, title: ch.title, reportCount: 2 })
  expect(row.items.map((x) => [x.reason, x.note])).toEqual([['order', null], ['typo', 'Sai tên nhân vật ở đoạn 3']])
})

it('chủ truyện tự báo lỗi chương mình thì không có thông báo', async () => {
  const ch = await chapter(2)
  await reportChapter(SLUG, 2, OWNER, { reason: 'missing' })
  expect(await noticesFor(ch.id)).toHaveLength(0)
  expect(await listChapterReports('kiem-tam-id', OWNER)).toHaveLength(1)
})

it('kiểm tra đầu vào: cần đăng nhập, chương phải đã đăng, lý do hợp lệ, ghi chú tối đa 500 ký tự', async () => {
  await expect(reportChapter(SLUG, 1, null, { reason: 'typo' })).rejects.toMatchObject({ status: 401 })
  await expect(reportChapter('khong-co', 1, READER, { reason: 'typo' })).rejects.toMatchObject({ status: 404 })
  await expect(reportChapter(SLUG, 999_999, READER, { reason: 'typo' })).rejects.toMatchObject({ status: 404 })
  const draft = await createChapter('kiem-tam-id', OWNER, { n: (await getRepo().findStoryById('kiem-tam-id'))!.chapterCount + 1, title: 'Nháp', paragraphs: ['a'] })
  await expect(reportChapter(SLUG, draft.n, READER, { reason: 'typo' })).rejects.toMatchObject({ status: 404 })
  await expect(reportChapter(SLUG, 1, READER, { reason: 'typo', note: 'x'.repeat(501) })).rejects.toMatchObject({ status: 400 })
})

it('chủ truyện xem và đóng báo cáo; người khác không xem, không đóng được', async () => {
  const ch = await chapter(1)
  await reportChapter(SLUG, 1, READER, { reason: 'media' })
  await expect(listChapterReports('kiem-tam-id', KHAC)).rejects.toMatchObject({ status: 403 })
  await expect(closeChapterReports(ch.id, KHAC)).rejects.toMatchObject({ status: 403 })
  await expect(closeChapterReports('khong-co', OWNER)).rejects.toMatchObject({ status: 404 })
  await closeChapterReports(ch.id, OWNER)
  expect(await listChapterReports('kiem-tam-id', OWNER)).toEqual([])
  await expect(closeChapterReports(ch.id, OWNER)).rejects.toMatchObject({ status: 409 })
  // Closed: the same reader may report again.
  await reportChapter(SLUG, 1, READER, { reason: 'media' })
})

it('hàng đợi quản trị: dòng loại chương, người viết là tác giả; điều hành viên đóng được, không ẩn được', async () => {
  const ch = await chapter(3)
  await reportChapter(SLUG, 3, READER, { reason: 'typo', note: 'Lỗi chính tả' })
  // /api/v1 contract: chapter rows only for callers that ask for them.
  expect((await listReports()).items.some((r) => r.kind === 'chapter')).toBe(false)
  const ALL = ['comment', 'review', 'chapter'] as const
  const row = (await listReports({ kinds: [...ALL] })).items.find((r) => r.kind === 'chapter')!
  expect(row).toMatchObject({ id: ch.id, chapterN: 3, body: `Chương 3: ${ch.title}`, stars: null, user: { name: 'Thanh Phong' }, story: { slug: SLUG }, reportCount: 1 })
  expect(row.reasons).toEqual(['Sai chính tả: Lỗi chính tả'])
  await expect(hideReported('chapter', ch.id, false, MOD)).rejects.toMatchObject({ status: 400 })
  await dismissReports('chapter', ch.id, MOD)
  expect((await listReports({ kinds: [...ALL] })).items.some((r) => r.kind === 'chapter')).toBe(false)
  await expect(dismissReports('chapter', ch.id, MOD)).rejects.toMatchObject({ status: 409 })
})

it('số việc chờ xử lý tính chương bị báo lỗi', async () => {
  const before = (await getRepo().adminCounts()).pending
  await reportChapter(SLUG, 1, READER, { reason: 'typo' })
  await reportChapter(SLUG, 1, LAM_NHI, { reason: 'typo' })
  expect((await getRepo().adminCounts()).pending).toBe(before + 1)
})

it.skipIf(isMockMode())('giới hạn 10 báo lỗi mỗi giờ cho một người', async () => {
  for (let n = 1; n <= 10; n++) await reportChapter(SLUG, n, READER, { reason: 'typo' })
  await expect(reportChapter(SLUG, 11, READER, { reason: 'typo' })).rejects.toMatchObject({ status: 429 })
})
it('số chương vượt kiểu integer của Postgres là 404, không phải 500', async () => {
  await expect(reportChapter(SLUG, 2 ** 31, READER, { reason: 'typo' })).rejects.toMatchObject({ status: 404 })
})
