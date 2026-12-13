import type { Me, Role } from '@/lib/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createChapter, listAuthorChapters, publishChapter, scheduleChapter, unscheduleChapter } from '@/server/services/author'
import { getChapter } from '@/server/services/chapters'

let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role })
const U1 = viewerOf('u1', 'author')
const KHAC = viewerOf('u-khac', 'author')
const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString()

beforeEach(() => { resetMockState(); session = U1 })
afterEach(() => { vi.useRealTimers() })

const draft = (n = 601) => createChapter('kiem-tam-id', U1, { n, title: 'Hẹn', paragraphs: ['a'] })

describe('hẹn giờ đăng', () => {
  it('hẹn được, đứng đầu danh sách tác giả, chưa đọc được công khai', async () => {
    const c = await draft()
    const at = inMinutes(60)
    expect(await scheduleChapter(c.id, U1, at)).toMatchObject({ id: c.id, status: 'scheduled', scheduledAt: at, publishedAt: null })
    expect((await listAuthorChapters('kiem-tam-id', U1)).items[0]).toMatchObject({ id: c.id, status: 'scheduled', scheduledAt: at })
    expect(await getChapter('kiem-tam-van-dao', 601)).toBeNull()
  })
  it('giờ có múi giờ được lưu theo UTC', async () => {
    const c = await draft()
    const at = new Date(Date.now() + 3_600_000)
    at.setUTCSeconds(0, 0)
    const vn = new Date(at.getTime() + 7 * 3_600_000).toISOString().slice(0, 19) + '+07:00'
    expect((await scheduleChapter(c.id, U1, vn)).scheduledAt).toBe(at.toISOString())
  })
  it.each([
    ['sai', 'Giờ hẹn không hợp lệ'],
    [inMinutes(4), 'Chọn giờ sau hiện tại ít nhất 5 phút'],
    [inMinutes(91 * 24 * 60), 'Chỉ hẹn trong vòng 90 ngày'],
  ])('giờ %s bị từ chối ở fields.at', async (at, msg) => {
    const c = await draft()
    await expect(scheduleChapter(c.id, U1, at)).rejects.toMatchObject({ status: 400, fields: { at: msg } })
  })
  it('chương đã đăng không hẹn được, người khác bị cấm, khách 401', async () => {
    await expect(scheduleChapter('kiem-tam-id:1', U1, inMinutes(60))).rejects.toMatchObject({ status: 409 })
    const c = await draft()
    await expect(scheduleChapter(c.id, KHAC, inMinutes(60))).rejects.toMatchObject({ status: 403 })
    await expect(scheduleChapter(c.id, null, inMinutes(60))).rejects.toMatchObject({ status: 401 })
  })
  it('hủy hẹn về nháp; hủy chương nháp không lỗi; chương đã đăng 409', async () => {
    const c = await draft()
    await scheduleChapter(c.id, U1, inMinutes(60))
    expect(await unscheduleChapter(c.id, U1)).toMatchObject({ status: 'draft', scheduledAt: null })
    expect(await unscheduleChapter(c.id, U1)).toMatchObject({ status: 'draft' })
    await expect(unscheduleChapter('kiem-tam-id:1', U1)).rejects.toMatchObject({ status: 409 })
  })
  it('đổi giờ hẹn', async () => {
    const c = await draft()
    await scheduleChapter(c.id, U1, inMinutes(60))
    const later = inMinutes(120)
    expect((await scheduleChapter(c.id, U1, later)).scheduledAt).toBe(later)
  })
  it('đăng ngay chương đang hẹn', async () => {
    const c = await draft()
    await scheduleChapter(c.id, U1, inMinutes(60))
    expect(await publishChapter(c.id, U1)).toMatchObject({ status: 'published', scheduledAt: null })
    expect(await getChapter('kiem-tam-van-dao', 601)).not.toBeNull()
  })
  it('repo: hẹn hay hủy hẹn chương đã đăng không đổi gì (chương vừa tự đăng)', async () => {
    const now = new Date().toISOString()
    expect(await getRepo().scheduleChapter('kiem-tam-id:1', inMinutes(60), now)).toMatchObject({ status: 'published', scheduledAt: null })
    expect(await getRepo().scheduleChapter('kiem-tam-id:1', null, now)).toMatchObject({ status: 'published' })
  })
})
