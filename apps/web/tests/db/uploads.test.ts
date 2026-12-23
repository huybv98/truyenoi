import sharp from 'sharp'
import { z } from 'zod'
import { sql } from 'drizzle-orm'
import type { Me } from '@truyenoi/api/types'
import { GET as cleanup } from '@/app/api/cron/cleanup/route'
import { POST as presignRoute } from '@/app/api/v1/uploads/presign/route'
import { db } from '@/server/db/client'
import { uploads } from '@/server/db/schema'
import { getRepo, type UploadRow } from '@/server/repo'
import { deleteStory, mergeStory } from '@/server/services/admin'
import { setStoryFlags } from '@/server/services/admin-stories'
import { createChapter, createStory, deleteAuthorChapter, deleteAuthorStory, setChapterAudio, updateChapter, updateStory } from '@/server/services/author'
import { updateProfile } from '@/server/services/profile'
import { headObject, putObject } from '@/server/storage'

// Runs in the per-test rollback transaction, so the session is stubbed instead of signing in through Better Auth.
let viewer: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => viewer }))

const me = (id: string, role: Me['role']): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = me('u1', 'author')
const KHAC = me('u-khac', 'author')
const ADMIN = me('u-thu-ha', 'admin')

const NOT_UPLOADED = 'Tệp chưa được tải lên hoặc không hợp lệ'
const TYPE = { cover: 'image/webp', page: 'image/webp', audio: 'audio/mpeg', banner: 'image/webp', avatar: 'image/webp' } as const
type Kind = keyof typeof TYPE
const HOUR = 3600_000

const webp = async (width = 37, height = 21) => new Uint8Array(await sharp({ create: { width, height, channels: 3, background: '#888' } }).webp().toBuffer())
const uuidKey = (kind: Kind) => `${kind}/${crypto.randomUUID()}.${kind === 'audio' ? 'mp3' : 'webp'}`

function presign(as: Me, kind: Kind, sizeBytes: number, storyId?: string): Promise<Response> {
  viewer = as
  return presignRoute(new Request('http://x/api/v1/uploads/presign', { method: 'POST', body: JSON.stringify({ kind, contentType: TYPE[kind], sizeBytes, storyId }) }))
}
async function presignOk(as: Me, kind: Kind, sizeBytes: number, storyId?: string) {
  const r = await presign(as, kind, sizeBytes, storyId)
  expect(r.status).toBe(200)
  return z.object({ key: z.string(), uploadUrl: z.string() }).parse(await r.json())
}
// The real flow: presign, then PUT through the presigned URL, so its signed type and length are exercised.
async function upload(as: Me, kind: Kind, bytes: Uint8Array<ArrayBuffer>, storyId?: string): Promise<string> {
  const { key, uploadUrl } = await presignOk(as, kind, bytes.length, storyId)
  expect((await fetch(uploadUrl, { method: 'PUT', body: bytes, headers: { 'content-type': TYPE[kind] } })).status).toBe(200)
  return key
}
const statusOf = async (keys: string[]) => Object.fromEntries((await getRepo().findUploads(keys)).map((u) => [u.key, u.status]))
const cron = (authorization?: string) => cleanup(new Request('http://x/api/cron/cleanup', { headers: authorization ? { authorization } : {} }))
const errorCode = async (r: Response) => z.object({ error: z.object({ code: z.string() }) }).parse(await r.json()).error.code

it('presign → tải → tạo chương: trang có kích thước thật, upload thành attached với cỡ thật', async () => {
  const bytes = await webp(37, 21)
  const key = await upload(U1, 'page', bytes, 'hai-tac-id')
  expect((await getRepo().findUploads([key]))[0]).toMatchObject({ ownerId: 'u1', kind: 'page', status: 'pending' })
  const c = await createChapter('hai-tac-id', U1, { n: 900, title: 'Thật', pageKeys: [key] })
  expect((await getRepo().findChapterById(c.id))!.pages).toEqual([{ key, width: 37, height: 21 }])
  expect((await getRepo().findUploads([key]))[0]).toMatchObject({ status: 'attached', sizeBytes: bytes.length })
})

