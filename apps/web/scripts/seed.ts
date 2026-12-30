import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { notInArray, sql } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { norm } from '@truyenoi/api/text'
import { vnDay } from '@/lib/vn-day'
import * as schema from '@/server/db/schema'
import { isLocalUrl } from '@/server/local-host'
import { mockDb, MOCK_USER_ID } from '@/server/mock/data'
import { PAGE_IMAGES, SAMPLE_AUDIO_URL } from '@/server/mock/keys'
import { mockNotifications } from '@/server/mock/notifications'
import { mockRepo, seedChapters } from '@/server/mock/repo'
import type { StoryRow } from '@/server/repo'

type Kind = 'cover' | 'page' | 'audio'
// Sizes recorded when files are not uploaded (--no-assets, tests); with files, the real sizes are recorded.
const SIZES: Record<Kind, number> = { cover: 200_000, page: 120_000, audio: 480_044 }

const keyOf = (kind: Kind, mockUrl: string) => (kind === 'audio' ? 'audio/seed-sample.mp3' : `${kind}/seed-${path.posix.basename(mockUrl, '.svg')}.webp`)

// Seed file key -> the mock asset it stands for (covers and banners are cover files; comic pages reuse the cover images).
export const SEED_KEYS: Record<string, string> = Object.fromEntries([
  ...mockDb.stories.flatMap((s) => [s.coverUrl, ...(s.bannerUrl ? [s.bannerUrl] : [])]).map((u) => [keyOf('cover', u), u]),
  ...PAGE_IMAGES.map((u) => [keyOf('page', u), u]),
  [keyOf('audio', SAMPLE_AUDIO_URL), SAMPLE_AUDIO_URL],
])

const BATCH = 1000
async function inBatches<T>(rows: T[], write: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += BATCH) await write(rows.slice(i, i + BATCH))
}

const encodeMp3 = async (wav: Buffer): Promise<Uint8Array> => {
  const { Mp3Encoder } = await import('@breezystack/lamejs')
  // scripts/gen-mock-audio.mjs writes 8 kHz mono 8-bit unsigned PCM after a 44-byte header.
  const pcm = Int16Array.from(wav.subarray(44), (b) => (b - 128) << 8)
  const enc = new Mp3Encoder(1, 8000, 64)
  // lamejs hands back Int8Array at runtime despite its types; view the same bytes as unsigned.
  return Buffer.concat([enc.encodeBuffer(pcm), enc.flush()].map((p) => new Uint8Array(p.buffer, p.byteOffset, p.byteLength)))
}

// Seed files in the formats the keys promise: WebP from the mock SVGs (same size, quality 75), MP3 from the mock sine WAV.
// Returns the size of each uploaded file.
async function uploadSeedFiles(): Promise<Map<string, number>> {
  const [{ default: sharp }, { ensureBucket, putObject }] = await Promise.all([import('sharp'), import('@/server/storage')])
  const publicFile = (mockUrl: string) => fileURLToPath(new URL(`../public${mockUrl}`, import.meta.url))
  await ensureBucket()
  const sizes = new Map<string, number>()
  for (const [key, mockUrl] of Object.entries(SEED_KEYS)) {
    const audio = key.startsWith('audio/')
    const body = audio ? await encodeMp3(await readFile(publicFile(mockUrl))) : new Uint8Array(await sharp(publicFile(mockUrl)).webp({ quality: 75 }).toBuffer())
    await putObject(key, body, audio ? 'audio/mpeg' : 'image/webp')
    sizes.set(key, body.length)
  }
  return sizes
}

export const isLocalDb = isLocalUrl

// Dev sign-in for both authors, the mock admin, the mock mod and the first reader (the e2e suite's reader on MOCK=0).
const DEV_PASSWORD = 'matkhau-dev'
const firstReader = mockDb.users.find((u) => u.role === 'reader')
const DEV_LOGINS = ['minhan@example.com', 'nguoikhac@example.com', ...mockDb.users.filter((u) => u.role === 'admin' || u.role === 'mod').map((u) => u.email), ...(firstReader ? [firstReader.email] : [])]

// The dev password is published in the README and one of these is an admin, so a remote seed (--force) gets no password at all;
// those users sign in through "Quên mật khẩu" like anyone else.
export const devLoginUserIds = (url: string): string[] => (isLocalDb(url) ? mockDb.users.filter((u) => DEV_LOGINS.includes(u.email)).map((u) => u.id) : [])

