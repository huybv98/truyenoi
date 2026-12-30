import { getRepo, isMockMode } from '@/server/repo'
import type { Me, Role } from '@truyenoi/api/types'
import { describe } from 'vitest'
import { resetMockState } from '@/server/mock/repo'
import { createChapter, createStory, findSameTitle, getAuthorChapter, getAuthorChapterContext, getAuthorDashboard, getAuthorStory, getStoryQuotas, listAuthorChapters, publishChapter, removeChapterAudio, setChapterAudio, updateChapter, updateStory } from '@/server/services/author'
import { getChapter, getChapterAudio, listChapters } from '@/server/services/chapters'
import { updateUser } from '@/server/services/admin'
import { updateProfile } from '@/server/services/profile'
import { TAKEDOWN_NOTE } from '@/server/services/claims'
import { getHomeFeed } from '@/server/services/home'
import { getRelated, getStory, queryStories, searchAuthors } from '@/server/services/stories'

// findStoryRow reads the session only for a story that is not approved; most tests act as its owner u1.
let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

beforeEach(() => { resetMockState(); session = U1 })

// Authorization reads the session role, so each viewer carries its own role.
const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = viewerOf('u1', 'author')
const KHAC = viewerOf('u-khac', 'author')
const ADMIN = viewerOf('u-thu-ha', 'admin')

const storyInput = { title: 'Truyện Mới', type: 'text' as const, translated: false, genres: ['tien-hiep'], status: 'ongoing' as const, description: 'mô tả', coverKey: null }

// Backend mode only accepts a key that is a real pending upload of the payer; mock mode accepts any key, so it keeps the given one.
async function audioKey(sizeBytes: number, mockKey = 'k'): Promise<string> {
  if (isMockMode()) return mockKey
  const { putObject } = await import('@/server/storage')
  const key = `audio/${crypto.randomUUID()}.mp3`
  await getRepo().insertUpload({ key, ownerId: 'u1', kind: 'audio', sizeBytes, createdAt: new Date().toISOString() })
  await putObject(key, new Uint8Array(sizeBytes), 'audio/mpeg')
  return key
}

