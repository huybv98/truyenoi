// @vitest-environment node
import { GET as home } from '@/app/api/v1/home/route'
import { GET as story } from '@/app/api/v1/stories/[slug]/route'
import { GET as related } from '@/app/api/v1/stories/[slug]/related/route'
import { getChapter } from '@/server/services/chapters'
import { GET as audio } from '@/app/api/v1/stories/[slug]/chapters/[n]/audio/route'
import { GET as genres } from '@/app/api/v1/genres/route'
import { GET as library } from '@/app/api/v1/me/library/route'
import { GET as notifications } from '@/app/api/v1/me/notifications/route'
import { GET as dashboard } from '@/app/api/v1/author/dashboard/route'
import { GET as authorChapters } from '@/app/api/v1/author/stories/[id]/chapters/route'
import { GET as overview } from '@/app/api/v1/admin/overview/route'
import { GET as users } from '@/app/api/v1/admin/users/route'
import { GET as duplicates } from '@/app/api/v1/admin/duplicates/route'
import { GET as me } from '@/app/api/v1/me/route'
import { PUT as settings } from '@/app/api/v1/me/settings/route'
import { PUT as readerSettings } from '@/app/api/v1/me/reader-settings/route'
import { GET as stories } from '@/app/api/v1/stories/route'
import { resetMockState } from '@/server/mock/repo'

let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))

beforeEach(() => { resetMockState(); cookie = undefined; delete process.env.MOCK })

const get = (path = '') => new Request(`http://x/${path}`)
const slugCtx = (slug: string) => ({ params: Promise.resolve({ slug }) })
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) })

it('GET /home có 5 hero', async () => {
  const r = await home()
  expect(r.status).toBe(200)
  expect((await r.json()).hero).toHaveLength(5)
})
it('GET /stories/kiem-tam-van-dao 200, slug lạ 404', async () => {
  const r = await story(get(), slugCtx('kiem-tam-van-dao'))
  expect(r.status).toBe(200)
  expect((await r.json()).slug).toBe('kiem-tam-van-dao')
  const miss = await story(get(), slugCtx('khong-co'))
  expect(miss.status).toBe(404)
  expect((await miss.json()).error.code).toBe('NOT_FOUND')
})
it('GET related tối đa 10, không chứa chính nó', async () => {
  const list = await (await related(get(), slugCtx('kiem-tam-van-dao'))).json()
  expect(list.length).toBeGreaterThan(0)
  expect(list.length).toBeLessThanOrEqual(10)
  expect(list.map((s: { slug: string }) => s.slug)).not.toContain('kiem-tam-van-dao')
})
it('GET audio chương 305 có durationSec 60, chương 1 thì 404', async () => {
  const ctx = (n: string) => ({ params: Promise.resolve({ slug: 'kiem-tam-van-dao', n }) })
  const ok = await audio(get(), ctx('305'))
  expect(ok.status).toBe(200)
  expect((await ok.json()).durationSec).toBe(60)
  const no = await audio(get(), ctx('1'))
  expect(no.status).toBe(404)
  expect((await no.json()).error.message).toBe('Chương này chưa có audio')
})
it('GET audio trả thêm tên chương và chương trước/sau có audio', async () => {
  const ctx = (n: string) => ({ params: Promise.resolve({ slug: 'kiem-tam-van-dao', n }) })
  const body = await (await audio(get(), ctx('3'))).json()
  expect(body).toMatchObject({ n: 3, prevN: 2, nextN: 5 })
  expect(body.title).toBe((await getChapter('kiem-tam-van-dao', 3))!.title)
})
it('GET /genres đủ 13', async () => {
  expect(await (await genres()).json()).toHaveLength(13)
})
it('GET /me/library khách 401, tab=abc 400, reader được', async () => {
  expect((await library(get('?tab=reading'))).status).toBe(401)
  cookie = 'reader'
  expect((await library(get('?tab=abc'))).status).toBe(400)
  const r = await library(get())
  expect(r.status).toBe(200)
  expect(Array.isArray(await r.json())).toBe(true)
  expect((await library(get('?tab=following'))).status).toBe(200)
})
it('GET /me/notifications trả Paginated trang 1', async () => {
  cookie = 'reader'
  const r = await notifications(get())
  expect(r.status).toBe(200)
  const body = await r.json()
  expect(body.page).toBe(1)
  expect(body.pageSize).toBe(20)
  expect(Array.isArray(body.items)).toBe(true)
})
it('GET /author/dashboard reader 403, author 200', async () => {
  cookie = 'reader'
  expect((await dashboard()).status).toBe(403)
  cookie = 'author'
  expect((await dashboard()).status).toBe(200)
})
it('GET chương tác giả: truyện người khác 403, status=draft chỉ có nháp', async () => {
  cookie = 'author'
  const own = await authorChapters(get('?status=draft'), idCtx('kiem-tam-id'))
  expect(own.status).toBe(200)
  const body = await own.json()
  expect(body.items.every((c: { status: string }) => c.status === 'draft')).toBe(true)
  const all = await (await authorChapters(get(), idCtx('kiem-tam-id'))).json()
  expect(all.total).toBeGreaterThanOrEqual(body.total)
  expect((await authorChapters(get(), idCtx('long-vuong-id'))).status).toBe(403)
  expect((await authorChapters(get('?status=x'), idCtx('kiem-tam-id'))).status).toBe(400)
})
it('GET /admin/overview author 403, admin 200 có storage', async () => {
  cookie = 'author'
  expect((await overview()).status).toBe(403)
  cookie = 'admin'
  const r = await overview()
  expect(r.status).toBe(200)
  expect((await r.json()).storage).toBeDefined()
})
it('GET /admin/users?role=admin chỉ admin, page=0 thì 400', async () => {
  cookie = 'admin'
  const r = await users(get('?role=admin'))
  expect(r.status).toBe(200)
  const body = await r.json()
  expect(body.items.length).toBeGreaterThan(0)
  expect(body.items.every((u: { role: string }) => u.role === 'admin')).toBe(true)
  expect((await users(get('?page=0'))).status).toBe(400)
})
it('GET /admin/duplicates reader 403, admin 200', async () => {
  cookie = 'reader'
  expect((await duplicates()).status).toBe(403)
  cookie = 'admin'
  const r = await duplicates()
  expect(r.status).toBe(200)
  expect(Array.isArray(await r.json())).toBe(true)
})

