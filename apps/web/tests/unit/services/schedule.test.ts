import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createChapter, listAuthorChapters, publishChapter, scheduleChapter, unscheduleChapter } from '@/server/services/author'
import { getChapter, listChapters } from '@/server/services/chapters'
import { getStory, queryStories } from '@/server/services/stories'

let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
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

describe('tự đăng khi tới giờ hẹn', () => {
  // Only Date is faked: Postgres I/O in the db run needs real timers.
  // The once-a-minute mark outlives each test, so every test jumps further ahead than the one before it.
  const jump = (ms: number) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + ms) }

  it('lượt đọc trang truyện sau giờ hẹn đăng chương, ngày đăng là giờ hẹn', async () => {
    const c = await draft()
    const at = inMinutes(10)
    await scheduleChapter(c.id, U1, at)
    expect((await getStory('kiem-tam-van-dao', null))!.chapterCount).toBe(500)
    jump(11 * 60_000)
    const s = await getStory('kiem-tam-van-dao', null)
    expect(s!.chapterCount).toBe(601)
    expect(s!.updatedAt).toBe(at)
    expect(s!.latestChapters[0]).toMatchObject({ n: 601, publishedAt: at })
    expect((await listAuthorChapters('kiem-tam-id', U1)).items.find((x) => x.id === c.id)).toMatchObject({ status: 'published', publishedAt: at, scheduledAt: null })
    expect((await listChapters('kiem-tam-van-dao', { sort: 'desc' }))!.items[0].n).toBe(601)
  })
  it('danh sách truyện (trang chủ, Khám phá) cũng kích hoạt', async () => {
    const c = await draft()
    await scheduleChapter(c.id, U1, inMinutes(10))
    jump(20 * 60_000)
    await queryStories({ pageSize: 1 })
    expect((await getRepo().findChapterById(c.id))!.status).toBe('published')
  })
  it('mỗi tiến trình hỏi repo tối đa một lần mỗi 60 giây', async () => {
    const spy = vi.spyOn(getRepo(), 'publishDueChapters')
    jump(86_400_000)
    await queryStories({ pageSize: 1 })
    await getStory('kiem-tam-van-dao', null)
    expect(spy).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 60_000)
    await queryStories({ pageSize: 1 })
    expect(spy).toHaveBeenCalledTimes(2)
    spy.mockRestore()
  })
  it('chủ truyện bị khóa: chương ở lại trạng thái hẹn giờ, mở khóa thì lượt kiểm sau đăng', async () => {
    const c = await draft()
    const at = inMinutes(10)
    await scheduleChapter(c.id, U1, at)
    await getRepo().banUser('u1', new Date().toISOString())
    const due = inMinutes(11)
    expect(await getRepo().publishDueChapters(due)).toBe(0)
    expect(await getRepo().findChapterById(c.id)).toMatchObject({ status: 'scheduled', scheduledAt: at })
    await getRepo().updateUser('u1', { bannedAt: null })
    expect(await getRepo().publishDueChapters(due)).toBe(1)
    expect(await getRepo().findChapterById(c.id)).toMatchObject({ status: 'published', publishedAt: at })
  })
  it('lỗi khi tự đăng không làm hỏng trang đang đọc', async () => {
    const spy = vi.spyOn(getRepo(), 'publishDueChapters').mockRejectedValue(new Error('db down'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    jump(2 * 86_400_000)
    expect(await getStory('kiem-tam-van-dao', null)).not.toBeNull()
    expect(log).toHaveBeenCalled()
    spy.mockRestore(); log.mockRestore()
  })
})