it('danh sách khóa vượt 65535 tham số bind vẫn chạy: khóa đi thành một tham số mảng', async () => {
  // Deleting a story passes every key it owns; a comic with thousands of chapters goes past Postgres' bind-parameter limit.
  const keys = Array.from({ length: 70_000 }, (_, i) => `page/many-${i}.webp`)
  const [real] = keys
  await getRepo().insertUpload({ key: real, ownerId: 'u1', kind: 'page', sizeBytes: 1, createdAt: new Date().toISOString() })
  await getRepo().markUploads(keys, 'orphaned')
  expect((await getRepo().findUploads(keys)).map((u) => [u.key, u.status])).toEqual([[real, 'orphaned']])
})

it('presigned PUT sai cỡ đã ký bị kho từ chối', async () => {
  const { uploadUrl } = await presignOk(U1, 'page', 100, 'hai-tac-id')
  expect((await fetch(uploadUrl, { method: 'PUT', body: new Uint8Array(150), headers: { 'content-type': 'image/webp' } })).status).toBe(403)
})

it('presigned PUT sai Content-Type đã ký bị kho từ chối', async () => {
  const bytes = await webp()
  const { uploadUrl } = await presignOk(U1, 'page', bytes.length, 'hai-tac-id')
  expect((await fetch(uploadUrl, { method: 'PUT', body: bytes, headers: { 'content-type': 'image/png' } })).status).toBe(403)
})

it('khóa sai loại (khóa bìa dùng làm trang) bị 400', async () => {
  const key = await upload(U1, 'cover', await webp(), 'hai-tac-id')
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [key] })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', fields: { pageKeys: NOT_UPLOADED } })
})

it('URL presign ký đúng loại và cỡ, không kèm checksum của thân rỗng', async () => {
  // RustFS ignores a checksum parameter, but S3 and R2 would reject every non-empty upload against the empty-body CRC32.
  const q = new URL((await presignOk(U1, 'page', 100, 'hai-tac-id')).uploadUrl).searchParams
  expect(q.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host')
  expect([...q.keys()].filter((k) => /checksum/i.test(k))).toEqual([])
})

it('admin tải bìa cho truyện của tác giả: dung lượng tính cho chủ truyện', async () => {
  const repo = getRepo()
  const adminBefore = await repo.storageUsed('u-thu-ha')
  const bytes = await webp(60, 80)
  // Declared bigger than the file: the stored size must be the measured one.
  const { key } = await presignOk(ADMIN, 'cover', bytes.length + 500, 'kiem-tam-id')
  await putObject(key, bytes, 'image/webp')
  expect((await repo.findUploads([key]))[0].ownerId).toBe('u1')
  await updateStory('kiem-tam-id', ADMIN, { coverKey: key })
  expect((await repo.findUploads([key]))[0]).toMatchObject({ ownerId: 'u1', status: 'attached', sizeBytes: bytes.length })
  expect((await repo.findStoryById('kiem-tam-id'))!.coverKey).toBe(key)
  expect(await repo.storageUsed('u-thu-ha')).toEqual(adminBefore)
})

it('khóa của người khác bị 400', async () => {
  // No storyId: billed to the uploader, u-khac, not to the owner of hai-tac.
  const key = await upload(KHAC, 'page', await webp())
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [key] }))
    .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', fields: { pageKeys: NOT_UPLOADED } })
  // Presigned but never uploaded, and never presigned at all.
  const { key: empty } = await presignOk(U1, 'page', 100, 'hai-tac-id')
  for (const k of [empty, uuidKey('page')]) {
    await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [k] })).rejects.toMatchObject({ status: 400, fields: { pageKeys: NOT_UPLOADED } })
  }
})

