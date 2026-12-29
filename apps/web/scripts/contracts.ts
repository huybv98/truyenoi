// `pnpm --filter @truyenoi/web contracts:write` writes the samples in contracts/ that do not exist yet. A released sample is
// never overwritten: fields are only added, by hand. tests/unit/contracts.test.ts replays the same requests.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const CONTRACTS_DIR = path.resolve(import.meta.dirname, '../../../contracts')

// Route modules are imported inside the functions: the script must replace next/headers before any of them loads.
const req = (url: string, method = 'GET', body?: unknown) => new Request(`http://x/api/v1/${url}`, { method, ...(body !== undefined && { body: JSON.stringify(body) }) })
const ctx = <T>(params: T) => ({ params: Promise.resolve(params) })
const STORY = 'mua-ha-nam-ay' // has audio and tags, and the mock reader does not own it, so it can be reviewed
const story = ctx({ slug: STORY })
const BLOCKED = 'u-khac' // writes no comment or review, so blocking them changes no other sample
const chapter = (slug: string, n: number) => ctx({ slug, n: String(n) })

// One line per sample: contracts/<name>.json.
export const samples: Record<string, () => Promise<Response>> = {
  home: async () => (await import('@/app/api/v1/home/route')).GET(),
  genres: async () => (await import('@/app/api/v1/genres/route')).GET(),
  stories: async () => (await import('@/app/api/v1/stories/route')).GET(req('stories?sort=views&period=week')), // with periodViews
  story: async () => (await import('@/app/api/v1/stories/[slug]/route')).GET(req(`stories/${STORY}`), story),
  related: async () => (await import('@/app/api/v1/stories/[slug]/related/route')).GET(req(`stories/${STORY}/related`), story),
  chapters: async () => (await import('@/app/api/v1/stories/[slug]/chapters/route')).GET(req(`stories/${STORY}/chapters?sort=desc`), story),
  'chapter-text': async () => (await import('@/app/api/v1/stories/[slug]/chapters/[n]/route')).GET(req(`stories/${STORY}/chapters/2`), chapter(STORY, 2)),
  'chapter-comic': async () => (await import('@/app/api/v1/stories/[slug]/chapters/[n]/route')).GET(req('stories/hai-tac-bien-suong/chapters/2'), chapter('hai-tac-bien-suong', 2)),
  'chapter-audio': async () => (await import('@/app/api/v1/stories/[slug]/chapters/[n]/audio/route')).GET(req(`stories/${STORY}/chapters/3/audio`), chapter(STORY, 3)),
  comments: async () => (await import('@/app/api/v1/stories/[slug]/comments/route')).GET(req(`stories/${STORY}/comments?chapter=2`), story),
  reviews: async () => (await import('@/app/api/v1/stories/[slug]/reviews/route')).GET(req(`stories/${STORY}/reviews`), story),
  me: async () => (await import('@/app/api/v1/me/route')).GET(),
  library: async () => (await import('@/app/api/v1/me/library/route')).GET(req('me/library')),
  notifications: async () => (await import('@/app/api/v1/me/notifications/route')).GET(req('me/notifications')),
  'notify-settings': async () => (await import('@/app/api/v1/me/notify-settings/route')).GET(),
  blocks: async () => (await import('@/app/api/v1/me/blocks/route')).GET(),
  'delete-preview': async () => (await import('@/app/api/v1/me/delete-preview/route')).GET(),
  authors: async () => (await import('@/app/api/v1/authors/route')).GET(req('authors?q=an')),
  tags: async () => (await import('@/app/api/v1/tags/route')).GET(req('tags?q=h')),
  'auth-providers': async () => (await import('@/app/api/v1/auth-providers/route')).GET(),
}

async function ok(res: Promise<Response>): Promise<Response> {
  const r = await res
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return r
}

// The mock reader starts with no avatar, synced settings, review or place inside a chapter; without them those fields would be
// null in the samples and nothing under them would be checked. Call once on a fresh mock state.
export async function prepare(): Promise<void> {
  const me = await import('@/app/api/v1/me/route')
  await ok(me.PATCH(req('me', 'PATCH', { avatarKey: 'avatar/contract-sample.webp' })))
  const settings = await import('@/app/api/v1/me/reader-settings/route')
  const at = '2026-12-10T08:00:00Z'
  await ok(settings.PUT(req('me/reader-settings', 'PUT', { text: {}, comic: {}, updatedAt: at, textUpdatedAt: at, comicUpdatedAt: at })))
  const progress = await import('@/app/api/v1/me/progress/[slug]/route')
  await ok(progress.PUT(req(`me/progress/${STORY}`, 'PUT', { mode: 'read', n: 118, offset: 0.5, page: 2 }), story))
  await ok(progress.PUT(req(`me/progress/${STORY}`, 'PUT', { mode: 'listen', n: 41, positionSec: 12 }), story))
  const review = await import('@/app/api/v1/me/reviews/[slug]/route')
  await ok(review.PUT(req(`me/reviews/${STORY}`, 'PUT', { stars: 5, body: 'Đánh giá mẫu.' }), story))
  const comments = await import('@/app/api/v1/stories/[slug]/comments/route')
  const post = async (body: unknown) => (await ok(comments.POST(req(`stories/${STORY}/comments`, 'POST', body), story))).json() as Promise<{ id: string }>
  const root = await post({ body: 'Bình luận mẫu.', chapterN: 2 })
  await post({ body: 'Trả lời mẫu.', parentId: root.id })
  // Only the mock reader can sign in here, so the blocked person's avatar is set through the Repo.
  await (await import('@/server/repo')).getRepo().updateProfile(BLOCKED, { avatarKey: 'avatar/contract-sample.webp' })
  const blocks = await import('@/app/api/v1/me/blocks/[userId]/route')
  await ok(blocks.PUT(req(`me/blocks/${BLOCKED}`, 'PUT'), ctx({ userId: BLOCKED })))
}

// Lists are cut to two items: the check reads only the first one.
const cut = (v: unknown): unknown =>
  Array.isArray(v) ? v.slice(0, 2).map(cut) : typeof v === 'object' && v !== null ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cut(x)])) : v

async function write(): Promise<void> {
  // Mock data only, whatever the shell says: a sample is committed, so it must never hold a real person's data.
  process.env.MOCK = '1'
  // Outside a Next request there are no cookies; this signs the calls in as the mock reader.
  const headers = 'data:text/javascript,export const cookies=async()=>({get:()=>({value:"reader"})});export const headers=async()=>new Headers()'
  registerHooks({ resolve: (spec, context, next) => (spec === 'next/headers' ? { url: headers, shortCircuit: true } : next(spec, context)) })
  await prepare()
  mkdirSync(CONTRACTS_DIR, { recursive: true })
  for (const [name, request] of Object.entries(samples)) {
    const file = path.join(CONTRACTS_DIR, `${name}.json`)
    if (existsSync(file)) continue
    const body: unknown = await (await ok(request())).json()
    writeFileSync(file, `${JSON.stringify(cut(body), null, 2)}\n`)
    console.log(`wrote contracts/${name}.json`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await write()