it('sửa truyện người khác bị cấm', async () => { await expect(updateStory('hai-tac-id', KHAC, { title: 'x' })).rejects.toMatchObject({ code: 'FORBIDDEN' }) })
it('trùng số chương', async () => { await expect(createChapter('kiem-tam-id', U1, { n: 1, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject({ code: 'CONFLICT' }) })
it('truyện không có', async () => { await expect(updateStory('khong-co', U1, {})).rejects.toMatchObject({ code: 'NOT_FOUND' }) })
it('tạo truyện kiểm tra thể loại 1–4', async () => {
  await expect(createStory(U1, { ...storyInput, genres: [] })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  const s = await createStory(U1, storyInput)
  expect(s.slug).toBe('truyen-moi')
  expect((await createStory(U1, storyInput)).slug).toBe('truyen-moi-2')
})
it('nháp không hiện cho người đọc cho đến khi đăng', async () => {
  const c = await createChapter('kiem-tam-id', U1, { n: 501, title: 'Mới', paragraphs: ['a'] })
  expect(c.status).toBe('draft')
  expect((await listChapters('kiem-tam-van-dao', { sort: 'desc' }))!.items[0].n).toBe(500)
  expect((await listAuthorChapters('kiem-tam-id', U1)).items[0]).toMatchObject({ n: 501, status: 'draft' })
  expect((await publishChapter(c.id, U1)).status).toBe('published')
  const s = await getStory('kiem-tam-van-dao', null)
  expect(s!.chapterCount).toBe(501)
  expect(s!.latestChapters[0].n).toBe(501)
})
it('sửa chương, đổi số trùng bị cấm', async () => {
  const c = await createChapter('kiem-tam-id', U1, { n: 501, title: 'Mới', paragraphs: ['a'] })
  expect((await updateChapter(c.id, U1, { title: 'Đổi' })).title).toBe('Đổi')
  await expect(updateChapter(c.id, U1, { n: 2 })).rejects.toMatchObject({ code: 'CONFLICT' })
})
it('chương không nhận thân của loại truyện khác: pageKeys ở truyện chữ, paragraphs ở truyện tranh', async () => {
  const noPages = { status: 400, code: 'VALIDATION_ERROR', fields: { pageKeys: 'Truyện chữ không có trang ảnh' } }
  const noText = { status: 400, code: 'VALIDATION_ERROR', fields: { paragraphs: 'Truyện tranh không có nội dung chữ' } }
  await expect(createChapter('kiem-tam-id', U1, { n: 501, title: 'x', paragraphs: ['a'], pageKeys: ['page/a.webp'] })).rejects.toMatchObject(noPages)
  await expect(updateChapter('kiem-tam-id:1', U1, { pageKeys: ['page/a.webp'] })).rejects.toMatchObject(noPages)
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: ['page/a.webp'], paragraphs: ['a'] })).rejects.toMatchObject(noText)
  await expect(updateChapter('hai-tac-id:1', U1, { paragraphs: ['a'] })).rejects.toMatchObject(noText)
})
it('audio: đặt, gỡ, truyện tranh bị từ chối', async () => {
  const id = 'kiem-tam-id:1'
  await setChapterAudio(id, U1, { key: await audioKey(1000, '/mock/audio/sample.wav'), durationSec: 30, sizeBytes: 1000 })
  expect((await getChapterAudio('kiem-tam-van-dao', 1))!.sizeBytes).toBe(1000)
  await removeChapterAudio(id, U1)
  expect(await getChapterAudio('kiem-tam-van-dao', 1)).toBeNull()
  await expect(setChapterAudio('hai-tac-id:1', U1, { key: 'k', durationSec: 1, sizeBytes: 1 })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
})
// Mock-only: 999_999_999 crosses the 1GB default only on top of the mock usage estimate (~160MB); Postgres counts uploads rows instead.
it.runIf(isMockMode())('audio vượt hạn mức theo ước lượng dung lượng giả', async () => {
  await expect(setChapterAudio('kiem-tam-id:1', U1, { key: 'k', durationSec: 1, sizeBytes: 999_999_999 })).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED', status: 413 })
})
it('audio vượt hạn mức khi dung lượng đã dùng cộng tệp mới lớn hơn hạn mức', async () => {
  const used = (await getAuthorDashboard(U1)).audio.usedBytes
  await updateUser('u1', { audioQuotaBytes: used + 10 }, ADMIN)
  await expect(setChapterAudio('kiem-tam-id:1', U1, { key: await audioKey(11), durationSec: 1, sizeBytes: 11 })).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED', status: 413 })
  expect((await setChapterAudio('kiem-tam-id:1', U1, { key: await audioKey(10), durationSec: 1, sizeBytes: 10 })).sizeBytes).toBe(10)
})
it('bảng điều khiển tác giả', async () => {
  const d = await getAuthorDashboard(U1)
  expect(d.storyCount).toBe(2)
  expect(d.stories.map(s => s.id).sort()).toEqual(['hai-tac-id', 'kiem-tam-id'])
  expect(d.audio.usedBytes).toBeGreaterThan(0)
})

it('khách chưa đăng nhập: 401 ở mọi thao tác tác giả', async () => {
  await expect(updateStory('kiem-tam-id', null, {})).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 })
  await expect(createChapter('kiem-tam-id', null, { n: 9999, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject({ status: 401 })
  await expect(listAuthorChapters('kiem-tam-id', null)).rejects.toMatchObject({ status: 401 })
  await expect(publishChapter('kiem-tam-id:1', null)).rejects.toMatchObject({ status: 401 })
  await expect(removeChapterAudio('kiem-tam-id:3', null)).rejects.toMatchObject({ status: 401 })
  await expect(getAuthorDashboard(null)).rejects.toMatchObject({ status: 401 })
})
it('admin sửa được truyện người khác', async () => {
  expect((await updateStory('hai-tac-id', ADMIN, { title: 'Admin sửa' })).title).toBe('Admin sửa')
})
it('hasAudio chỉ tính chương đã đăng', async () => {
  const s = await createStory(U1, storyInput)
  const row = await createChapter(`${(await getStory(s.slug, null))!.id}`, U1, { n: 1, title: 'a', paragraphs: ['a'] })
  await setChapterAudio(row.id, U1, { key: await audioKey(1), durationSec: 1, sizeBytes: 1 })
  expect((await getStory(s.slug, null))!.hasAudio).toBe(false)
  await publishChapter(row.id, U1)
  expect((await getStory(s.slug, null))!.hasAudio).toBe(true)
})
it('AuthorRef của truyện mới khớp cách dựng id của dữ liệu mẫu', async () => {
  const s = await createStory(U1, storyInput)
  expect(s.author).toEqual({ id: 'a-minh-an', name: 'Minh An' })
})
it('người đọc (theo phiên) bị cấm dù hồ sơ lưu là tác giả', async () => {
  const reader = viewerOf('u1', 'reader')
  await expect(getAuthorDashboard(reader)).rejects.toMatchObject({ status: 403 })
  await expect(createStory(reader, storyInput)).rejects.toMatchObject({ status: 403 })
})
it('admin theo phiên sửa được truyện người khác dù hồ sơ lưu là tác giả', async () => {
  expect((await updateStory('hai-tac-id', viewerOf('u-khac', 'admin'), { title: 'Admin sửa' })).title).toBe('Admin sửa')
})
it('hạ vai trò đã lưu không chặn phiên tác giả', async () => {
  await updateUser('u1', { role: 'reader' }, ADMIN)
  expect((await getAuthorDashboard(U1)).storyCount).toBe(2)
})

// Mock-only: these assert the /mock/... asset URLs that mock mode resolves keys to; Postgres builds URLs from MEDIA_BASE_URL (tests/db/repo-pg.test.ts).
describe.runIf(isMockMode())('khóa tải lên được đổi thành URL hiển thị được (ranh giới mock)', () => {
  it('bìa: khóa thành SVG mẫu, cùng khóa cùng ảnh', async () => {
    const a = await createStory(U1, { ...storyInput, coverKey: 'cover/abc-123.webp' })
    const b = await createStory(U1, { ...storyInput, coverKey: 'cover/abc-123.webp' })
    expect(a.coverUrl).toMatch(/^\/mock\/img\/[\w-]+\.svg$/)
    expect(a.coverUrl).toBe(b.coverUrl)
    expect((await getAuthorStory(a.id, U1)).coverKey).toBe(a.coverUrl)
  })
  it('bìa: sửa truyện cũng đổi khóa, giữ nguyên URL mẫu có sẵn', async () => {
    expect((await updateStory('kiem-tam-id', U1, { coverKey: 'cover/zzz.webp' })).coverUrl).toMatch(/^\/mock\/img\//)
    expect((await updateStory('kiem-tam-id', U1, { coverKey: '/mock/img/c-sea-0.svg' })).coverUrl).toBe('/mock/img/c-sea-0.svg')
  })
  it('audio: khóa thành audio mẫu phát được', async () => {
    const a = await setChapterAudio('kiem-tam-id:1', U1, { key: 'audio/abc.mp3', durationSec: 30, sizeBytes: 1000 })
    expect(a.url).toBe('/mock/audio/sample.wav')
    expect((await getChapterAudio('kiem-tam-van-dao', 1))!.url).toBe('/mock/audio/sample.wav')
  })
  it('trang truyện tranh: khóa thành ảnh mẫu, đọc lại ra URL', async () => {
    const c = await createChapter('hai-tac-id', U1, { n: 89, title: 'Mới', pageKeys: ['page/a.webp', 'page/b.webp'] })
    expect((await getAuthorChapter(c.id, U1)).pageKeys!.every((k) => k.startsWith('/mock/img/'))).toBe(true)
    await publishChapter(c.id, U1)
    const read = await getChapter('hai-tac-bien-suong', 89)
    expect(read).toMatchObject({ kind: 'comic' })
    expect(read!.kind === 'comic' && read!.pages.map((p) => p.url).every((u) => u.startsWith('/mock/img/'))).toBe(true)
  })
})

it('đăng chương có số lớn hơn số chương hiện có: chapterCount là số chương cao nhất đã đăng', async () => {
  const c = await createChapter('kiem-tam-id', U1, { n: 600, title: 'Nhảy số', paragraphs: ['a'] })
  await publishChapter(c.id, U1)
  expect((await getStory('kiem-tam-van-dao', null))!.chapterCount).toBe(600)
})
it('đổi số một chương đã đăng: chapterCount theo số cao nhất đã đăng', async () => {
  const c = await createChapter('kiem-tam-id', U1, { n: 600, title: 'Đổi số', paragraphs: ['a'] })
  await publishChapter(c.id, U1)
  await updateChapter(c.id, U1, { n: 700 })
  expect((await getStory('kiem-tam-van-dao', null))!.chapterCount).toBe(700)
  await updateChapter(c.id, U1, { n: 501 })
  expect((await getStory('kiem-tam-van-dao', null))!.chapterCount).toBe(501)
})
it('truyện chưa có chương đã đăng bị ẩn khỏi danh sách công khai nhưng vẫn có trong khu tác giả', async () => {
  const s = await createStory(U1, storyInput)
  expect((await queryStories({ q: 'Truyện Mới' })).items).toHaveLength(0)
  expect((await queryStories({ pageSize: 50 })).items.some((x) => x.id === s.id)).toBe(false)
  expect((await getHomeFeed(null)).updated.some((x) => x.id === s.id)).toBe(false)
  expect((await getAuthorDashboard(U1)).stories.some((x) => x.id === s.id)).toBe(true)
  const c = await createChapter(s.id, U1, { n: 1, title: 'a', paragraphs: ['a'] })
  await publishChapter(c.id, U1)
  // A new author story also waits for approval (spec 2026-12-13-dang-ky-tac-gia-duyet-truyen).
  expect((await queryStories({ q: 'Truyện Mới' })).items).toHaveLength(0)
  await getRepo().updateStory(s.id, { moderation: 'approved' })
  expect((await queryStories({ q: 'Truyện Mới' })).items).toHaveLength(1)
})

describe('duyệt truyện', () => {
  const dashRow = async (v: Me, id: string) => (await getAuthorDashboard(v)).stories.find((x) => x.id === id)
  async function publishedStory(title: string, genres = ['tien-hiep']) {
    const s = await createStory(U1, { ...storyInput, title, genres })
    const c = await createChapter(s.id, U1, { n: 1, title: 'Một', paragraphs: ['a'] })
    await publishChapter(c.id, U1)
    return s
  }

  it('truyện tác giả tạo chờ duyệt, truyện admin tạo được duyệt ngay', async () => {
    const s = await createStory(U1, storyInput)
    expect(await dashRow(U1, s.id)).toMatchObject({ moderation: 'pending', moderationNote: null })
    const a = await createStory(ADMIN, { ...storyInput, title: 'Truyện Của Admin' })
    expect(await dashRow(ADMIN, a.id)).toMatchObject({ moderation: 'approved', moderationNote: null })
    expect((await dashRow(U1, 'kiem-tam-id'))!.moderation).toBe('approved')
  })

  it('truyện chờ duyệt có chương đã đăng vẫn không vào danh sách, liên quan, gợi ý tác giả', async () => {
    const genres = ['kinh-di', 'trinh-tham', 'hai-huoc', 'doi-thuong']
    const s = await publishedStory('Zyx Chờ Duyệt', genres)
    const other = await createStory(ADMIN, { ...storyInput, title: 'Zyx Đã Duyệt', genres })
    const seen = async () => [
      (await queryStories({ q: 'zyx cho' })).total,
      (await queryStories({ sort: 'newest', pageSize: 50 })).items.some((x) => x.id === s.id),
      (await getRelated(other.slug)).some((x) => x.id === s.id),
      (await searchAuthors('minh an')).length,
    ]
    expect(await seen()).toEqual([0, false, false, 0])
    // The same story once approved shows everywhere, so moderation alone was hiding it.
    await getRepo().updateStory(s.id, { moderation: 'approved' })
    expect(await seen()).toEqual([1, true, true, 1])
  })

  it('trang truyện, chương: khách và tác giả khác không thấy, chủ và admin thấy', async () => {
    const s = await publishedStory('Truyện Riêng')
    for (const v of [null, KHAC]) {
      session = v
      expect(await getStory(s.slug, v?.id ?? null)).toBeNull()
      expect(await getChapter(s.slug, 1)).toBeNull()
      expect(await listChapters(s.slug)).toBeNull()
    }
    for (const v of [U1, ADMIN]) {
      session = v
      expect((await getStory(s.slug, v.id))!.id).toBe(s.id)
      expect((await getChapter(s.slug, 1))!.n).toBe(1)
    }
  })

  it('truyện bị từ chối: admin sửa giữ nguyên, chủ sửa thì quay về chờ duyệt', async () => {
    const s = await createStory(U1, storyInput)
    await getRepo().updateStory(s.id, { moderation: 'rejected', moderationNote: 'Trùng truyện khác' })
    await updateStory(s.id, ADMIN, { title: 'Admin sửa' })
    expect(await dashRow(U1, s.id)).toMatchObject({ moderation: 'rejected', moderationNote: 'Trùng truyện khác' })
    await updateStory(s.id, U1, { title: 'Tên mới' })
    expect(await dashRow(U1, s.id)).toMatchObject({ moderation: 'pending', moderationNote: null })
  })

  it('truyện bị gỡ do khiếu nại bản quyền: chủ sửa vẫn giữ trạng thái gỡ và ghi chú', async () => {
    const s = await createStory(U1, storyInput)
    await getRepo().updateStory(s.id, { moderation: 'rejected', moderationNote: TAKEDOWN_NOTE })
    await updateStory(s.id, U1, {})
    await updateStory(s.id, U1, { title: 'Tên mới' })
    expect(await dashRow(U1, s.id)).toMatchObject({ moderation: 'rejected', moderationNote: TAKEDOWN_NOTE })
  })
})

it('vai trò mod không được vào khu tác giả (allowlist)', async () => {
  await expect(getAuthorDashboard(viewerOf('u1', 'mod'))).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 })
  await expect(createStory(viewerOf('u1', 'mod'), storyInput)).rejects.toMatchObject({ code: 'FORBIDDEN' })
})

describe('getAuthorChapterContext', () => {
  it('tác giả khác bị cấm, id lạ là NOT_FOUND', async () => {
    const c = await createChapter('kiem-tam-id', U1, { n: 901, title: 'x', paragraphs: ['a'] })
    await expect(getAuthorChapterContext(c.id, KHAC)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getAuthorChapterContext('khong-co:1', U1)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
  it('chỉ tra chương một lần và trả đủ dữ liệu cho form', async () => {
    const c = await createChapter('kiem-tam-id', U1, { n: 902, title: 'Chín', paragraphs: ['a'] })
    const find = vi.spyOn(getRepo(), 'findChapterById')
    const ctx = await getAuthorChapterContext(c.id, U1)
    expect(find).toHaveBeenCalledTimes(1)
    expect(ctx).toMatchObject({ storyId: 'kiem-tam-id', type: 'text', input: { n: 902, title: 'Chín', paragraphs: ['a'] } })
  })
})

it('chủ truyện bị hạ xuống người đọc (theo phiên) không còn đăng, gỡ audio, sửa chương', async () => {
  const reader = viewerOf('u1', 'reader')
  await expect(removeChapterAudio('kiem-tam-id:1', reader)).rejects.toMatchObject({ status: 403 })
  await expect(publishChapter('kiem-tam-id:1', reader)).rejects.toMatchObject({ status: 403 })
  await expect(updateStory('kiem-tam-id', reader, { title: 'x' })).rejects.toMatchObject({ status: 403 })
})

it('đổi loại truyện khi đã có chương bị từ chối, chưa có chương thì đổi được', async () => {
  await expect(updateStory('kiem-tam-id', U1, { type: 'comic' })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', fields: { type: expect.any(String) } })
  expect((await updateStory('kiem-tam-id', U1, { type: 'text', title: 'Giữ loại' })).title).toBe('Giữ loại')
  const s = await createStory(U1, storyInput)
  expect((await updateStory(s.id, U1, { type: 'comic' })).type).toBe('comic')
  // A draft counts: its body would be read as the other type once published.
  await updateStory(s.id, U1, { type: 'text' })
  await createChapter(s.id, U1, { n: 1, title: 'a', paragraphs: ['a'] })
  await expect(updateStory(s.id, U1, { type: 'comic' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
})
it('hạn mức trên form của một truyện là của chủ truyện, kể cả khi admin mở', async () => {
  await updateUser('u1', { imageQuotaBytes: 123_456_789, audioQuotaBytes: 98_765_432 }, ADMIN)
  const q = await getStoryQuotas('kiem-tam-id', ADMIN)
  expect([q.image.limitBytes, q.audio.limitBytes]).toEqual([123_456_789, 98_765_432])
  expect(q).toEqual(await getStoryQuotas('kiem-tam-id', U1))
  await expect(getStoryQuotas('kiem-tam-id', KHAC)).rejects.toMatchObject({ status: 403 })
})

describe('tên tác giả', () => {
  const group = (name: string) => ({ kind: 'group' as const, name })
  it('tạo truyện: ghi tên nhóm; không gửi thì dùng tên mặc định, rồi tới tên hiển thị', async () => {
    expect((await createStory(U1, { ...storyInput, author: group('Mây Trắng') })).author).toEqual({ id: 'a-nhom-may-trang', name: 'Nhóm Mây Trắng' })
    expect((await createStory(U1, storyInput)).author.name).toBe('Minh An')
    await updateProfile(U1, { author: group('Gió Bắc') })
    expect((await createStory(U1, storyInput)).author.name).toBe('Nhóm Gió Bắc')
  })
  it('sửa truyện: không gửi thì giữ nguyên, gửi thì đổi cả mã', async () => {
    const s = await createStory(U1, { ...storyInput, author: group('Mây Trắng') })
    expect((await updateStory(s.id, U1, { description: 'mới' })).author.name).toBe('Nhóm Mây Trắng')
    expect((await getAuthorStory(s.id, U1)).author).toEqual(group('Mây Trắng'))
    expect((await updateStory(s.id, U1, { author: { kind: 'person', name: 'Hạ Vy' } })).author).toEqual({ id: 'a-ha-vy', name: 'Hạ Vy' })
  })
  it('đổi tên thì tìm và lọc được theo tên mới', async () => {
    await updateStory('kiem-tam-id', U1, { author: group('Thử Tên') })
    expect((await queryStories({ q: 'nhom thu ten' })).items.map((s) => s.id)).toEqual(['kiem-tam-id'])
    expect((await queryStories({ author: 'Nhóm Thử Tên' })).items.map((s) => s.id)).toEqual(['kiem-tam-id'])
    expect((await searchAuthors('thử tên')).map((a) => a.name)).toEqual(['Nhóm Thử Tên'])
  })
  it('admin mở form rồi lưu lại truyện của người khác: tên không đổi', async () => {
    const before = (await getRepo().findStoryById('hai-tac-id'))!.author
    expect((await updateStory('hai-tac-id', ADMIN, await getAuthorStory('hai-tac-id', ADMIN))).author).toEqual(before)
  })
  it('tên sai độ dài: lỗi ở trường author, truyện không đổi', async () => {
    const bad = { author: group('a') }, err = { status: 400, fields: { author: 'Tên tác giả dài 2–50 ký tự' } }
    await expect(createStory(U1, { ...storyInput, ...bad })).rejects.toMatchObject(err)
    await expect(updateStory('kiem-tam-id', U1, { title: 'Khác', ...bad })).rejects.toMatchObject(err)
    expect((await getRepo().findStoryById('kiem-tam-id'))!.title).not.toBe('Khác')
  })
  it('đổi tên mặc định không đổi truyện đã tạo', async () => {
    const s = await createStory(U1, storyInput)
    await updateProfile(U1, { author: group('Gió Bắc') })
    expect((await getRepo().findStoryById(s.id))!.author.name).toBe('Minh An')
  })
})

describe('truyện trùng tên', () => {
  const slugs = async (title: string, type: 'text' | 'comic' = 'text', viewer: Me = U1) => (await findSameTitle(viewer, { title, type })).map((s) => s.slug)
  it('không phân biệt dấu, hoa thường, khoảng trắng; phải trùng cả tên và cùng loại; truyện cũ trước', async () => {
    const same = await slugs('  mua HA  nam ay ')
    expect(same).toHaveLength(2)
    expect(same[0]).toBe('mua-ha-nam-ay')
    expect(await slugs('mua ha nam ay', 'comic')).toEqual([])
    expect(await slugs('Mùa Hạ')).toEqual([])
    expect(await slugs('   ')).toEqual([])
  })
  it('tối đa 5 truyện', async () => {
    for (let i = 0; i < 6; i++) await createStory(U1, { ...storyInput, title: 'Sáu Bản' })
    expect(await slugs('Sáu Bản')).toHaveLength(5)
  })
  it('truyện chờ duyệt chỉ chủ truyện và admin thấy', async () => {
    await createStory(U1, { ...storyInput, title: 'Bí Mật Chưa Duyệt' })
    expect(await slugs('Bí Mật Chưa Duyệt')).toHaveLength(1)
    expect(await slugs('Bí Mật Chưa Duyệt', 'text', KHAC)).toEqual([])
    expect(await slugs('Bí Mật Chưa Duyệt', 'text', ADMIN)).toHaveLength(1)
  })
})
