import { z } from 'zod'
import type { Me } from '@truyenoi/api/types'
import { POST as presignRoute } from '@/app/api/v1/uploads/presign/route'
import { getRepo } from '@/server/repo'
import { checkUsageAlerts } from '@/server/services/alerts'
import { createChapter, updateChapter } from '@/server/services/author'
import { authorQuotas, storageUsage } from '@/server/services/usage'

let viewer: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => viewer }))
// No CF_* env in tests, so the real module would always say 0; the worker alert needs a number.
const worker = vi.hoisted(() => ({ requests: 0 }))
vi.mock('@/server/cloudflare', () => ({ workerRequestsToday: async () => worker.requests }))
// The test bucket holds no backups; the size is set per test instead.
const backups = vi.hoisted(() => ({ bytes: 0 }))
vi.mock('@/server/storage', async (orig) => ({ ...(await orig<typeof import('@/server/storage')>()), backupBytes: async () => backups.bytes }))

const U1: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'author', showAdult: false, readerSettings: null }
const GiB = 1024 ** 3
const DB_FULL = 0.9 * 0.5 * GiB
const BLOCKED = { status: 503, code: 'UPLOAD_BLOCKED', message: 'Bộ nhớ hệ thống sắp đầy, tạm thời chưa thể lưu nội dung chương' }
const TEXT = {
  r2: 'Kho ảnh và audio đã dùng quá 90% gói miễn phí, hệ thống đang chặn tải lên.',
  db: 'Database đã dùng quá 90% gói miễn phí, hệ thống đang chặn lưu nội dung chương.',
  worker: 'Lượt tải ảnh và audio hôm nay đã quá 90% giới hạn của Worker, hệ thống đang chặn tải lên.',
}

afterEach(() => {
  vi.restoreAllMocks()
  worker.requests = 0
  backups.bytes = 0
})

it('dung lượng tác giả tách ảnh và audio, bỏ tệp orphaned', async () => {
  const repo = getRepo()
  const before = await authorQuotas('u-khac')
  const createdAt = new Date().toISOString()
  const add = async (kind: 'cover' | 'page' | 'audio', sizeBytes: number) => {
    const key = `${kind}/${crypto.randomUUID()}`
    await repo.insertUpload({ key, ownerId: 'u-khac', kind, sizeBytes, createdAt })
    return key
  }
  await add('cover', 100)
  await add('page', 200)
  await add('audio', 300)
  await repo.markUploads([await add('page', 4000), await add('audio', 5000)], 'orphaned')
  await repo.updateUser('u-khac', { audioQuotaBytes: 777 })
  expect(await authorQuotas('u-khac')).toEqual({
    image: { usedBytes: before.image.usedBytes + 300, limitBytes: before.image.limitBytes },
    audio: { usedBytes: before.audio.usedBytes + 300, limitBytes: 777 },
  })
})

it('tổng hệ thống tính cả tệp orphaned (vẫn nằm trên R2), hạn mức tác giả thì không', async () => {
  const repo = getRepo()
  const system = await repo.storageUsed()
  const author = await repo.storageUsed('u-khac')
  const key = `page/${crypto.randomUUID()}`
  await repo.insertUpload({ key, ownerId: 'u-khac', kind: 'page', sizeBytes: 4000, createdAt: new Date().toISOString() })
  await repo.markUploads([key], 'orphaned')
  expect(await repo.storageUsed()).toEqual({ image: system.image + 4000, audio: system.audio })
  expect(await repo.storageUsed('u-khac')).toEqual(author)
})

it('tệp sao lưu tính vào tổng R2: cùng ảnh và audio đủ 90% thì chặn tải lên và báo admin', async () => {
  const repo = getRepo()
  vi.spyOn(repo, 'storageUsed').mockResolvedValue({ image: 5 * GiB, audio: 3 * GiB })
  expect((await storageUsage()).blocked).toEqual([])
  backups.bytes = GiB
  const u = await storageUsage()
  expect(u.r2).toEqual({ imageBytes: 5 * GiB, audioBytes: 3 * GiB, backupBytes: GiB, limitBytes: 10 * GiB })
  expect(u.blocked).toEqual(['cover', 'page', 'audio', 'banner', 'avatar'])
  await checkUsageAlerts(new Date().toISOString())
  expect(await repo.listAlerts()).toContain('r2')
})

it('DB chạm 90%: tạo chương bị 503 UPLOAD_BLOCKED, sửa tiêu đề vẫn được', async () => {
  const c = await createChapter('kiem-tam-id', U1, { n: 900, title: 'Trước', paragraphs: ['a'] })
  vi.spyOn(getRepo(), 'dbSizeBytes').mockResolvedValue(DB_FULL)
  await expect(createChapter('kiem-tam-id', U1, { n: 901, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject(BLOCKED)
  await expect(updateChapter(c.id, U1, { paragraphs: ['b'] })).rejects.toMatchObject(BLOCKED)
  expect(await updateChapter(c.id, U1, { title: 'Sau', n: 902 })).toMatchObject({ title: 'Sau', n: 902 })
})

it('R2 chạm 90%: presign bị 503 UPLOAD_BLOCKED', async () => {
  viewer = U1
  vi.spyOn(getRepo(), 'storageUsed').mockResolvedValue({ image: 9 * GiB, audio: 0 })
  const r = await presignRoute(new Request('http://x/api/v1/uploads/presign', { method: 'POST', body: JSON.stringify({ kind: 'page', contentType: 'image/webp', sizeBytes: 100, storyId: 'hai-tac-id' }) }))
  expect(r.status).toBe(503)
  expect(z.object({ error: z.object({ code: z.string() }) }).parse(await r.json()).error.code).toBe('UPLOAD_BLOCKED')
})

it('cảnh báo báo mọi admin một lần, xuống dưới 90% rồi vượt lại thì báo lần nữa', async () => {
  const repo = getRepo()
  // The seed has one admin; a second one shows every admin is told.
  await repo.updateUser('u-khac', { role: 'admin' })
  const admins = (await repo.queryUsers({ role: 'admin', page: 1, pageSize: 50 })).rows
  expect(admins.length).toBe(2)
  // The seed already has a welcome system notification, so alerts are told apart by their link.
  const alertTexts = async (userId: string) =>
    (await repo.listNotificationPage(userId, { page: 1, pageSize: 50 })).rows.filter((n) => n.kind === 'system' && n.href === '/quan-tri').map((n) => n.text).sort()
  const now = () => new Date().toISOString()

  vi.spyOn(repo, 'storageUsed').mockResolvedValue({ image: 9 * GiB, audio: 0 })
  const dbSize = vi.spyOn(repo, 'dbSizeBytes').mockResolvedValue(DB_FULL)
  worker.requests = 90_000
  await checkUsageAlerts(now())
  await checkUsageAlerts(now())
  const all = Object.values(TEXT).sort()
  for (const a of admins) expect(await alertTexts(a.id)).toEqual(all)
  expect((await repo.listAlerts()).sort()).toEqual(['db', 'r2', 'worker'])
  // Anyone else gets nothing.
  expect(await alertTexts('u1')).toEqual([])

  dbSize.mockResolvedValue(DB_FULL - 1)
  await checkUsageAlerts(now())
  expect((await repo.listAlerts()).sort()).toEqual(['r2', 'worker'])
  dbSize.mockResolvedValue(DB_FULL)
  await checkUsageAlerts(now())
  for (const a of admins) expect(await alertTexts(a.id)).toEqual([...all, TEXT.db].sort())
})