// Wipes every app table (genres are reset in place), then loads exactly the mock dataset with its ids, so both repos answer alike.
export async function seedDatabase(opts: { assets: boolean; force?: boolean }): Promise<void> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  // Checked here, not only in the CLI, so test setup cannot wipe a remote database either.
  if (!isLocalDb(url) && !opts.force) throw new Error(`Refusing to wipe the database at ${new URL(url).hostname}; pass --force if that is really intended`)
  // Not even --force sends seed files to a real bucket: they would sit next to production media.
  const s3 = process.env.S3_ENDPOINT
  if (opts.assets && s3 && !isLocalUrl(s3)) throw new Error(`Refusing to upload seed files to the S3 endpoint at ${new URL(s3).hostname}; use --no-assets`)
  // After the guards: files go up only for a database and a bucket this run may seed.
  const fileSizes = opts.assets ? await uploadSeedFiles() : undefined
  const devIds = devLoginUserIds(url)
  const passwordHash = devIds.length ? await hashPassword(DEV_PASSWORD) : ''
  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    await drizzle(pool, { schema, casing: 'snake_case' }).transaction(async (tx) => {
      // restart identity resets seq, so seq follows mock insertion order and ties sort the same in both repos.
      await tx.execute(sql`truncate table "user", stories, story_genres, story_daily_views, chapters, chapter_pages, chapter_audio, uploads, comments,
        comment_likes, comment_reports, reviews, review_reports, follows, reading_progress, notifications, rate_limits, usage_alerts, verification, rate_limit,
        author_applications, copyright_claims, tags, story_tags
        restart identity cascade`)

      // Shared seed files belong to the owner of the first story that uses them.
      const used = new Map<string, { kind: Kind; ownerId: string | null }>()
      const seedKey = (kind: Kind, mockUrl: string, ownerId: string | null) => {
        const key = keyOf(kind, mockUrl)
        if (!(key in SEED_KEYS)) throw new Error(`${key} is missing from SEED_KEYS`)
        if (!used.has(key)) used.set(key, { kind, ownerId })
        return key
      }

      // Created one second apart in list order, so the admin list sorts like mock mode.
      const base = Date.parse('2026-01-01T00:00:00Z')
      // Seed emails count as verified, so the dev accounts behave like settled ones (e.g. Google linking).
      await tx.insert(schema.user).values(mockDb.users.map((u, i) => ({ ...u, emailVerified: true, createdAt: new Date(base + i * 1000), updatedAt: new Date(base + i * 1000) })))
      // Same shape as a Better Auth email sign-up: provider 'credential', accountId = user id.
      if (devIds.length) {
        await tx.insert(schema.account).values(devIds.map((id) => ({ id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: passwordHash })))
      }

      // Admins add, rename, reorder and delete genres (/quan-tri/the-loai); the seed puts back exactly the mock set in mock order.
      // story_genres is already empty, so no foreign key holds a removed genre.
      await tx.delete(schema.genres).where(notInArray(schema.genres.slug, mockDb.genres.map((g) => g.slug)))
      await tx.insert(schema.genres).values(mockDb.genres.map((g, i) => ({ ...g, position: i + 1 })))
        .onConflictDoUpdate({ target: schema.genres.slug, set: { name: sql`excluded.name`, position: sql`excluded.position` } })

      await tx.insert(schema.stories).values(mockDb.stories.map((s) => ({
        id: s.id, slug: s.slug, title: s.title, titleNorm: norm(s.title), type: s.type, status: s.status, ownerId: s.ownerId,
        authorId: s.author.id, authorName: s.author.name, authorNorm: norm(s.author.name), translated: s.translated, editorPick: s.editorPick,
        summary: s.summary, description: s.description, coverKey: seedKey('cover', s.coverUrl, s.ownerId),
        bannerKey: s.bannerUrl && seedKey('cover', s.bannerUrl, s.ownerId), chapterCount: s.chapterCount, views: s.views, rating: s.rating, ratingCount: s.ratingCount,
        followers: s.followers, commentCount: s.commentCount, hasAudio: s.hasAudio, adult: s.adult, createdAt: new Date(s.createdAt), updatedAt: new Date(s.updatedAt),
      })))
      await tx.insert(schema.storyGenres).values(mockDb.stories.flatMap((s) => s.genres.map((g) => ({ storyId: s.id, genreSlug: g.slug }))))
      await tx.insert(schema.tags).values([...new Map(mockDb.storyTags.flatMap((s) => s.tags).map((t) => [t.slug, t])).values()])
      await tx.insert(schema.storyTags).values(mockDb.storyTags.flatMap((s) => s.tags.map((t, position) => ({ storyId: s.storyId, tagSlug: t.slug, position }))))

      const chapters: (typeof schema.chapters.$inferInsert)[] = []
      const pages: (typeof schema.chapterPages.$inferInsert)[] = []
      const audio: (typeof schema.chapterAudio.$inferInsert)[] = []
      for (const s of mockDb.stories) {
        const story: StoryRow = { ...s, coverKey: s.coverUrl }
        for (const c of seedChapters(story)) {
          // The mock generator and body are the source, so chapter text and page order match mock mode.
          const body = await mockRepo.getChapterBody(story, c)
          chapters.push({
            id: c.id, storyId: s.id, n: c.n, title: c.title, titleNorm: norm(c.title), status: c.status, paragraphs: body.paragraphs ?? null,
            updatedAt: new Date(c.updatedAt), publishedAt: c.publishedAt === null ? null : new Date(c.publishedAt),
          })
          body.pages?.forEach((p, position) => pages.push({ chapterId: c.id, position, key: seedKey('page', p.url, s.ownerId), width: p.width, height: p.height }))
          if (c.audio) {
            const { durationSec, sizeBytes, narrator, url } = c.audio
            audio.push({ chapterId: c.id, key: seedKey('audio', url, s.ownerId), durationSec, sizeBytes, narrator })
          }
        }
      }
      await inBatches(chapters, (part) => tx.insert(schema.chapters).values(part))
      await inBatches(pages, (part) => tx.insert(schema.chapterPages).values(part))
      await inBatches(audio, (part) => tx.insert(schema.chapterAudio).values(part))

      // Roots each followed by their replies: the same insertion order as mock mode, so comment seq ties match.
      await tx.insert(schema.comments).values(mockDb.comments.flatMap((c) => [c, ...c.replies].map((x) => ({
        id: x.id, storyId: c.storyId, parentId: x === c ? null : c.id, userId: x.user.id, body: x.body, chapterN: x.chapterN, likes: x.likes,
        createdAt: new Date(x.createdAt),
      }))))
      // rating and ratingCount above were computed from these same rows in mock data.
      await tx.insert(schema.reviews).values(mockDb.reviews.map((r) => ({
        id: r.id, storyId: r.storyId, userId: r.user.id, stars: r.stars, body: r.body, createdAt: new Date(r.createdAt), updatedAt: new Date(r.updatedAt),
      })))
      await tx.insert(schema.commentReports).values(mockDb.commentReports.map((r) => ({ ...r, createdAt: new Date(r.createdAt) })))
      await tx.insert(schema.reviewReports).values(mockDb.reviewReports.map((r) => ({ ...r, createdAt: new Date(r.createdAt) })))
      // Days count back from the day the seed runs, as mock state does when it loads.
      const today = new Date()
      await inBatches(mockDb.dailyViews, (part) => tx.insert(schema.storyDailyViews).values(part.map((r) => ({ storyId: r.storyId, day: vnDay(today, r.daysAgo), views: r.views }))))
      await tx.insert(schema.follows).values([...mockDb.followed].map((storyId) => ({ userId: MOCK_USER_ID, storyId, createdAt: new Date(mockDb.followedAt) })))
      await tx.insert(schema.readingProgress).values(mockDb.stories.filter((s) => s.progress.read !== null || s.progress.listen !== null).map((s) => ({
        userId: MOCK_USER_ID, storyId: s.id, readN: s.progress.read, listenN: s.progress.listen, listenPositionSec: s.progress.listen === null ? null : 0,
        lastReadAt: s.progress.lastReadAt === null ? null : new Date(s.progress.lastReadAt),
      })))
      await tx.insert(schema.authorApplications).values(mockDb.authorApplications.map((a) => ({
        ...a, createdAt: new Date(a.createdAt), decidedAt: a.decidedAt === null ? null : new Date(a.decidedAt),
      })))
      await tx.insert(schema.copyrightClaims).values(mockDb.copyrightClaims.map((c) => ({
        ...c, createdAt: new Date(c.createdAt), decidedAt: c.decidedAt === null ? null : new Date(c.decidedAt),
      })))
      // Mock mode shows these to everyone; here they belong to the mock user.
      await tx.insert(schema.notifications).values(mockNotifications.map((n) => ({ ...n, userId: MOCK_USER_ID, createdAt: new Date(n.createdAt) })))
      await tx.insert(schema.uploads).values([...used].map(([key, { kind, ownerId }]) => ({ key, ownerId, kind, sizeBytes: fileSizes?.get(key) ?? SIZES[kind], status: 'attached' as const })))
    })
  } finally {
    await pool.end()
  }
}

const DEV_URL = 'postgres://truyen:truyen@localhost:5434/truyen'

async function main(args: string[]) {
  // Uploading files needs the S3 settings of a backend env; shell values win over the file.
  if (existsSync('.env')) process.loadEnvFile('.env')
  process.env.DATABASE_URL ??= DEV_URL
  // The seed wipes every table, so a remote database needs an explicit --force.
  await seedDatabase({ assets: !args.includes('--no-assets'), force: args.includes('--force') })
  console.info(`Seeded ${new URL(process.env.DATABASE_URL).hostname}`)
}

// Only as a script (pnpm db:seed); test setup imports seedDatabase without running this. relative() compares paths case-insensitively on Windows.
if (process.argv[1] && path.relative(path.resolve(process.argv[1]), fileURLToPath(import.meta.url)) === '') {
  main(process.argv.slice(2)).catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