it('tệp rỗng (0 byte) bị 400 như chưa tải lên, không phải 500', async () => {
  const { key } = await presignOk(U1, 'page', 100, 'hai-tac-id')
  await putObject(key, new Uint8Array(0), 'image/webp')
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [key] })).rejects.toMatchObject({ status: 400, fields: { pageKeys: NOT_UPLOADED } })
})

it('khóa đã gắn ở chương khác bị 400', async () => {
  const key = await upload(U1, 'page', await webp(), 'hai-tac-id')
  await createChapter('hai-tac-id', U1, { n: 900, title: 'a', pageKeys: [key] })
  await expect(createChapter('hai-tac-id', U1, { n: 901, title: 'b', pageKeys: [key] })).rejects.toMatchObject({ status: 400, fields: { pageKeys: NOT_UPLOADED } })
})

it('tệp thật lớn hơn giới hạn trang thì 413 và upload thành orphaned', async () => {
  const { key } = await presignOk(U1, 'page', 500_000, 'hai-tac-id')
  // A valid WebP header followed by padding: only the size is wrong, as if the store ignored the signed length.
  const big = new Uint8Array(1.5 * 1024 ** 2)
  big.set(await webp())
  await putObject(key, big, 'image/webp')
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [key] })).rejects.toMatchObject({ status: 413, code: 'QUOTA_EXCEEDED' })
  expect(await statusOf([key])).toEqual({ [key]: 'orphaned' })
})

it('ảnh PNG đặt tên .webp bị 400 "Ảnh phải là WebP"', async () => {
  const png = new Uint8Array(await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).png().toBuffer())
  const key = await upload(U1, 'page', png, 'hai-tac-id')
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'x', pageKeys: [key] })).rejects.toMatchObject({ status: 400, fields: { pageKeys: 'Ảnh phải là WebP' } })
})

it('bỏ một trang khi sửa chương: tệp thành orphaned, cron xóa object và dòng', async () => {
  const k1 = await upload(U1, 'page', await webp(), 'hai-tac-id')
  const k2 = await upload(U1, 'page', await webp(), 'hai-tac-id')
  const c = await createChapter('hai-tac-id', U1, { n: 900, title: 'a', pageKeys: [k1, k2] })
  await updateChapter(c.id, U1, { pageKeys: [k1] })
  expect(await statusOf([k1, k2])).toEqual({ [k1]: 'attached', [k2]: 'orphaned' })
  const r = await cron('Bearer test-cron')
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ deleted: 1 })
  expect(await headObject(k2)).toBeNull()
  expect(await headObject(k1)).not.toBeNull()
  expect(await statusOf([k1, k2])).toEqual({ [k1]: 'attached' })
})

it('khóa còn được chương khác dùng thì không bị orphaned khi một chương bỏ nó', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  // A fresh key, so the two chapters below are its only references (seed keys are also used by seeded chapters).
  const shared = uuidKey('page')
  await repo.insertUpload({ key: shared, ownerId: 'u1', kind: 'page', sizeBytes: 10, createdAt: now })
  const page = { key: shared, width: 360, height: 480 }
  const other = { key: 'page/seed-c-sea-1.webp', width: 360, height: 480 }
  const a = await repo.insertChapter({ storyId: 'hai-tac-id', n: 900, title: 'a', pages: [page, other], now })
  const b = await repo.insertChapter({ storyId: 'hai-tac-id', n: 901, title: 'b', pages: [page], now })
  expect(await statusOf([shared])).toEqual({ [shared]: 'attached' })
  await repo.updateChapter(a.id, { pages: [other], now })
  expect(await statusOf([shared])).toEqual({ [shared]: 'attached' })
  // Even if something marks it orphaned by mistake, cleanup re-checks references and never lists it.
  await repo.markUploads([shared], 'orphaned')
  expect(await repo.listCleanup(new Date(Date.now() + 48 * HOUR).toISOString())).not.toContain(shared)
  await repo.updateChapter(b.id, { pages: [other], now })
  expect(await statusOf([shared])).toEqual({ [shared]: 'orphaned' })
  expect(await repo.listCleanup(now)).toContain(shared)
})