it('truyện 18+: ẩn mặc định; PUT /me/settings bật thì /stories, related, /home và /me theo; khách 401', async () => {
  const put = (body: unknown) => new Request('http://x/', { method: 'PUT', body: JSON.stringify(body) })
  const search = async (q: string) => (await (await stories(get(`api/v1/stories?q=${encodeURIComponent(q)}`))).json()) as { total: number; items: { slug: string; adult: boolean }[] }
  const relatedSlugs = async () => ((await (await related(get(), slugCtx('tho-san-bong-dem'))).json()) as { slug: string }[]).map((s) => s.slug)
  expect((await settings(put({ showAdult: true }))).status).toBe(401)
  expect((await search('Đêm Trắng')).total).toBe(0)
  cookie = 'reader'
  expect((await (await me()).json()).showAdult).toBe(false)
  expect((await search('Đêm Trắng')).total).toBe(0)
  expect(await relatedSlugs()).not.toContain('huyet-nguyet-lau')
  expect((await settings(put({}))).status).toBe(400)
  expect((await settings(put({ showAdult: 'có' }))).status).toBe(400)
  const r = await settings(put({ showAdult: true }))
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ showAdult: true })
  expect((await (await me()).json()).showAdult).toBe(true)
  expect((await search('Đêm Trắng')).items).toEqual([expect.objectContaining({ slug: 'dem-trang-sai-gon', adult: true })])
  expect(await relatedSlugs()).toContain('huyet-nguyet-lau')
  expect((await (await home()).json()).updated.some((s: { adult: boolean }) => s.adult)).toBe(true)
  // Story pages stay reachable through the API: the gate is the client's (spec 2026-12-13-pwa-18).
  cookie = undefined
  expect((await (await story(get(), slugCtx('dem-trang-sai-gon'))).json()).adult).toBe(true)
})

it('cài đặt đọc: PUT /me/reader-settings lưu, GET /me trả lại; bản cũ hơn nhận bản đang lưu; khách 401', async () => {
  const put = (body: unknown) => new Request('http://x/', { method: 'PUT', body: JSON.stringify(body) })
  const text = { fontSize: 22, font: 'sans', lineHeight: 2.1, bg: 'black', width: 'lg' }
  expect((await readerSettings(put({ text, updatedAt: '2026-12-13T10:00:00.000Z' }))).status).toBe(401)
  cookie = 'reader'
  expect((await (await me()).json()).readerSettings).toBeNull()
  // Missing or bad updatedAt cannot be ordered: 400. A bad value inside text falls back to its default.
  expect((await readerSettings(put({ text }))).status).toBe(400)
  expect((await readerSettings(put({ text, updatedAt: 'hôm qua' }))).status).toBe(400)
  expect((await readerSettings(put([]))).status).toBe(400)
  const r = await readerSettings(put({ text: { ...text, bg: 'hồng', fontSize: 99 }, comic: { mode: 'page' }, updatedAt: '2026-12-13T10:00:00.000Z' }))
  expect(r.status).toBe(200)
  const saved = {
    text: { ...text, bg: 'paper', fontSize: 28 },
    comic: { gap: false, quality: 'auto', bg: 'black', width: 'md', mode: 'page', direction: 'ltr' },
    updatedAt: '2026-12-13T10:00:00.000Z',
    // Added 2026-12-19: each part's own edit time.
    textUpdatedAt: '2026-12-13T10:00:00.000Z', comicUpdatedAt: '2026-12-13T10:00:00.000Z',
  }
  expect(await r.json()).toEqual(saved)
  expect((await (await me()).json()).readerSettings).toEqual(saved)
  const old = await readerSettings(put({ text, updatedAt: '2026-12-13T09:00:00.000Z' }))
  expect(old.status).toBe(200)
  expect(await old.json()).toEqual(saved)
})
