import { once } from 'node:events'
import { createServer, type AddressInfo, type Socket } from 'node:net'
import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, stories, user } from '@/server/db/schema'
import type * as Env from '@/server/env'
import type * as MailModule from '@/server/mail'
import { getRepo } from '@/server/repo'
import { sendDigests } from '@/server/services/digest'
import { isUnsubscribeToken } from '@/server/unsubscribe'

interface Mail { to: string; subject: string; text: string; headers?: Record<string, string> }
const h = vi.hoisted(() => ({ sendMail: vi.fn<(m: unknown) => Promise<void>>(), smtp: { url: 'smtp://x', from: 'a@x' } as { url: string; from: string } | undefined, max: 70 }))
vi.mock('@/server/mail', async (original) => ({ ...(await original<object>()), sendMail: h.sendMail }))
vi.mock('@/server/env', async (original) => {
  const real = await original<typeof Env>()
  return { ...real, serverEnv: () => ({ ...real.serverEnv(), smtp: h.smtp, digestDailyMax: h.max }) }
})

const NOW = '2026-12-22T19:00:00.000Z'
const TOMORROW = '2026-12-23T19:00:00.000Z'
const HREF = '/truyen/mua-ha-nam-ay/chuong/5'
const ago = (hours: number) => new Date(Date.parse(NOW) - hours * 3600_000)
const later = () => Date.now() + 60_000
const mails = () => h.sendMail.mock.calls.map(([m]) => m as Mail)
const on = (userId: string, hours = 24) => getRepo().saveNotifySettings(userId, { digestAt: ago(hours).toISOString() })
const digestAt = async (userId: string) => (await getRepo().getNotifySettings(userId))!.digestAt
const notice = (id: string, userId: string, o: Partial<typeof notifications.$inferInsert> = {}) =>
  db().insert(notifications).values({ id, userId, kind: 'new_chapter', text: 'Mùa Hạ Năm Ấy vừa có chương 5.', href: HREF, createdAt: ago(1), ...o })
const emailOf = async (id: string) => (await getRepo().findUser(id))!.email

beforeEach(async () => {
  h.sendMail.mockReset().mockResolvedValue(undefined)
  h.smtp = { url: 'smtp://x', from: 'a@x' }; h.max = 70
  await db().delete(notifications)
})