it('đổi audio hoặc gỡ audio: tệp cũ thành orphaned', async () => {
  const k1 = await upload(U1, 'audio', new Uint8Array(3000), 'kiem-tam-id')
  const k2 = await upload(U1, 'audio', new Uint8Array(2000), 'kiem-tam-id')
  const a = await setChapterAudio('kiem-tam-id:1', U1, { key: k1, durationSec: 30, sizeBytes: 3000 })
  expect(a.url).toContain(k1)
  expect(await statusOf([k1])).toEqual({ [k1]: 'attached' })
  await setChapterAudio('kiem-tam-id:1', U1, { key: k2, durationSec: 20, sizeBytes: 2000 })
  expect(await statusOf([k1, k2])).toEqual({ [k1]: 'orphaned', [k2]: 'attached' })
  await getRepo().setChapterAudio('kiem-tam-id:1', null, new Date().toISOString())
  expect(await statusOf([k2])).toEqual({ [k2]: 'orphaned' })
})

it('audio lưu cỡ đo được, không phải cỡ khai', async () => {
  const { key } = await presignOk(U1, 'audio', 5000, 'kiem-tam-id')
  // Put directly, as if the store ignored the signed length.
  await putObject(key, new Uint8Array(3000), 'audio/mpeg')
  expect((await setChapterAudio('kiem-tam-id:1', U1, { key, durationSec: 30, sizeBytes: 5000 })).sizeBytes).toBe(3000)
  // Saving again with the same key keeps the measured size.
  expect((await setChapterAudio('kiem-tam-id:1', U1, { key, durationSec: 31, sizeBytes: 5000 })).sizeBytes).toBe(3000)
})

it('xóa truyện hoặc gộp truyện: tệp riêng của truyện thành orphaned', async () => {
  const input = { type: 'comic' as const, translated: false, genres: ['tien-hiep'], status: 'ongoing' as const, description: '' }
  const ids: string[] = []
  const keys: string[] = []
  for (const title of ['Xóa Đi', 'Gộp Đi']) {
    const cover = await upload(U1, 'cover', await webp())
    const s = await createStory(U1, { ...input, title, coverKey: cover })
    const pageKey = await upload(U1, 'page', await webp(), s.id)
    await createChapter(s.id, U1, { n: 1, title: 'a', pageKeys: [pageKey] })
    ids.push(s.id)
    keys.push(cover, pageKey)
  }
  expect(Object.values(await statusOf(keys))).toEqual(['attached', 'attached', 'attached', 'attached'])
  await deleteStory(ids[0], ADMIN)
  await mergeStory(ids[1], 'hai-tac-id', ADMIN)
  expect(Object.values(await statusOf(keys))).toEqual(['orphaned', 'orphaned', 'orphaned', 'orphaned'])
})

it('cron kiểm lại lúc xóa: khóa được gắn sau khi đã liệt kê thì giữ cả dòng lẫn object', async () => {
  const repo = getRepo()
  const key = uuidKey('page')
  const bytes = await webp()
  await repo.insertUpload({ key, ownerId: 'u1', kind: 'page', sizeBytes: bytes.length, createdAt: new Date(Date.now() - 25 * HOUR).toISOString() })
  await putObject(key, bytes, 'image/webp')
  const stale = await repo.listCleanup(new Date().toISOString())
  expect(stale).toEqual([key])
  // A save attaches the key between the cron's listing and its delete.
  await repo.insertChapter({ storyId: 'hai-tac-id', n: 900, title: 'a', pages: [{ key, width: 37, height: 21 }], now: new Date().toISOString() })
  const listed = vi.spyOn(repo, 'listCleanup').mockResolvedValueOnce(stale)
  try {
    const r = await cron('Bearer test-cron')
    expect(await r.json()).toEqual({ deleted: 0 })
  } finally {
    listed.mockRestore()
  }
  expect(await statusOf([key])).toEqual({ [key]: 'attached' })
  expect(await headObject(key)).toEqual({ sizeBytes: bytes.length })
})

