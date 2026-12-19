import { isMockMode } from '@/server/repo'
import { limitGuestApi } from '@/server/rate-limit'
import { gateChapterRead } from '@/server/services/read-limit'

const TOO_FAST = { status: 429, message: 'Bạn đọc quá nhanh, thử lại sau ít phút' }
const minute = (base: number, m: number) => new Date(base + m * 60_000)
// A fixed clock at the start of an hour: the fixed windows never roll over mid-test.
const BASE = Date.UTC(2026, 11, 19, 10, 0, 0)

it.runIf(isMockMode())('chế độ giả không bao giờ chặn đọc', async () => {
  for (let n = 1; n <= 70; n++) await gateChapterRead('u1', 's', n, minute(BASE, 0))
})

it.skipIf(isMockMode())('60 chương khác nhau mỗi phút; mở lại chương đã đọc không tính; chương bị chặn thử lại vẫn bị chặn', async () => {
  const who = `u-${crypto.randomUUID()}`
  for (let n = 1; n <= 60; n++) await gateChapterRead(who, 's', n, minute(BASE, 0))
  // The prefetched chapter opened again, a reload, or listening to a chapter just read.
  await gateChapterRead(who, 's', 60, minute(BASE, 0))
  await gateChapterRead(who, 's', 1, minute(BASE, 0))
  await expect(gateChapterRead(who, 's', 61, minute(BASE, 0))).rejects.toMatchObject(TOO_FAST)
  await expect(gateChapterRead(who, 's', 61, minute(BASE, 0))).rejects.toMatchObject(TOO_FAST)
  // Another reader is not affected; the next minute is open again.
  await gateChapterRead(`u-${crypto.randomUUID()}`, 's', 61, minute(BASE, 0))
  await gateChapterRead(who, 's', 61, minute(BASE, 1))
})

it.skipIf(isMockMode())('600 chương mỗi giờ', async () => {
  const who = `u-${crypto.randomUUID()}`
  for (let n = 1; n <= 600; n++) await gateChapterRead(who, 's', n, minute(BASE, Math.floor((n - 1) / 50)))
  await expect(gateChapterRead(who, 's', 601, minute(BASE, 30))).rejects.toMatchObject(TOO_FAST)
}, 120_000)

it.skipIf(isMockMode())('khách gọi GET /api/v1: 120 mỗi phút mỗi IP; có cookie phiên hoặc không phải GET thì không tính', async () => {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`
  const req = (init: RequestInit = {}) => new Request('http://x/api/v1/stories', { ...init, headers: { 'x-forwarded-for': `${ip}, 10.0.0.1`, ...init.headers } })
  const now = minute(BASE, 0)
  for (let i = 0; i < 120; i++) await limitGuestApi(req(), now)
  await expect(limitGuestApi(req(), now)).rejects.toMatchObject({ status: 429 })
  await limitGuestApi(req({ headers: { cookie: 'better-auth.session_token=abc' } }), now)
  await limitGuestApi(req({ method: 'POST' }), now)
  await limitGuestApi(new Request('http://x/api/auth/get-session', { headers: { 'x-forwarded-for': ip } }), now)
})