it('chỉ người đã bật, đã xác minh, có thông báo chưa đọc, đúng loại, trong khoảng', async () => {
  for (const u of ['u1', 'u-khac', 'u-thu-ha', 'u-bao-ngoc', 'u-mai-chi', 'u-duc-huy']) await on(u)
  await notice('a', 'u1')
  await notice('b', 'u-khac'); await db().update(user).set({ emailVerified: false }).where(eq(user.id, 'u-khac'))
  await notice('c', 'u-thu-ha', { read: true })
  await notice('d', 'u-bao-ngoc', { kind: 'reply' }); await getRepo().saveNotifySettings('u-bao-ngoc', { mutedKinds: ['reply'] })
  await notice('e', 'u-mai-chi', { createdAt: ago(25) })
  await notice('f', 'u-duc-huy', { createdAt: ago(-1) })
  await notice('g', 'u-tuan-kiet') // never turned on
  await sendDigests(NOW, later())
  expect(mails().map((m) => m.to)).toEqual([await emailOf('u1')])
  expect(await digestAt('u1')).toBe(NOW)
  expect(await digestAt('u-thu-ha')).toBe(ago(24).toISOString())
})
it('người bị khóa không nhận thư; mở khóa rồi thì nhận', async () => {
  for (const u of ['u1', 'u-duc-huy']) { await on(u); await notice(u, u) }
  await getRepo().banUser('u-duc-huy', NOW)
  await sendDigests(NOW, later())
  expect(mails().map((m) => m.to)).toEqual([await emailOf('u1')])
  await getRepo().updateUser('u-duc-huy', { bannedAt: null })
  await sendDigests(TOMORROW, later())
  expect(mails().slice(1).map((m) => m.to)).toEqual([await emailOf('u-duc-huy')])
})
it('thư: tiêu đề có số, 20 dòng mới nhất kèm link, phần còn lại, link hủy và header', async () => {
  await on('u1')
  for (let i = 1; i <= 23; i++) await notice(`n${i}`, 'u1', { text: `Tin số ${i}.`, createdAt: new Date(ago(2).getTime() + i * 1000) })
  await sendDigests(NOW, later())
  const [m] = mails()
  expect(m.subject).toBe('Bạn có 23 thông báo mới trên Truyện Ơi')
  const lines = m.text.split('\n').filter((l) => l.startsWith('- '))
  expect(lines).toHaveLength(20)
  expect([lines[0], lines[19]]).toEqual(['- Tin số 23.', '- Tin số 4.'])
  expect(m.text).toContain(`http://localhost:3000${HREF}`)
  expect(m.text).toContain('và 3 thông báo khác')
  const link = new URL(/http\S+\/huy-email\?\S+/.exec(m.text)![0])
  expect(isUnsubscribeToken(link.searchParams.get('u')!, link.searchParams.get('t')!)).toBe(true)
  expect(m.headers).toEqual({ 'List-Unsubscribe': `<http://localhost:3000/api/v1/email/unsubscribe${link.search}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' })
})
it('truyện 18+: thư không chứa tên truyện và slug', async () => {
  await on('u1'); await notice('a', 'u1')
  await db().update(stories).set({ adult: true }).where(eq(stories.slug, 'mua-ha-nam-ay'))
  await sendDigests(NOW, later())
  expect(mails()[0].text).toContain('- Truyện bạn theo dõi vừa có chương mới.')
  expect(JSON.stringify(mails()[0])).not.toMatch(/Mùa Hạ|mua-ha-nam-ay/)
})
it('ai chờ lâu nhất đi trước, dừng ở giới hạn ngày; chạy lại cùng ngày không gửi thêm, hôm sau gửi tiếp', async () => {
  h.max = 2
  await on('u1', 24); await on('u-khac', 72); await on('u-thu-ha', 48)
  for (const u of ['u1', 'u-khac', 'u-thu-ha']) await notice(`n-${u}`, u)
  await sendDigests(NOW, later())
  await sendDigests(NOW, later())
  expect(mails().map((m) => m.to)).toEqual([await emailOf('u-khac'), await emailOf('u-thu-ha')])
  await sendDigests(TOMORROW, later())
  expect(mails()[2].to).toBe(await emailOf('u1'))
  expect(mails()).toHaveLength(3)
})
it('hai lần cron đọc cùng danh sách: mỗi người vẫn chỉ một thư', async () => {
  await on('u1'); await notice('a', 'u1')
  const rows = await getRepo().listDigests(70, NOW)
  const list = vi.spyOn(getRepo(), 'listDigests').mockResolvedValue(rows)
  await sendDigests(NOW, later())
  await sendDigests(NOW, later())
  list.mockRestore()
  expect(mails()).toHaveLength(1)
})
it('địa chỉ bị từ chối: xuống cuối hàng, người sau vẫn nhận', async () => {
  await on('u-khac', 72); await on('u1')
  await notice('a', 'u-khac'); await notice('b', 'u1')
  h.sendMail.mockRejectedValueOnce(Object.assign(new Error('550'), { code: 'EENVELOPE', command: 'RCPT TO' }))
  await sendDigests(NOW, later())
  expect(await digestAt('u-khac')).toBe(NOW)
  expect(mails()).toHaveLength(2)
  expect(await digestAt('u1')).toBe(NOW)
})
it('lỗi máy chủ: giữ nguyên digest_at và dừng lượt; log không có địa chỉ email', async () => {
  await on('u-khac', 72); await on('u1')
  await notice('a', 'u-khac'); await notice('b', 'u1')
  h.sendMail.mockRejectedValue(Object.assign(new Error('hết hạn mức'), { code: 'EENVELOPE', command: 'MAIL FROM' }))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await sendDigests(NOW, later())
  expect(mails()).toHaveLength(1)
  expect(await digestAt('u-khac')).toBe(ago(72).toISOString())
  expect(JSON.stringify(log.mock.calls)).not.toContain(await emailOf('u-khac'))
  log.mockRestore()
})
it('quá hạn thời gian thì không gửi thêm', async () => {
  await on('u1'); await notice('a', 'u1')
  await sendDigests(NOW, Date.now() - 1)
  expect(mails()).toEqual([])
  expect(await digestAt('u1')).toBe(ago(24).toISOString())
})
it('thiếu SMTP hoặc giới hạn 0: không gửi, không đổi gì', async () => {
  await on('u1'); await notice('a', 'u1')
  h.smtp = undefined
  await sendDigests(NOW, later())
  h.smtp = { url: 'smtp://x', from: 'a@x' }; h.max = 0
  await sendDigests(NOW, later())
  expect(mails()).toEqual([])
  expect(await digestAt('u1')).toBe(ago(24).toISOString())
})
it('người dùng tắt giữa lượt: không bị bật lại', async () => {
  await on('u1'); await notice('a', 'u1')
  h.sendMail.mockImplementation(async () => { await getRepo().saveNotifySettings('u1', { digestAt: null }) })
  await sendDigests(NOW, later())
  expect(await digestAt('u1')).toBeNull()
})

// Only setTimeout is faked: the database and the sockets below stay real.
const passTime = async (run: Promise<void>, ready: () => void, ms: number) => {
  try {
    await vi.waitFor(ready)
    await vi.advanceTimersByTimeAsync(ms)
  } finally {
    vi.useRealTimers()
  }
  await run
}
it('máy chủ thư trả lời quá 10 giây: thư có thể đã đi, nên không gửi lại người đó hôm sau; lượt vẫn dừng', async () => {
  await on('u-khac', 72); await on('u1')
  await notice('a', 'u-khac'); await notice('b', 'u1')
  h.sendMail.mockReturnValueOnce(new Promise(() => {}))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await passTime(sendDigests(NOW, later()), () => { expect(mails()).toHaveLength(1) }, 10_000)
  expect(log).toHaveBeenCalledOnce()
  log.mockRestore()
  expect(mails()).toHaveLength(1)
  expect(await digestAt('u-khac')).toBe(NOW)
  expect(await digestAt('u1')).toBe(ago(24).toISOString())
})

describe('với máy chủ SMTP trên máy này', () => {
  let sockets: Socket[] = []
  let ended = 0
  let greet = true
  let refuse = ''
  const got: string[] = []
  // The least SMTP that nodemailer needs to hand over a mail.
  const smtp = createServer((c) => {
    sockets.push(c)
    c.on('close', () => { ended++ }).on('error', () => {})
    if (!greet) return
    c.write('220 x\r\n')
    let inData = false
    c.on('data', (part) => {
      for (const line of part.toString().split('\r\n')) {
        if (inData) { if (line === '.') { inData = false; c.write('250 ok\r\n') } continue }
        if (line === 'DATA') { inData = true; c.write('354 go\r\n') }
        else if (line.startsWith('RCPT TO:')) { const to = /<(.+?)>/.exec(line)![1]; got.push(to); c.write(to === refuse ? '550 no\r\n' : '250 ok\r\n') }
        else if (line) c.write('250 ok\r\n')
      }
    })
  })
  beforeAll(async () => { smtp.listen(0, '127.0.0.1'); await once(smtp, 'listening') })
  afterAll(() => { smtp.close() })
  beforeEach(async () => {
    sockets = []; ended = 0; greet = true; refuse = ''; got.length = 0
    h.smtp = { url: `smtp://127.0.0.1:${(smtp.address() as AddressInfo).port}`, from: 'a@x' }
    const real = await vi.importActual<typeof MailModule>('@/server/mail')
    h.sendMail.mockImplementation(real.sendMail as (m: unknown) => Promise<void>)
    await on('u-khac', 72); await on('u-thu-ha', 48); await on('u1')
    for (const u of ['u-khac', 'u-thu-ha', 'u1']) await notice(`n-${u}`, u)
  })
  afterEach(() => { for (const c of sockets) c.destroy() })

  it('cả lượt dùng một kết nối, kể cả sau một địa chỉ bị từ chối, và đóng nó khi xong', async () => {
    refuse = await emailOf('u-khac')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await sendDigests(NOW, later())
    log.mockRestore()
    expect(got).toEqual(await Promise.all(['u-khac', 'u-thu-ha', 'u1'].map(emailOf)))
    expect(sockets).toHaveLength(1)
    await vi.waitFor(() => { expect(ended).toBe(1) })
  })
  it('lượt bị ngắt vì cơ sở dữ liệu lỗi: kết nối vẫn được đóng', async () => {
    const finish = vi.spyOn(getRepo(), 'finishDigest').mockRejectedValueOnce(new Error('mất DB'))
    await expect(sendDigests(NOW, later())).rejects.toThrow('mất DB')
    finish.mockRestore()
    expect(sockets).toHaveLength(1)
    await vi.waitFor(() => { expect(ended).toBe(1) })
  })
  it('máy chủ không chào: lỗi chắc chắn trước giới hạn 10 giây, không ai mất bản tóm tắt', async () => {
    greet = false
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await passTime(sendDigests(NOW, later()), () => { expect(sockets).toHaveLength(1) }, 11_000)
    log.mockRestore()
    expect(mails()).toHaveLength(1)
    expect(await digestAt('u-khac')).toBe(ago(72).toISOString())
  })
})