it('ghi trỏ tới khóa đã bị dọn (không còn dòng uploads) thì 400 và cả lần ghi rollback', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  // Losing the race to cleanup is the same outcome for the author as a key never uploaded, so it gets that 400, not a 500.
  await expect(repo.insertChapter({ storyId: 'hai-tac-id', n: 900, title: 'a', pages: [{ key: uuidKey('page'), width: 1, height: 1 }], now }))
    .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: NOT_UPLOADED })
  expect(await repo.findChapter('hai-tac-id', 900)).toBeNull()
})

it('tệp kho chưa xóa được ghi lại thành orphaned, không tính cho ai, lần dọn sau lấy lại', async () => {
  const repo = getRepo()
  const key = uuidKey('page')
  const createdAt = new Date(Date.now() - 2 * HOUR).toISOString()
  // As deleteUploads returned it: owner and status are dropped on the way back.
  const deleted: UploadRow = { key, ownerId: 'u1', kind: 'page', sizeBytes: 10, status: 'pending', createdAt }
  await repo.insertOrphans([deleted])
  expect(await repo.findUploads([key])).toEqual([{ key, ownerId: null, kind: 'page', sizeBytes: 10, status: 'orphaned', createdAt }])
  expect(await repo.listCleanup(new Date().toISOString())).toContain(key)
})

it('pending quá 24 giờ bị dọn, pending mới thì giữ', async () => {
  const repo = getRepo()
  const now = Date.now()
  const [old, fresh] = [uuidKey('page'), uuidKey('page')]
  await repo.insertUpload({ key: old, ownerId: 'u1', kind: 'page', sizeBytes: 10, createdAt: new Date(now - 25 * HOUR).toISOString() })
  await repo.insertUpload({ key: fresh, ownerId: 'u1', kind: 'page', sizeBytes: 10, createdAt: new Date(now - 23 * HOUR).toISOString() })
  const listed = await repo.listCleanup(new Date(now).toISOString())
  expect(listed).toContain(old)
  expect(listed).not.toContain(fresh)
  expect((await cron('Bearer test-cron')).status).toBe(200)
  expect(await statusOf([old, fresh])).toEqual({ [fresh]: 'pending' })
})

it('mỗi lần dọn lấy tối đa 1000 khóa, để câu xóa không vượt giới hạn tham số của Postgres', async () => {
  const createdAt = new Date()
  await db().insert(uploads).values(Array.from({ length: 1001 }, () => ({ key: uuidKey('page'), ownerId: 'u1', kind: 'page' as const, sizeBytes: 1, status: 'orphaned' as const, createdAt })))
  expect(await getRepo().listCleanup(createdAt.toISOString())).toHaveLength(1000)
})

it('presign thứ hai vượt hạn mức vì tính cả pending', async () => {
  const repo = getRepo()
  await repo.updateUser('u-khac', { imageQuotaBytes: (await repo.storageUsed('u-khac')).image + 1024 ** 2 })
  expect((await presign(KHAC, 'page', 600 * 1024)).status).toBe(200)
  const second = await presign(KHAC, 'page', 600 * 1024)
  expect(second.status).toBe(413)
  expect(await errorCode(second)).toBe('QUOTA_EXCEEDED')
})

it('khai cỡ nhỏ hơn tệp thật: dung lượng tính cỡ khai lúc chờ, lúc gắn tính cỡ thật', async () => {
  const repo = getRepo()
  const used = (await repo.storageUsed('u1')).image
  await repo.updateUser('u1', { imageQuotaBytes: used + 500_000 })
  // A valid WebP header padded to the wanted size, put directly as if the store ignored the signed length.
  const padded = async (size: number) => { const b = new Uint8Array(size); b.set(await webp()); return b }
  const { key: big } = await presignOk(U1, 'page', 100_000, 'hai-tac-id')
  // Spec 6.6: used space is every upload not orphaned, so the pending file counts at its declared size.
  expect((await repo.storageUsed('u1')).image).toBe(used + 100_000)
  await putObject(big, await padded(600_000), 'image/webp')
  await expect(createChapter('hai-tac-id', U1, { n: 900, title: 'a', pageKeys: [big] })).rejects.toMatchObject({ status: 413, code: 'QUOTA_EXCEEDED' })
  expect(await statusOf([big])).toEqual({ [big]: 'orphaned' })
  // 450 KB fits in 500 KB only if the declared 100 KB already in storageUsed is swapped for the measured size, not added to it.
  const { key: fits } = await presignOk(U1, 'page', 100_000, 'hai-tac-id')
  await putObject(fits, await padded(450_000), 'image/webp')
  await createChapter('hai-tac-id', U1, { n: 900, title: 'a', pageKeys: [fits] })
  expect((await repo.storageUsed('u1')).image).toBe(used + 450_000)
})

it('cron sai hoặc thiếu Bearer thì 401', async () => {
  for (const auth of [undefined, 'Bearer sai', 'test-cron', 'bearer test-cron']) {
    const r = await cron(auth)
    expect(r.status).toBe(401)
    expect(await errorCode(r)).toBe('UNAUTHENTICATED')
  }
})

describe('banner', () => {
  it('chỉ admin xin được URL tải banner, và phải kèm truyện', async () => {
    expect((await presign(U1, 'banner', 1000, 'hai-tac-id')).status).toBe(403)
    expect((await presign(ADMIN, 'banner', 1000)).status).toBe(400)
    expect((await presign(ADMIN, 'banner', 1024 ** 2 + 1, 'hai-tac-id')).status).toBe(413)
  })
  it('admin đặt banner: tính vào hạn mức ảnh của chủ truyện; đổi banner thì ảnh cũ thành orphaned, gỡ thì ảnh mới cũng vậy', async () => {
    const before = (await getRepo().storageUsed('u1')).image
    const bytes = await webp(1500, 500)
    const a = await upload(ADMIN, 'banner', bytes, 'hai-tac-id')
    expect((await getRepo().findUploads([a]))[0]).toMatchObject({ ownerId: 'u1', kind: 'banner' })
    // Pending at its declared size, already on the owner's image quota.
    expect((await getRepo().storageUsed('u1')).image).toBe(before + bytes.length)
    const s = await setStoryFlags('hai-tac-id', { bannerKey: a }, ADMIN)
    expect(s.bannerUrl).toContain(a)
    const old = (await getRepo().findUploads([a]))[0]
    expect(old.status).toBe('attached')
    const b = await upload(ADMIN, 'banner', await webp(1200, 400), 'hai-tac-id')
    await setStoryFlags('hai-tac-id', { bannerKey: b }, ADMIN)
    expect(await statusOf([a, b])).toEqual({ [a]: 'orphaned', [b]: 'attached' })
    expect((await setStoryFlags('hai-tac-id', { bannerKey: null }, ADMIN)).bannerUrl).toBeNull()
    expect(await statusOf([b])).toEqual({ [b]: 'orphaned' })
  })
  it('banner không đúng 3:1 bị 400 và có thể dọn ngay', async () => {
    const key = await upload(ADMIN, 'banner', await webp(1000, 500), 'hai-tac-id')
    await expect(setStoryFlags('hai-tac-id', { bannerKey: key }, ADMIN)).rejects.toMatchObject({ status: 400, fields: { bannerKey: 'Ảnh banner phải có tỉ lệ 3:1' } })
    expect(await statusOf([key])).toEqual({ [key]: 'orphaned' })
  })
  it('xóa truyện giải phóng banner', async () => {
    const key = await upload(ADMIN, 'banner', await webp(1500, 500), 'hai-tac-id')
    await setStoryFlags('hai-tac-id', { bannerKey: key }, ADMIN)
    await deleteStory('hai-tac-id', ADMIN)
    expect(await statusOf([key])).toEqual({ [key]: 'orphaned' })
  })
})

describe('avatar', () => {
  const READER = me('u-kiem-khach', 'reader')
  it('độc giả đặt ảnh đại diện: không tính vào hạn mức, ảnh cũ thành orphaned khi đổi, gỡ thì ảnh mới cũng vậy', async () => {
    const before = await getRepo().storageUsed('u-kiem-khach')
    const a = await upload(READER, 'avatar', await webp(256, 256))
    expect((await getRepo().findUploads([a]))[0]).toMatchObject({ ownerId: 'u-kiem-khach', kind: 'avatar' })
    expect(await getRepo().storageUsed('u-kiem-khach')).toEqual(before)
    const m = await updateProfile(READER, { avatarKey: a })
    expect(m.avatarUrl).toContain(a)
    expect(await statusOf([a])).toEqual({ [a]: 'attached' })
    const b = await upload(READER, 'avatar', await webp(256, 256))
    await updateProfile(READER, { avatarKey: b })
    expect(await statusOf([a, b])).toEqual({ [a]: 'orphaned', [b]: 'attached' })
    expect((await updateProfile(READER, { avatarKey: null })).avatarUrl).toBeNull()
    expect(await statusOf([b])).toEqual({ [b]: 'orphaned' })
  })
  it('ảnh không phải 256×256 bị 400 và có thể dọn ngay', async () => {
    const key = await upload(READER, 'avatar', await webp(300, 256))
    await expect(updateProfile(READER, { avatarKey: key })).rejects.toMatchObject({ status: 400, fields: { avatarKey: 'Ảnh đại diện phải là ảnh vuông 256×256' } })
    expect(await statusOf([key])).toEqual({ [key]: 'orphaned' })
  })
  it('ảnh tự tải thắng ảnh Google; gỡ ảnh thì quay về ảnh Google', async () => {
    await db().execute(sql`update "user" set image = 'https://lh3.example.com/g.png' where id = 'u-kiem-khach'`)
    expect((await getRepo().findUser('u-kiem-khach'))?.avatarUrl).toBe('https://lh3.example.com/g.png')
    const a = await upload(READER, 'avatar', await webp(256, 256))
    expect((await updateProfile(READER, { avatarKey: a })).avatarUrl).toContain(a)
    expect((await updateProfile(READER, { avatarKey: null })).avatarUrl).toBe('https://lh3.example.com/g.png')
  })
  it('hệ thống vẫn tính ảnh đại diện vào dung lượng ảnh', async () => {
    const before = (await getRepo().storageUsed()).image
    const bytes = await webp(256, 256)
    await upload(READER, 'avatar', bytes)
    expect((await getRepo().storageUsed()).image).toBe(before + bytes.length)
  })
})

describe('tác giả xóa', () => {
  it('xóa chương giải phóng trang của nó; xóa truyện giải phóng bìa', async () => {
    const s = await createStory(U1, { title: `Xóa ${crypto.randomUUID()}`, type: 'comic', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: '', coverKey: await upload(U1, 'cover', await webp()) })
    const page = await upload(U1, 'page', await webp(), s.id)
    const ch = await createChapter(s.id, U1, { n: 1, title: 'Một', pageKeys: [page] })
    expect(await statusOf([page])).toEqual({ [page]: 'attached' })
    await deleteAuthorChapter(ch.id, U1)
    expect(await statusOf([page])).toEqual({ [page]: 'orphaned' })
    const cover = (await getRepo().findStoryById(s.id))!.coverKey!
    await deleteAuthorStory(s.id, U1)
    expect(await statusOf([cover])).toEqual({ [cover]: 'orphaned' })
  })
})
