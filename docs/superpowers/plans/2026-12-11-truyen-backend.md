# Backend Truyện Ơi: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm toàn bộ backend thật (Postgres, Better Auth, kho S3, hạn mức, Worker media, 12 route còn thiếu) sau cờ `MOCK=0`, không sửa component nào và không đổi hành vi của chế độ dữ liệu giả.

**Architecture:** Một bộ service dùng chung, hai bản `Repo`: `mockRepo` (đang có) và `pgRepo` (Drizzle + `pg`). `Repo` được đổi từ "trả cả bảng" sang "hàm theo truy vấn", để lọc, sắp xếp, phân trang và đếm chạy bằng SQL. Kho tệp nói chuẩn S3 (R2 khi deploy, một server S3 trong Docker khi dev). Bộ test service hiện có trở thành bộ test hợp đồng: chạy trên `mockRepo` trong `pnpm test` và trên Postgres đã seed trong `pnpm test:db`.

**Tech Stack:** Next.js 16.5.1, TypeScript strict, zod 4, Drizzle ORM + `drizzle-kit` + `pg`, Better Auth (adapter Drizzle), `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, nodemailer, `@sentry/nextjs`, `tsx` (chạy script), `sharp` + `@breezystack/lamejs` (chỉ cho seed), Docker Compose (Postgres 17 + RustFS), Vitest, Playwright, Cloudflare Worker (`@cloudflare/workers-types`).

**Spec:** `docs/superpowers/specs/2026-12-11-truyen-backend-design.md` (nguồn chính của kế hoạch này), `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (hợp đồng API, không đổi), `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (giới hạn gói miễn phí, mục 5a).

## Global Constraints

- Không sửa file nào trong `src/components/`, `src/app/(site)/`, `src/app/(reader)/`, `tests/e2e/`. Ngoại lệ duy nhất: import đổi tên do Task 2 gây ra, nếu có.
- `MOCK` không đặt hoặc `1` là dữ liệu giả, `0` là backend thật, giá trị khác ném lỗi. Chế độ giả không được đọc biến môi trường nào của backend lúc import hay lúc chạy.
- Hành vi chế độ giả giữ nguyên: `pnpm test` và `pnpm e2e` hiện có phải xanh sau mọi task mà không sửa assertion. Hành vi mới (lượt xem, thông báo khi đăng chương, giới hạn tốc độ, kiểm `Origin`, kiểm tệp tải lên, chặn khi DB đầy) chỉ chạy khi `MOCK=0`.
- Hợp đồng API không đổi: tên trường, mã lỗi, status như `2026-12-10-truyen-api-design.md`. Lỗi nghiệp vụ ném `AppError(code, status, message, fields?)` từ `@/server/http`.
- Mọi JSON từ mạng định hình bằng zod; không `as T`.
- Comment trong code tiếng Anh, chỉ giải thích lý do; chữ người dùng thấy (message lỗi, thông báo, email) tiếng Việt.
- File `.ts` quá khoảng 500 dòng thì tách.
- Đọc `node_modules/next/dist/docs/` trước khi viết route, `instrumentation.ts` hay cấu hình build (Next 16 khác bản cũ). Đọc tài liệu của bản Better Auth đã cài trước khi gọi API của nó; tên hàm trong kế hoạch là ý định, phải đối chiếu.
- Id là `text`. Dòng mới dùng `crypto.randomUUID()`. Dữ liệu seed giữ nguyên id của dữ liệu giả (`kiem-tam-id`, `u1`, `kiem-tam-id:1`…).
- Ngưỡng: giới hạn R2 `10 * 1024 ** 3`, DB `0.5 * 1024 ** 3`, request Worker `100_000`/ngày; chặn ở 90%. Tệp: `cover` WebP ≤ 2MB, `page` WebP ≤ 1MB, `audio` MP3 ≤ 30MB (đã có trong `src/lib/upload.ts`). Presign hết hạn sau 15 phút. Tệp `pending` quá 24 giờ bị dọn.
- Postgres dev/test chạy ở cổng `5434` (tránh đụng Postgres có sẵn trên máy). DB dev `truyen`, DB test `truyen_test`, user/mật khẩu `truyen`/`truyen`.
- Mỗi task ít nhất một commit riêng, Conventional Commits, tiêu đề tiếng Việt, thân ghi lý do và những gì cố ý chưa làm. Không `--no-verify`.
- Trước khi báo xong một task: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`, cộng `pnpm test:db` từ Task 1 trở đi (cần Docker Desktop đang chạy). Bước nào không chạy được thì ghi rõ.

## Review Focus

- **Bản deploy dữ liệu giả không có biến backend:** Vercel hiện chỉ có `MOCK=1` và `SITE_URL`. Import `pg`, Drizzle, Better Auth hay S3 SDK không được đọc env hay mở kết nối; mọi trang và route vẫn chạy. Test ở Task 1 (`env.test.ts`) và Task 4 (`auth.ts` khởi tạo lười).
- **Ký tự đặc biệt trong ô tìm:** `%`, `_`, `\` phải được hiểu đúng nghĩa đen như ở chế độ giả (`q: '%'` không khớp mọi truyện). Test ở Task 3.
- **Bấm hai lần hoặc hai người cùng lúc:** thích/theo dõi đồng thời không làm mất lượt đếm; bỏ theo dõi khi chưa theo dõi không làm `followers` giảm. Test ở Task 3.
- **e2e và app di động không bị chặn oan:** e2e chạy cổng 3100 với `SITE_URL=http://localhost:3000`, nên kiểm `Origin` và giới hạn tốc độ chỉ bật khi `MOCK=0`; request không có `Origin` (app) vẫn qua. Test ở Task 4 và Task 8.
- **Lạm dụng khóa tệp:** dùng khóa của người khác, dùng lại khóa đã gắn ở chương khác, tải tệp lớn hơn cỡ đã khai, tải PNG giả làm WebP đều bị từ chối; tệp đang được chỗ khác dùng không bao giờ bị dọn. Test ở Task 5.

---

## Cấu trúc file

```
docker-compose.yml                 Postgres 17 (5434) + RustFS (9000)
docker/postgres/init.sql           tạo DB truyen_test
drizzle.config.ts  drizzle/*.sql   migration (commit)
vitest.db.config.ts                project test:db (node, MOCK=0)
tests/db/global-setup.ts           migrate + seed DB test một lần
tests/db/setup.ts                  mỗi test chạy trong transaction rồi rollback
tests/db/*.test.ts                 test chỉ có ở backend thật
scripts/seed.ts  scripts/admin-grant.ts
src/server/env.ts                  parseServerEnv / serverEnv
src/server/db/schema.ts  src/server/db/client.ts
src/server/db/repo/{index,stories,chapters,comments,library,users,usage,uploads,notifications,map}.ts   pgRepo
src/server/repo.ts                 interface Repo mới + getRepo()
src/server/mock/repo.ts            mockRepo theo interface mới
src/server/auth.ts  src/server/auth-policy.ts  src/server/mail.ts
src/server/storage.ts  src/server/media-url.ts  src/server/cloudflare.ts  src/server/rate-limit.ts
src/server/services/{uploads,alerts}.ts   (mới) + các service hiện có
src/lib/webp.ts
src/app/api/auth/[...all]/route.ts  src/app/api/cron/cleanup/route.ts  src/app/api/v1/**  (12 route mới)
workers/media/{src/index.ts,wrangler.toml,tsconfig.json}
instrumentation.ts  Dockerfile  docker-compose.prod.yml  vercel.json  .github/workflows/{ci,backup}.yml
```

---

### Task 1: Hạ tầng database và test

**Files:**
- Create: `docker-compose.yml`, `docker/postgres/init.sql`, `drizzle.config.ts`, `src/server/env.ts`, `src/server/db/schema.ts`, `src/server/db/client.ts`, `drizzle/0000_*.sql` (sinh), `drizzle/0001_extensions_genres.sql` (viết tay, `drizzle-kit generate --custom`), `vitest.db.config.ts`, `tests/db/global-setup.ts`, `tests/db/setup.ts`, `tests/db/schema.test.ts`, `tests/unit/env.test.ts`
- Modify: `package.json`, `.env.example`, `.github/workflows/ci.yml`, `tsconfig.json` (bỏ `workers/**` ra khỏi `include` để Task 9 có tsconfig riêng)

**Interfaces:**
- Produces:
  - `parseServerEnv(src: Record<string, string | undefined>): ServerEnv` (thuần, ném `Error('Missing or invalid env: A, B')` liệt kê mọi biến sai) và `serverEnv(): ServerEnv` (đọc `process.env` một lần, nhớ kết quả).
  - `ServerEnv = { databaseUrl; betterAuthSecret; siteUrl; s3: { endpoint; region; bucket; accessKeyId; secretAccessKey }; mediaBaseUrl; cronSecret; google?: { clientId; clientSecret }; smtp?: { url; from }; cloudflare?: { accountId; apiToken; workerName }; sentryDsn? }`. Bắt buộc: `DATABASE_URL BETTER_AUTH_SECRET SITE_URL S3_ENDPOINT S3_REGION S3_BUCKET S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY MEDIA_BASE_URL CRON_SECRET`. Nhóm tùy chọn chỉ có khi đủ mọi biến của nhóm: `GOOGLE_CLIENT_ID+GOOGLE_CLIENT_SECRET`, `SMTP_URL+MAIL_FROM`, `CF_ACCOUNT_ID+CF_API_TOKEN+CF_WORKER_NAME`, `SENTRY_DSN`.
  - `db(): Db` (Drizzle trên `pg.Pool` max 5, tạo lười ở lần gọi đầu) và `setDbOverride(d: Db | null): void` (chỉ test dùng). `Db` nhận cả database lẫn transaction của Drizzle, để code repo gọi `db().transaction()` thành savepoint khi đang trong test.
  - Bảng (Drizzle, `casing: 'snake_case'`): `user` (cột Better Auth `id name email emailVerified image createdAt updatedAt` + `role text default 'reader' check in ('reader','author','mod','admin')`, `imageQuotaBytes bigint null`, `audioQuotaBytes bigint null`), `genres (slug pk, name, position int)`, `stories` (cột như spec 6.3, thêm `seq bigserial unique` dùng làm khóa phụ khi sắp xếp), `storyGenres`, `chapters` (unique `(storyId, n)`, index `(storyId, status, n)`), `chapterPages (chapterId, position, key, width, height)`, `chapterAudio`, `uploads`, `comments` (thêm `seq bigserial`), `commentLikes`, `commentReports`, `follows`, `readingProgress`, `notifications`, `rateLimits (key, windowStart, count)`, `usageAlerts (kind pk, raisedAt)`. Khóa ngoại tới `stories` và `chapters` là `on delete cascade`; `stories.ownerId` và `uploads.ownerId` là `on delete set null`. Index GIN `gin_trgm_ops` trên `stories.titleNorm`, `stories.authorNorm`, `chapters.titleNorm`.
  - Lệnh: `db:generate` (`drizzle-kit generate`), `db:migrate` (`drizzle-kit migrate`), `test:db` (`vitest run --config vitest.db.config.ts`).

- [ ] **Step 1: Viết test**

```ts
// tests/unit/env.test.ts
const valid = { DATABASE_URL: 'postgres://a', BETTER_AUTH_SECRET: 'x'.repeat(32), SITE_URL: 'http://localhost:3000', S3_ENDPOINT: 'http://localhost:9000', S3_REGION: 'auto', S3_BUCKET: 'truyen', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', MEDIA_BASE_URL: 'http://localhost:9000/truyen', CRON_SECRET: 'c' }
it('thiếu biến bắt buộc thì báo đúng tên', () => { expect(() => parseServerEnv({ ...valid, DATABASE_URL: undefined, S3_BUCKET: '' })).toThrow(/DATABASE_URL.*S3_BUCKET|S3_BUCKET.*DATABASE_URL/) })
it('nhóm tùy chọn thiếu một biến thì tắt cả nhóm', () => { expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id' }).google).toBeUndefined() })
it('đủ nhóm Google thì bật', () => { expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }).google).toEqual({ clientId: 'id', clientSecret: 's' }) })
it('chế độ giả chạy không cần biến backend', async () => {
  vi.stubEnv('MOCK', undefined); vi.stubEnv('DATABASE_URL', undefined)
  const { getRepo } = await import('@/server/repo')
  expect(getRepo().findStoryBySlug).toBeTypeOf('function')
  vi.unstubAllEnvs()
})
```

```ts
// tests/db/schema.test.ts
it('thể loại có sẵn sau migration, đúng thứ tự', async () => {
  const rows = await db().select().from(genres).orderBy(genres.position)
  expect(rows.map((g) => g.slug)).toEqual(mockDb.genres.map((g) => g.slug))
})
it('có pg_trgm', async () => { expect((await db().execute(sql`select 1 from pg_extension where extname = 'pg_trgm'`)).rows).toHaveLength(1) })
it('test ghi dữ liệu', async () => { await db().insert(genres).values({ slug: 'tam', name: 'Tạm', position: 99 }) })
it('test sau không thấy dữ liệu của test trước', async () => { expect(await db().select().from(genres).where(eq(genres.slug, 'tam'))).toHaveLength(0) })
```

- [ ] **Step 2:** `pnpm test tests/unit/env.test.ts`. Expected: FAIL (`parseServerEnv` chưa có).
- [ ] **Step 3:** Cài `drizzle-orm pg` và dev `drizzle-kit @types/pg`. Viết `env.ts`, `schema.ts`, `client.ts`, `drizzle.config.ts` (đọc `DATABASE_URL` từ `process.env`). `docker-compose.yml` lúc này chỉ có service `postgres` (`postgres:17`, cổng `5434:5432`, user/pass/db `truyen`, mount `docker/postgres/init.sql` tạo `truyen_test`, healthcheck `pg_isready`). `db:generate` ra `0000`; viết `0001` bằng tay: `create extension if not exists pg_trgm` và `insert` 13 thể loại chép từ `mockDb.genres` theo đúng thứ tự (`position` 1–13).
- [ ] **Step 4:** `vitest.db.config.ts`: môi trường `node`, alias `@` như config cũ, `include: ['tests/db/**/*.test.ts']`, `globalSetup: tests/db/global-setup.ts` (chạy migration của Drizzle trên DB test), `setupFiles: tests/db/setup.ts`, `env` gồm `MOCK: '0'`, `DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://truyen:truyen@localhost:5434/truyen_test'` và giá trị giả cho các biến bắt buộc còn lại. `setup.ts`: trong `beforeEach`, mở một transaction Drizzle, `setDbOverride(tx)`, giữ nó mở tới `afterEach` rồi ném một lỗi đánh dấu để rollback; bắt và nuốt đúng lỗi đó. `pool` đóng ở `afterAll`. File nằm trong `tests/db/committed/` thì bỏ qua cơ chế này (test cần nhiều kết nối thật, như ghi đồng thời hay Better Auth); các test đó tự dọn dòng mình tạo trong `afterEach`. Test db nào cần người xem thì `vi.mock('@/server/session')` để trả `Me` cố định, trừ `tests/db/committed/auth.test.ts`.
- [ ] **Step 5:** `docker compose up -d --wait && pnpm test tests/unit/env.test.ts && pnpm test:db`. Expected: PASS.
- [ ] **Step 6:** CI: thêm job `db` (Node 22, pnpm): `docker compose up -d --wait`, `pnpm install --frozen-lockfile`, `pnpm test:db`. Job `ci` cũ giữ nguyên. `.env.example`: thêm mọi biến ở `ServerEnv`, mỗi dòng một chú thích tiếng Việt, ghi rõ nhóm nào tùy chọn; giữ `MOCK=1` làm mặc định.
- [ ] **Step 7:** Chạy cổng kiểm đầy đủ. Commit `chore(db): Postgres, Drizzle, migration đầu và bộ test:db`.

### Task 2: `Repo` theo truy vấn (chỉ chế độ giả)

**Files:**
- Modify: `src/server/repo.ts`, `src/server/mock/repo.ts`, `src/server/services/{shared,stories,chapters,comments,library,home,author,admin,usage,notifications}.ts`, các test trong `tests/unit/services/` và `tests/unit/api/` gọi thẳng method `Repo` đã bỏ
- Create: `tests/unit/mock-repo.test.ts` (nhận các test chỉ nói về cách `mockRepo` sinh dữ liệu, ví dụ "truyện audio dưới 3 chương")

**Interfaces:**
- Produces (`src/server/repo.ts`; mọi method `async`; danh sách sau thay hẳn interface cũ, các method `listStories listChapters listComments listUsers listNotifications saveStory saveChapter saveComment hasLike nextId` bị bỏ):

```ts
export type StoryRow = Omit<StoryDetail, 'viewer' | 'latestChapters'> & { ownerId: string | null; coverKey: string | null }
export interface PageRef { key: string; width: number; height: number }
export interface ChapterRow { id: string; storyId: string; n: number; title: string; status: 'draft' | 'published'; updatedAt: string; publishedAt: string | null; audio: ChapterAudio | null; audioKey: string | null; paragraphs?: string[]; pages?: PageRef[] }
export type StoryFilter = Omit<StoryQuery, 'sort' | 'page' | 'pageSize'>
export interface PageArgs { page: number; pageSize: number }         // already clamped by the service
export interface Rows<T> { rows: T[]; total: number }
export interface NewStory { slug: string; title: string; type: StoryType; status: StoryStatus; translated: boolean; description: string; summary: string; genres: string[]; coverKey: string | null; ownerId: string; author: AuthorRef; now: string }
export type StoryPatch = Partial<Pick<StoryRow, 'title' | 'type' | 'status' | 'translated' | 'description' | 'summary' | 'coverKey'>> & { genres?: string[] }
export interface NewChapter { storyId: string; n: number; title: string; paragraphs?: string[]; pages?: PageRef[]; now: string }
export type ChapterPatch = Partial<Pick<ChapterRow, 'n' | 'title' | 'paragraphs' | 'pages'>> & { now: string }
export interface AudioInput { key: string; durationSec: number; sizeBytes: number; narrator: string }
export interface UserPatch { role?: Role; imageQuotaBytes?: number | null; audioQuotaBytes?: number | null }

export interface Repo {
  queryStories(f: StoryFilter, sort: SortKey, p: PageArgs): Promise<Rows<StoryRow>> // chapterCount > 0 only; ties keep insertion order
  relatedStories(storyId: string, limit: number): Promise<StoryRow[]>
  searchAuthors(nq: string, limit: number): Promise<AuthorRef[]>               // nq already norm()-ed
  findStoryBySlug(slug: string): Promise<StoryRow | null>
  findStoryById(id: string): Promise<StoryRow | null>
  findStoriesByIds(ids: string[]): Promise<StoryRow[]>
  listStoriesByOwner(ownerId: string): Promise<StoryRow[]>                    // includes unpublished
  duplicatePairs(): Promise<{ story: StoryRow; original: StoryRow }[]>
  insertStory(s: NewStory): Promise<string>                                    // returns id
  updateStory(id: string, patch: StoryPatch): Promise<void>                    // never touches counters
  deleteStory(id: string): Promise<void>
  mergeStory(id: string, intoId: string): Promise<void>
  incrementViews(storyId: string): Promise<void>
  listGenres(): Promise<Genre[]>

  listChapterPage(storyId: string, o: { q?: string; sort: 'asc' | 'desc' } & PageArgs): Promise<Rows<ChapterRow>> // published
  listAuthorChapterPage(storyId: string, o: { status?: 'draft' | 'published' } & PageArgs): Promise<Rows<ChapterRow>> // drafts first, then n desc
  latestChapters(storyId: string, limit: number): Promise<ChapterRow[]>       // published, n desc
  chapterNeighbours(storyId: string, n: number, audioOnly: boolean): Promise<{ prevN: number | null; nextN: number | null }>
  findChapter(storyId: string, n: number): Promise<ChapterRow | null>
  findChapterById(id: string): Promise<ChapterRow | null>
  insertChapter(c: NewChapter): Promise<ChapterRow>                            // status draft
  updateChapter(id: string, patch: ChapterPatch): Promise<ChapterRow>
  publishChapter(id: string, now: string): Promise<ChapterRow>                 // story: chapterCount = max published n, updatedAt = now, hasAudio
  setChapterAudio(id: string, audio: AudioInput | null, now: string): Promise<ChapterRow> // story.hasAudio
  getChapterBody(story: StoryRow, chapter: ChapterRow): Promise<ChapterBody>

  listCommentPage(storyId: string, o: { chapterN?: number; sort: 'new' | 'top'; viewerId: string | null } & PageArgs): Promise<{ roots: CommentRow[]; replies: CommentRow[]; likedIds: string[]; total: number }>
  countComments(storyId: string, chapterN: number): Promise<number>
  listRecentComments(limit: number): Promise<CommentRow[]>
  findComment(id: string): Promise<CommentRow | null>
  insertComment(c: Omit<CommentRow, 'id' | 'likes'>): Promise<CommentRow>      // story.commentCount + 1
  setLike(commentId: string, userId: string, on: boolean): Promise<number>      // likes after; no change when already in that state
  insertReport(r: ReportRow): Promise<void>

  isFollowing(userId: string, storyId: string): Promise<boolean>
  setFollowing(userId: string, storyId: string, on: boolean): Promise<void>     // followers ± 1 only when state changes
  listFollowing(userId: string): Promise<string[]>
  getProgress(userId: string, storyId: string): Promise<ProgressRow | null>
  setProgress(userId: string, storyId: string, row: ProgressRow): Promise<void>
  listProgress(userId: string): Promise<{ storyId: string; progress: ProgressRow }[]>

  listNotificationPage(userId: string, p: PageArgs): Promise<Rows<Notification>> // newest first

  findUser(id: string): Promise<AdminUser | null>
  queryUsers(o: { nq?: string; role?: Role } & PageArgs): Promise<Rows<AdminUser>>
  updateUser(id: string, patch: UserPatch): Promise<AdminUser | null>

  adminCounts(): Promise<{ users: number; stories: number; chapters: number; authors: number }>
  storageUsed(ownerId?: string): Promise<{ image: number; audio: number }>      // undefined = whole system
  dbSizeBytes(): Promise<number>
}
```

- Service thêm vào `shared.ts`: `pageArgs(page: number | undefined, pageSize: number | undefined, def: number, max: number): PageArgs` (đúng cách kẹp của `paginate` hiện tại) và `toPaginated<T>(rows: T[], total: number, p: PageArgs): Paginated<T>`. Chữ ký hàm service export ra ngoài giữ nguyên; thêm `pageNotifications(viewerId: string | null, page?: number): Promise<Paginated<Notification>>` (Task 7 dùng). `listNotifications` vẫn trả mảng (trang đầu, 50 mục) cho trang Thông báo.
- Endpoint sửa của tác giả trả khóa, không trả URL (spec 6.3): `getAuthorStory` trả `coverKey: s.coverKey`; `getAuthorChapter` và `getAuthorChapterContext` trả `pageKeys: chapter.pages.map((p) => p.key)`. Khóa cũ và mới được so bằng các giá trị này.
- `mockRepo`: chuyển phần lọc/sắp/phân trang đang có trong service xuống đây, viết bằng mảng như cũ, kết quả từng hàm giống hệt trước. `coverKey` của dòng giả = `coverUrl` đã resolve (giữ hành vi form sửa hiện tại); `pages` = khóa đã resolve, `360×480`; `audioKey` = `audio.url`. `incrementViews` không làm gì; thông báo vẫn là danh sách tĩnh; `mergeStory` giữ `shortcut:` hiện có (chỉ xóa truyện nguồn); `storageUsed` dùng ước lượng `storyBytes`; `dbSizeBytes` trả `120_000_000`.

- [ ] **Step 1:** Sửa các test đang gọi method bị bỏ (`tests/unit/services/admin.test.ts`, `author.test.ts`, `library.test.ts`, `stories.test.ts`, và test nào khác `pnpm typecheck` chỉ ra) sang method mới, giữ nguyên ý kiểm. Ca "truyện chưa có chương đã đăng bị ẩn" dựng bằng `insertStory` + `setFollowing` + `setProgress` thay cho `saveStory({ chapterCount: 0 })`. Chuyển ca "truyện audio dưới 3 chương" sang `tests/unit/mock-repo.test.ts`.
- [ ] **Step 2:** `pnpm typecheck`. Expected: FAIL ở các method mới chưa có.
- [ ] **Step 3:** Đổi interface và `mockRepo` phần đọc; sửa service đọc. `pnpm test`. Expected: PASS. Commit `refactor(server): Repo đọc theo truy vấn để backend lọc và phân trang bằng SQL`.
- [ ] **Step 4:** Đổi phần ghi (`insertStory/updateStory/insertChapter/updateChapter/publishChapter/setChapterAudio/insertComment/setLike/setFollowing/updateUser`); service bỏ mọi kiểu "đọc dòng, cộng số, ghi lại" (`followers`, `likes`, `commentCount`, `chapterCount`, `hasAudio`).
- [ ] **Step 5:** Cổng kiểm đầy đủ, e2e không sửa. Expected: PASS. Commit `refactor(server): Repo ghi theo thao tác, số đếm cập nhật trong repo`.

### Task 3: `pgRepo`, seed và test hợp đồng trên Postgres

**Files:**
- Create: `src/server/db/repo/{index,stories,chapters,comments,library,users,usage,notifications,map}.ts`, `src/server/media-url.ts`, `public/cover-placeholder.svg`, `scripts/seed.ts`, `tests/db/parity.test.ts`, `tests/db/repo-pg.test.ts`, `tests/db/committed/concurrency.test.ts`
- Modify: `src/server/repo.ts` (`getRepo`), `vitest.db.config.ts` (thêm `tests/unit/services/**/*.test.ts` vào `include`), `tests/db/global-setup.ts` (seed), `package.json` (`db:seed`, dev `tsx`)

**Interfaces:**
- Consumes: `Repo` và kiểu ở Task 2; `db()`, schema ở Task 1.
- Produces:
  - `pgRepo: Repo`; `getRepo()` trả `pgRepo` khi `MOCK=0`, `mockRepo` khi `MOCK` không đặt hoặc `'1'`, còn lại ném `Error('MOCK must be 0 or 1')`.
  - `mediaUrl(key: string | null): string` = `${mediaBaseUrl}/${key}`; `null` → `/cover-placeholder.svg`.
  - `seedDatabase(opts: { assets: boolean }): Promise<void>` trong `scripts/seed.ts`; CLI `pnpm db:seed [--no-assets] [--force]` từ chối khi host của `DATABASE_URL` không phải `localhost`/`127.0.0.1` mà thiếu `--force`.
  - Hằng `SEED_KEYS` (khóa tệp seed: `cover/seed-<tên tệp>.webp` cho bìa và banner, `page/seed-<tên tệp>.webp` cho trang, `audio/seed-sample.mp3`).

- [ ] **Step 1: Viết test**

```ts
// tests/db/parity.test.ts: same seeded data, same answers from both repos
const sorts = ['updated', 'newest', 'views', 'rating'] as const
it.each(Object.keys(PRESETS))('preset %s cho cùng danh sách', async (k) => {
  for (const sort of sorts) {
    const f = { ...PRESETS[k as keyof typeof PRESETS].query }
    const a = await mockRepo.queryStories(f, sort, { page: 1, pageSize: 50 })
    const b = await pgRepo.queryStories(f, sort, { page: 1, pageSize: 50 })
    expect(b.rows.map((s) => s.slug)).toEqual(a.rows.map((s) => s.slug)); expect(b.total).toBe(a.total)
  }
})
it('tìm chương theo số và theo tên giống nhau', async () => {
  for (const q of ['31', 'chuong', 'CHƯƠNG 1']) for (const sort of ['asc', 'desc'] as const) {
    const a = await mockRepo.listChapterPage('kiem-tam-id', { q, sort, page: 2, pageSize: 50 })
    expect((await pgRepo.listChapterPage('kiem-tam-id', { q, sort, page: 2, pageSize: 50 })).rows.map((c) => c.n)).toEqual(a.rows.map((c) => c.n))
  }
})
```

```ts
// tests/db/repo-pg.test.ts
it('ký tự đại diện của LIKE được hiểu nghĩa đen', async () => {
  for (const q of ['%', '_', '\\']) expect((await queryStories({ q })).total).toBe(0)
})
it('bỏ theo dõi khi chưa theo dõi không giảm followers', async () => {
  const s = (await getRepo().findStoryBySlug('hai-tac-bien-suong'))!
  await setFollow('hai-tac-bien-suong', 'u-khac', false)
  expect((await getRepo().findStoryById(s.id))!.followers).toBe(s.followers)
})
it('gộp truyện chuyển người theo dõi và bình luận rồi xóa nguồn', async () => {
  const src = (await getRepo().findStoryBySlug('quan-tro-cuoi-duong'))!; const dst = (await getRepo().findStoryBySlug('mua-ha-nam-ay'))!
  await getRepo().setFollowing('u-khac', src.id, true)
  await mergeStory(src.id, dst.id, ADMIN)
  expect(await getRepo().findStoryById(src.id)).toBeNull()
  expect(await getRepo().isFollowing('u-khac', dst.id)).toBe(true)
  expect((await listComments('mua-ha-nam-ay', { page: 1 }))!.total).toBeGreaterThan(0)
})
it('xóa truyện xóa chương, bình luận, theo dõi, tiến độ', async () => {
  const s = (await getRepo().findStoryBySlug('kiem-tam-van-dao'))!
  await deleteStory(s.id, ADMIN)
  expect(await getRepo().findChapter(s.id, 1)).toBeNull()
  expect(await getRepo().isFollowing('u1', s.id)).toBe(false)
  expect(await getRepo().getProgress('u1', s.id)).toBeNull()
})
```

(`ADMIN` = `{ id: 'u-admin', name: 'Quản trị', email: 'a@x', avatarUrl: null, role: 'admin' }`.)

```ts
// tests/db/committed/concurrency.test.ts: separate pool connections, undoes its likes and follows in afterEach
it('hai lượt thích cùng lúc không mất lượt', async () => {
  const c = (await getRepo().listRecentComments(1))[0]
  await Promise.all([getRepo().setLike(c.id, 'u1', true), getRepo().setLike(c.id, 'u-khac', true)])
  expect((await getRepo().findComment(c.id))!.likes).toBe(c.likes + 2)
})
it('cùng một người thích hai lần cùng lúc chỉ tính một', async () => {
  const c = (await getRepo().listRecentComments(1))[0]
  await Promise.all([getRepo().setLike(c.id, 'u1', true), getRepo().setLike(c.id, 'u1', true)])
  expect((await getRepo().findComment(c.id))!.likes).toBe(c.likes + 1)
})
```

- [ ] **Step 2:** `pnpm test:db`. Expected: FAIL (`pgRepo` chưa có; mọi test trong `tests/unit/services/` cũng đỏ khi chạy với `MOCK=0`).
- [ ] **Step 3:** Viết `pgRepo` theo từng file miền.
  - Tìm kiếm: `titleNorm`, `authorNorm`, `chapters.titleNorm` lưu `norm(...)` lúc ghi; truy vấn `like '%' || $1 || '%' escape '\'` với `$1` đã thoát `\ % _`. Chương: `q` toàn chữ số thì `n::text like q || '%'`, còn lại so `titleNorm`.
  - Thể loại AND: mỗi slug một `exists`.
  - Mọi `order by` kết thúc bằng `stories.seq` (truyện), `n` (chương) hoặc `comments.seq` (bình luận) để thứ tự khi bằng nhau trùng với thứ tự chèn của `mockRepo`. `rating` xếp `rating desc, views desc, seq`.
  - Số đếm dùng `update … set x = x + 1` trong cùng transaction với dòng gốc; `setLike` dùng `insert … on conflict do nothing returning` để biết có đổi không.
  - `mergeStory`: một transaction. Chuyển `follows` (bỏ trùng), cập nhật `followers` của đích bằng `count(*)`; chuyển `comments` (`chapterN > chapterCount` của đích thì `null`), cộng `commentCount`; xóa `readingProgress` của nguồn; xóa nguồn.
  - `storageUsed`: tổng `uploads.sizeBytes` có `status <> 'orphaned'`, `image` = `cover` + `page`. `dbSizeBytes`: `pg_database_size(current_database())`.
  - URL trả ra ghép bằng `mediaUrl`; `coverKey`, `pages[].key`, `audioKey` giữ khóa.
- [ ] **Step 4:** Viết `scripts/seed.ts` (`--no-assets` lúc này là cách chạy duy nhất; tải tệp lên kho thêm ở Task 5): xóa sạch bảng ứng dụng (giữ `genres`), chèn người dùng, truyện (đúng thứ tự `mockDb.stories` để `seq` khớp), chương sinh bằng chính hàm sinh chương của `mockRepo` (export nó ra), nội dung chữ bằng `getChapterBody` của `mockRepo`, trang và audio trỏ tới `SEED_KEYS`, bình luận + trả lời, theo dõi, tiến độ, và một dòng `uploads` `attached` cho mỗi khóa seed khác nhau. `global-setup.ts` chạy migration rồi `seedDatabase({ assets: false })`.
- [ ] **Step 5:** `pnpm test:db`. Expected: PASS. Test service nào chỉ kiểm cách `mockRepo` hoạt động bên trong (không phải hành vi của hợp đồng) thì đánh dấu `it.runIf(isMockMode())` kèm một dòng comment lý do; không được nới assertion nào khác.
- [ ] **Step 6:** Cổng kiểm đầy đủ. Commit `feat(db): pgRepo trên Postgres, seed dữ liệu giả cho dev và test`.

### Task 4: Đăng nhập bằng Better Auth

**Files:**
- Create: `src/server/auth.ts`, `src/server/auth-policy.ts`, `src/server/mail.ts`, `src/app/api/auth/[...all]/route.ts`, `scripts/admin-grant.ts`, `src/server/services/users.ts`, `tests/db/committed/auth.test.ts`, `tests/unit/auth-policy.test.ts`, `tests/unit/mail.test.ts`, `tests/unit/api/origin.test.ts`
- Modify: `src/server/session.ts` (`getViewer`), `src/server/http.ts` (`withRoute`), `src/server/db/schema.ts` + migration (bảng `session`, `account`, `verification`, `rateLimit` theo `@better-auth/cli generate`), `scripts/seed.ts` (mật khẩu dev), `tests/unit/api/role-routes.test.ts` (ca `MOCK=0`), `package.json` (`admin:grant`)

**Interfaces:**
- Produces:
  - `getAuth(): Auth` (tạo lười, chỉ khi `MOCK=0`). Cấu hình: adapter Drizzle; `emailAndPassword` bật, `sendResetPassword` gọi `sendMail`, `onPasswordReset` đặt `emailVerified = true`; `socialProviders.google` chỉ khi `serverEnv().google`; `user.additionalFields` `role` (mặc định `'reader'`, `input: false`), `imageQuotaBytes`, `audioQuotaBytes` (`input: false`); `rateLimit.storage = 'database'`; `trustedOrigins: [siteUrl]`; `advanced.database.generateId` = `crypto.randomUUID`; một `databaseHooks.account.create.before` gọi `canLinkAccount` và chặn khi trả `false`.
  - `canLinkAccount(user: { emailVerified: boolean } | null, providerId: string): boolean`: `true` khi `user` là `null` (tài khoản mới), khi `providerId === 'credential'`, hoặc khi `user.emailVerified`; còn lại `false`. Khi chặn, lỗi trả về có message `'Email này đã đăng ký bằng mật khẩu nhưng chưa xác nhận. Hãy dùng "Quên mật khẩu" để lấy lại tài khoản rồi nối Google.'`.
  - `sendMail(m: { to: string; subject: string; text: string }): Promise<void>`: có `smtp` thì gửi bằng nodemailer, không có thì `console.info('[mail]', m.to, m.subject, m.text)`.
  - `getViewer()` khi `MOCK=0`: lấy phiên từ `getAuth()` với `headers()` của `next/headers`, rồi đọc vai trò mới nhất bằng `getRepo().findUser(id)`; trả `Me` hoặc `null`.
  - `withRoute`: khi `MOCK=0` và method không phải `GET`/`HEAD`, request có header `Origin` khác `new URL(siteUrl).origin` thì trả 403 `FORBIDDEN` trước khi gọi handler. Không có `Origin` thì cho qua.
  - `grantAdmin(email: string): Promise<AdminUser>` trong `src/server/services/users.ts`; email lạ ném `AppError('NOT_FOUND', 404, 'Không tìm thấy người dùng')`. CLI `pnpm admin:grant <email>`.
  - Seed tạo mật khẩu `matkhau-dev` cho `minhan@example.com` (vai trò lưu `author`), `nguoikhac@example.com` (`author`) và tài khoản admin có sẵn trong dữ liệu giả; email seed đánh dấu đã xác nhận.

- [ ] **Step 1: Viết test**

```ts
// tests/unit/auth-policy.test.ts
it('tài khoản mới hoặc đã xác nhận thì nối được', () => { expect(canLinkAccount(null, 'google')).toBe(true); expect(canLinkAccount({ emailVerified: true }, 'google')).toBe(true) })
it('tài khoản mật khẩu chưa xác nhận thì không nối Google', () => { expect(canLinkAccount({ emailVerified: false }, 'google')).toBe(false) })
it('tạo tài khoản mật khẩu luôn được', () => { expect(canLinkAccount({ emailVerified: false }, 'credential')).toBe(true) })
```

```ts
// tests/unit/api/origin.test.ts (MOCK stubbed per case; handler is a spy)
it('MOCK=0: Origin lạ bị 403', ...)            // POST, Origin https://evil.example → 403 FORBIDDEN, handler not called
it('MOCK=0: không có Origin thì cho qua', ...)  // → handler called
it('MOCK=0: cùng Origin thì cho qua', ...)       // Origin http://localhost:3000
it('MOCK=0: GET không bị kiểm', ...)
it('chế độ giả không kiểm Origin', ...)          // MOCK unset, Origin http://localhost:3100 → handler called
```

```ts
// tests/db/committed/auth.test.ts (unique email per test, rows deleted in afterEach; next/headers mocked to carry the session cookie returned by sign-in)
it('đăng ký: vai trò mặc định reader, gửi role: "admin" trong body bị bỏ qua', ...)
it('đăng nhập rồi getViewer trả Me { id, name, email, role: "reader" }', ...)
it('admin đổi vai trò thì request sau thấy ngay', ...)       // updateUser(id, { role: 'author' }) → next getViewer().role === 'author'
it('quên mật khẩu gửi đúng một mail tới email đó, có liên kết chứa token; đặt lại xong đăng nhập bằng mật khẩu mới, mật khẩu cũ bị từ chối, emailVerified = true', ...) // vi.spyOn sendMail
it('getViewer bỏ qua cookie mock_role khi MOCK=0', ...)     // cookie mock_role=admin, no session → null; replaces the role-routes case
it('grantAdmin đổi vai trò thành admin, email lạ thì NOT_FOUND', ...)
```

```ts
// tests/unit/mail.test.ts
it('không có SMTP thì ghi log người nhận, tiêu đề, nội dung', ...) // console.info called with '[mail]', to, subject, text
```

- [ ] **Step 2:** `pnpm test tests/unit/auth-policy.test.ts tests/unit/api/origin.test.ts tests/unit/mail.test.ts && pnpm test:db tests/db/committed/auth.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài `better-auth nodemailer` (dev `@types/nodemailer`). Sinh schema auth bằng CLI của Better Auth, gộp vào `schema.ts` (bảng `user` của Task 1 giữ cột thêm), `db:generate`. Viết các module theo Interfaces. Không import gì từ `auth.ts` ở tầng module của file dùng trong chế độ giả (chỉ gọi `getAuth()` bên trong nhánh `MOCK=0`).
- [ ] **Step 4:** Ca `getViewer bỏ qua cookie khi không phải chế độ mock` ở `role-routes.test.ts`: giữ nửa `MOCK=1`, chuyển nửa `MOCK=0` sang `tests/db/auth.test.ts` như trên.
- [ ] **Step 5:** `pnpm test && pnpm test:db`. Expected: PASS.
- [ ] **Step 6:** Cổng kiểm đầy đủ. Commit `feat(auth): Better Auth, phiên thật khi MOCK=0, kiểm Origin cho route ghi`.

### Task 5: Kho tệp và tải lên

**Files:**
- Create: `src/server/storage.ts`, `src/lib/webp.ts`, `src/server/services/uploads.ts`, `src/server/db/repo/uploads.ts`, `src/app/api/cron/cleanup/route.ts`, `vercel.json`, `tests/unit/webp.test.ts`, `tests/db/uploads.test.ts`
- Modify: `docker-compose.yml` (service `s3`), `src/server/repo.ts` + `src/server/mock/repo.ts` (method upload), `src/server/db/repo/{stories,chapters}.ts` (gắn/bỏ khóa trong transaction), `src/server/services/author.ts`, `src/app/api/v1/uploads/presign/route.ts`, `scripts/seed.ts` (tải tệp seed khi không có `--no-assets`), `tests/db/global-setup.ts` (tạo bucket), `package.json`

**Interfaces:**
- Consumes: `Repo` Task 2, `serverEnv()` Task 1, `getViewer()` Task 4.
- Produces:
  - `storage.ts`: `presignPut(key: string, contentType: string, sizeBytes: number, expiresInSec: number): Promise<string>` (ký cả `Content-Type` và `Content-Length`), `headObject(key): Promise<{ sizeBytes: number } | null>`, `readRange(key, start: number, end: number): Promise<Uint8Array | null>`, `putObject(key, body: Uint8Array, contentType): Promise<void>` (seed, test), `deleteObjects(keys: string[]): Promise<void>` (lô 1000), `ensureBucket(): Promise<void>` (seed, test). Client S3 tạo lười, `forcePathStyle: true`.
  - `webpSize(bytes: Uint8Array): { width: number; height: number } | null` đọc header `VP8 `, `VP8L`, `VP8X`; không phải WebP hoặc thiếu byte thì `null`.
  - Thêm vào `Repo`: `UploadRow = { key: string; ownerId: string | null; kind: UploadKind; sizeBytes: number; status: 'pending' | 'attached' | 'orphaned'; createdAt: string }`; `insertUpload(u: Omit<UploadRow, 'status'>): Promise<void>`, `findUploads(keys: string[]): Promise<UploadRow[]>`, `pendingBytes(ownerId: string): Promise<{ image: number; audio: number }>`, `confirmUploadSize(key: string, sizeBytes: number): Promise<void>`, `markUploads(keys: string[], status: 'orphaned'): Promise<void>`, `listCleanup(now: string): Promise<string[]>` (orphaned, hoặc pending có `createdAt` cũ hơn 24 giờ, và không còn chỗ nào tham chiếu), `deleteUploads(keys: string[]): Promise<void>`. `mockRepo`: không làm gì, trả rỗng hoặc 0.
  - Trong `pgRepo`, mọi hàm ghi có khóa (`insertStory`, `updateStory`, `insertChapter`, `updateChapter`, `setChapterAudio`, `deleteStory`, `mergeStory`) trong cùng transaction: khóa mới gắn vào thì `attached`; khóa bị thay, bị bỏ, hoặc thuộc truyện bị xóa thì `orphaned` **chỉ khi** không còn `stories.coverKey`, `stories.bannerKey`, `chapterPages.key`, `chapterAudio.key` nào trỏ tới.
  - `uploads.ts`: `payerFor(story: StoryRow | null, viewer: Me): string` (chủ truyện nếu có, còn lại người đang tải) và `verifyNewKeys(kind: UploadKind, keys: string[], payerId: string, field: string): Promise<Map<string, { sizeBytes: number; width?: number; height?: number }>>`. Khi `isMockMode()` trả ngay một map với `360×480` và cỡ ước lượng hiện có (`shortcut:` chế độ giả không có kho tệp). Khi thật: khóa không có trong `uploads`, sai loại, không còn `pending`, `ownerId` khác `payerId`, hoặc `headObject` trả `null` → 400 `VALIDATION_ERROR` với `fields[field] = 'Tệp chưa được tải lên hoặc không hợp lệ'`; ảnh trang mà `webpSize` trả `null` → 400 `'Ảnh phải là WebP'`; cỡ thật vượt `LIMITS[kind]` hoặc vượt hạn mức của `payerId` → `markUploads([key], 'orphaned')` rồi 413 `QUOTA_EXCEEDED`; hợp lệ → `confirmUploadSize`.
  - Service tác giả gọi `verifyNewKeys` cho khóa mới (so với dòng đang lưu) trước khi gọi repo. Chỉ khi `MOCK=0`: `createStory` (cover, `payer = viewer`), `updateStory` (cover), `createChapter`/`updateChapter` (`pageKeys` → `pages` có kích thước), `setChapterAudio`.
  - Presign khi `MOCK=0`: tính `payer`, kiểm hạn mức bằng `storageUsed(payer) + pendingBytes(payer) + sizeBytes`, `insertUpload`, trả `presignPut(...)`, hết hạn 15 phút. Khi `MOCK=1` giữ URL giả hiện tại.
  - `GET /api/cron/cleanup`: `MOCK=1` → 204. Thật: header `Authorization` khác `Bearer ${cronSecret}` → 401 `UNAUTHENTICATED`; còn lại `listCleanup` → `deleteObjects` → `deleteUploads`, trả `{ deleted: number }`. `vercel.json`: `{ "crons": [{ "path": "/api/cron/cleanup", "schedule": "0 19 * * *" }] }`.
  - `docker-compose.yml` thêm service `s3`: image `rustfs/rustfs` (ghim một tag cụ thể lúc làm), cổng `9000`, khóa truy cập `truyen`/`truyen-secret`. Nếu presigned PUT của RustFS không chạy được ở Step 5 thì đổi sang SeaweedFS (`server -s3`) và ghi lý do trong commit.
  - Seed khi có tệp: `sharp` chuyển SVG trong `public/mock/img/` sang WebP (giữ kích thước gốc, chất lượng 75); `@breezystack/lamejs` mã hóa lại sóng sin của `scripts/gen-mock-audio.mjs` thành MP3 64 kbps mono 60 giây; `putObject` lên các khóa trong `SEED_KEYS`.

- [ ] **Step 1: Viết test**

```ts
// tests/unit/webp.test.ts (fixtures built with sharp)
it.each([['lossy', {}], ['lossless', { lossless: true }], ['alpha (VP8X)', { alphaQuality: 50 }]])('đọc kích thước WebP %s', async (_n, o) => {
  const b = await sharp({ create: { width: 37, height: 21, channels: 4, background: '#0000' } }).webp(o).toBuffer()
  expect(webpSize(new Uint8Array(b))).toEqual({ width: 37, height: 21 })
})
it('PNG và dữ liệu cụt trả null', async () => {
  expect(webpSize(new Uint8Array(await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).png().toBuffer()))).toBeNull()
  expect(webpSize(new Uint8Array([0x52, 0x49, 0x46, 0x46]))).toBeNull()
})
```

```ts
// tests/db/uploads.test.ts (helper: presign as viewer, then putObject the bytes directly)
it('presign → tải → tạo chương: trang có kích thước thật, upload thành attached với cỡ thật', ...)
it('admin tải bìa cho truyện của tác giả: dung lượng tính cho chủ truyện', ...)
it('khóa của người khác bị 400', ...)
it('khóa đã gắn ở chương khác bị 400', ...)
it('tệp thật lớn hơn giới hạn trang thì 413 và upload thành orphaned', ...) // putObject 1.5MB under a page key
it('ảnh PNG đặt tên .webp bị 400 "Ảnh phải là WebP"', ...)
it('bỏ một trang khi sửa chương: tệp thành orphaned, cron xóa object và dòng', ...)
it('khóa còn được chương khác dùng thì không bị orphaned khi một chương bỏ nó', ...) // two chapters inserted via repo with the same seed key
it('pending quá 24 giờ bị dọn, pending mới thì giữ', ...)
it('presign thứ hai vượt hạn mức vì tính cả pending', ...)          // quota 1MB, two 600KB presigns → second 413
it('cron sai hoặc thiếu Bearer thì 401', ...)
```

- [ ] **Step 2:** `pnpm test tests/unit/webp.test.ts && pnpm test:db tests/db/uploads.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài `@aws-sdk/client-s3 @aws-sdk/s3-request-presigner` và dev `sharp @breezystack/lamejs`. Viết các module theo Interfaces.
- [ ] **Step 4:** `docker compose up -d --wait && pnpm test && pnpm test:db`. Expected: PASS.
- [ ] **Step 5:** `pnpm db:seed` vào DB dev (có tệp). Expected: không lỗi, `headObject('audio/seed-sample.mp3')` trả cỡ khác 0.
- [ ] **Step 6:** Cổng kiểm đầy đủ. Commit `feat(storage): presign S3, kiểm và gắn tệp tải lên, dọn tệp mồ côi`.

### Task 6: Hạn mức, bộ đếm và chặn tải lên

**Files:**
- Create: `src/server/cloudflare.ts`, `src/server/services/alerts.ts`, `src/server/services/usage.ts` (ước lượng `storyBytes` của chế độ giả đã chuyển sang `src/server/mock/usage.ts` ở Task 2), `tests/unit/cloudflare.test.ts`, `tests/db/usage.test.ts`
- Modify: `src/lib/admin.ts` (`blockedKinds`), `src/server/services/{admin,author}.ts`, `src/app/api/v1/uploads/presign/route.ts`, `src/app/api/cron/cleanup/route.ts`, `src/server/repo.ts` + hai repo (method cảnh báo), `tests/unit/` test của `blockedKinds` nếu có

**Interfaces:**
- Produces:
  - `blockedKinds(r2UsedBytes, r2Limit, workerUsed, workerLimit): UploadKind[]`: cả ba loại khi `r2UsedBytes >= 0.9 * r2Limit` hoặc `workerUsed >= 0.9 * workerLimit`, còn lại `[]`. Chữ ký không đổi.
  - `workerRequestsToday(): Promise<number>`: không có `serverEnv().cloudflare` thì `0`, không gọi mạng. Có thì POST `https://api.cloudflare.com/client/v4/graphql` với `Authorization: Bearer <apiToken>`, đếm tổng `requests` của script `workerName` trong ngày UTC hiện tại (`workersInvocationsAdaptive`; đối chiếu lại tên trường với tài liệu Cloudflare lúc làm), định hình kết quả bằng zod, nhớ 5 phút. Lỗi mạng hoặc sai dạng: `console.error` rồi trả `0`.
  - `usage.ts`: `authorQuotas(userId: string): Promise<{ image: Quota; audio: Quota }>` (dùng `storageUsed(userId)` và hạn mức của user, mặc định `DEFAULT_IMAGE_LIMIT`/`DEFAULT_AUDIO_LIMIT`), `storageUsage(): Promise<StorageUsage>` (giới hạn R2 `10 * 1024 ** 3`, DB `0.5 * 1024 ** 3`, Worker `100_000`; chế độ giả giữ `12_345` request), `isDbBlocked(): Promise<boolean>` (`dbSizeBytes() >= 0.9 * DB_LIMIT`). `getAdminOverview` và `getAuthorDashboard` dùng các hàm này.
  - Chặn DB: `createChapter`, và `updateChapter` khi patch có `paragraphs` hoặc `pageKeys`, ném `AppError('UPLOAD_BLOCKED', 503, 'Bộ nhớ hệ thống sắp đầy, tạm thời chưa thể lưu nội dung chương')` khi `isDbBlocked()`. Sửa riêng tiêu đề hoặc số chương vẫn được.
  - Thêm vào `Repo`: `listAlerts(): Promise<string[]>`, `raiseAlert(kind: string, now: string): Promise<void>`, `clearAlert(kind: string): Promise<void>`, `notifyAdmins(text: string, href: string, now: string): Promise<void>`; `mockRepo` không làm gì.
  - `checkUsageAlerts(now: string): Promise<void>` (gọi ở cron cleanup): với từng loại `r2`, `db`, `worker`, vượt 90% mà chưa có cảnh báo thì `raiseAlert` + `notifyAdmins` (`kind: 'system'`, `href: '/quan-tri'`, text lần lượt `'Kho ảnh và audio đã dùng quá 90% gói miễn phí, hệ thống đang chặn tải lên.'`, `'Database đã dùng quá 90% gói miễn phí, hệ thống đang chặn lưu nội dung chương.'`, `'Lượt tải ảnh và audio hôm nay đã quá 90% giới hạn của Worker, hệ thống đang chặn tải lên.'`); xuống dưới 90% mà còn cảnh báo thì `clearAlert`.

- [ ] **Step 1: Viết test**

```ts
// in the existing admin lib test file (or tests/unit/admin-lib.test.ts)
const GiB = 1024 ** 3
it('chặn từ 90%', () => {
  expect(blockedKinds(9 * GiB, 10 * GiB, 0, 100_000)).toEqual(['cover', 'page', 'audio'])
  expect(blockedKinds(8.9 * GiB, 10 * GiB, 0, 100_000)).toEqual([])
  expect(blockedKinds(0, 10 * GiB, 90_000, 100_000)).toEqual(['cover', 'page', 'audio'])
})
```

```ts
// tests/unit/cloudflare.test.ts (env and fetch stubbed)
it('không cấu hình thì 0 và không gọi mạng', ...)
it('đọc tổng requests từ GraphQL', ...)            // payload sum.requests 4321 → 4321
it('nhớ 5 phút', ...)                                // two calls → fetch once; advance timers 5 min → twice
it('lỗi mạng hoặc sai dạng thì 0 và ghi log', ...)
```

```ts
// tests/db/usage.test.ts
it('dung lượng tác giả tách ảnh và audio, bỏ tệp orphaned', ...)
it('DB chạm 90%: tạo chương bị 503 UPLOAD_BLOCKED, sửa tiêu đề vẫn được', ...) // vi.spyOn(getRepo(), 'dbSizeBytes').mockResolvedValue(0.9 * 0.5 * 1024 ** 3)
it('R2 chạm 90%: presign bị 503 UPLOAD_BLOCKED', ...)
it('cảnh báo báo mọi admin một lần, xuống dưới 90% rồi vượt lại thì báo lần nữa', ...)
```

- [ ] **Step 2:** Chạy các test trên. Expected: FAIL.
- [ ] **Step 3:** Viết theo Interfaces. Chế độ giả: số liệu admin vẫn từ ước lượng hiện tại (dưới 90%, nên không có gì bị chặn).
- [ ] **Step 4:** `pnpm test && pnpm test:db`. Expected: PASS.
- [ ] **Step 5:** Cổng kiểm đầy đủ. Commit `feat(usage): hạn mức theo tệp thật, đếm request Worker, chặn ở 90% và báo admin`.

### Task 7: 12 route còn thiếu của hợp đồng

**Files:**
- Create: `src/app/api/v1/home/route.ts`, `stories/[slug]/route.ts`, `stories/[slug]/related/route.ts`, `stories/[slug]/chapters/[n]/audio/route.ts`, `genres/route.ts`, `me/library/route.ts`, `me/notifications/route.ts`, `author/dashboard/route.ts`, `author/stories/[id]/chapters/route.ts` (thêm `GET` vào file có sẵn), `admin/overview/route.ts`, `admin/users/route.ts`, `admin/duplicates/route.ts` (đều dưới `src/app/api/v1/`), `tests/unit/api/read-routes.test.ts`

**Interfaces:**
- Consumes: service hiện có; `pageNotifications` (Task 2); `viewerId()`, `requireRole`, `requireViewer`, `requireAuthorRole`, `intParam`, `readQuery`, `optInt` ở `src/server/route.ts`.
- Produces (query sai kiểu → 400 `VALIDATION_ERROR` qua zod):
  - `GET /home` → `getHomeFeed(viewerId)`; `GET /stories/{slug}` → `getStory` hoặc 404; `GET /stories/{slug}/related` → `getRelated`; `GET /stories/{slug}/chapters/{n}/audio` → `getChapterAudio` hoặc 404 `'Chương này chưa có audio'`; `GET /genres`.
  - `GET /me/library?tab=reading|following` (mặc định `reading`) → `getLibrary`; `GET /me/notifications?page=` → `pageNotifications` (`pageSize` 20).
  - `GET /author/dashboard`; `GET /author/stories/{id}/chapters?status=draft|published&page=` → `listAuthorChapters`.
  - `GET /admin/overview` (admin), `GET /admin/users?q=&role=&page=` (admin) → `listUsers`, `GET /admin/duplicates` (`requireRole('mod', 'admin')`).

- [ ] **Step 1: Viết test** (chế độ giả, cookie giả như `role-routes.test.ts`)

```ts
it('GET /home có 5 hero', ...)
it('GET /stories/kiem-tam-van-dao 200, slug lạ 404', ...)
it('GET related tối đa 10, không chứa chính nó', ...)
it('GET audio chương 305 có durationSec 60, chương 1 thì 404', ...)
it('GET /genres đủ 13', ...)
it('GET /me/library khách 401, tab=abc 400, reader được', ...)
it('GET /me/notifications trả Paginated trang 1', ...)
it('GET /author/dashboard reader 403, author 200', ...)
it('GET chương tác giả: truyện người khác 403, status=draft chỉ có nháp', ...)
it('GET /admin/overview author 403, admin 200 có storage', ...)
it('GET /admin/users?role=admin chỉ admin, page=0 thì 400', ...)
it('GET /admin/duplicates reader 403, admin 200', ...)
```

- [ ] **Step 2:** `pnpm test tests/unit/api/read-routes.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết 12 route, mỗi route vài dòng như các route hiện có.
- [ ] **Step 4:** `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Cổng kiểm đầy đủ. Commit `feat(api): mở route cho các endpoint chỉ-hàm để app di động dùng`.

### Task 8: Thông báo, lượt xem, giới hạn tốc độ

**Files:**
- Create: `src/server/rate-limit.ts`, `tests/db/activity.test.ts`, `tests/unit/rate-limit.test.ts`
- Modify: `src/server/db/repo/{chapters,comments,stories,notifications}.ts`, `src/server/repo.ts` + `mockRepo` (`hitRateLimit`), `src/server/services/chapters.ts`, `src/app/api/v1/stories/[slug]/comments/route.ts`, `src/app/api/v1/comments/[id]/report/route.ts`, `src/app/api/v1/uploads/presign/route.ts`

**Interfaces:**
- Produces:
  - `pgRepo.publishChapter` (chỉ lần chuyển từ nháp sang đăng): trong cùng transaction, `insert … select` một thông báo `new_chapter` cho mỗi người theo dõi truyện, trừ chủ truyện; `text` = `` `${story.title} vừa có chương ${n}.` ``, `href` = `` `/truyen/${story.slug}/chuong/${n}` ``.
  - `pgRepo.insertComment` khi có `parentId`: thông báo `reply` cho tác giả bình luận gốc nếu khác người trả lời; `text` = `` `${user.name} đã trả lời bình luận của bạn ở ${story.title}.` ``, `href` = `` `/truyen/${story.slug}/binh-luan` ``.
  - `getChapter` (service) gọi `incrementViews(story.id)` khi trả được chương.
  - Thêm vào `Repo`: `hitRateLimit(key: string, windowSec: number, now: string): Promise<number>` (số lần trong cửa sổ hiện tại sau khi cộng; `mockRepo` trả `0`).
  - `rateLimit(key: string, limit: number, windowSec: number): Promise<void>`: `MOCK=1` thì không làm gì; vượt `limit` ném `AppError('RATE_LIMITED', 429, 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút')`. Áp sau bước kiểm phiên: bình luận `comment:<userId>` 5 lần/60 giây, báo cáo `report:<userId>` 10 lần/3600 giây, presign `presign:<userId>` 120 lần/60 giây.

- [ ] **Step 1: Viết test**

```ts
// tests/db/activity.test.ts
it('đăng chương: mỗi người theo dõi nhận đúng một thông báo, chủ truyện thì không', ...)
it('đăng lại chương đã đăng không tạo thông báo mới', ...)
it('trả lời bình luận người khác tạo thông báo reply, tự trả lời mình thì không', ...)
it('pageNotifications mới nhất trước, có total', ...)
it('đọc chương hai lần thì views tăng 2', ...)
it('bình luận thứ 6 trong một phút bị 429, người khác không bị ảnh hưởng, sang phút sau lại được', ...) // vi.setSystemTime
```

```ts
// tests/unit/rate-limit.test.ts
it('chế độ giả không bao giờ chặn', async () => {
  for (let i = 0; i < 20; i++) await expect(rateLimit('comment:u1', 5, 60)).resolves.toBeUndefined()
})
```

- [ ] **Step 2:** `pnpm test tests/unit/rate-limit.test.ts && pnpm test:db tests/db/activity.test.ts`. Expected: FAIL (`rateLimit` chưa có).
- [ ] **Step 3:** Viết theo Interfaces.
- [ ] **Step 4:** `pnpm test && pnpm test:db`. Expected: PASS (chế độ giả không có thông báo mới, không đếm lượt xem, không giới hạn tốc độ).
- [ ] **Step 5:** Cổng kiểm đầy đủ. Commit `feat(activity): thông báo chương mới và trả lời, đếm lượt xem, giới hạn tốc độ`.

### Task 9: Worker phục vụ media

**Files:**
- Create: `workers/media/src/index.ts`, `workers/media/wrangler.toml`, `workers/media/tsconfig.json`, `tests/unit/worker-media.test.ts`
- Modify: `package.json` (dev `@cloudflare/workers-types`; `typecheck` thêm `tsc -p workers/media --noEmit`)

**Interfaces:**
- Produces:
  - `MEDIA_KEY = /^(cover|page)\/[\w-]+\.webp$|^audio\/[\w-]+\.mp3$/` (chép từ `UPLOAD_KEY`, vì Worker không kéo zod vào bundle).
  - `handleMedia(req: Request, bucket: Pick<R2Bucket, 'get'>): Promise<Response>`; `export default { fetch: (req, env: { MEDIA: R2Bucket }) => handleMedia(req, env.MEDIA) }`.
  - Chỉ `GET`; method khác 405. Khóa = path bỏ dấu `/` đầu; không khớp `MEDIA_KEY` thì 404 và không gọi bucket. Gọi `bucket.get(key, { range: req.headers })`; không có thì 404. Header: `Content-Type` (`image/webp` hoặc `audio/mpeg`), `ETag`, `Accept-Ranges: bytes`, `Cache-Control: public, max-age=31536000, immutable`. Có `range` thì 206 với `Content-Range: bytes <start>-<end>/<size>`.
  - `wrangler.toml`: `name = "truyen-media"`, `main = "src/index.ts"`, `[[r2_buckets]] binding = "MEDIA"`, `bucket_name` để trống kèm chú thích cho chủ dự án điền.

- [ ] **Step 1: Viết test** (môi trường node, bucket giả trả object có `body`, `size`, `httpEtag`, `range`)

```ts
it('ảnh 200 với cache immutable và ETag', ...)
it('Range bytes=0-99 của tệp 1000 byte trả 206, Content-Range bytes 0-99/1000, thân 100 byte', ...)
it.each(['/backups/2026-12-11.sql.gz', '/../x', '/cover/a.png', '/page/a.webp/x'])('khóa %s ngoài định dạng thì 404, không gọi bucket', ...)
it('không có object thì 404', ...)
it('POST bị 405', ...)
it('MEDIA_KEY khớp UPLOAD_KEY trên các khóa mẫu', ...)   // compare with UPLOAD_KEY from src/lib/api/schemas.ts
```

- [ ] **Step 2:** `pnpm test tests/unit/worker-media.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết Worker.
- [ ] **Step 4:** `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Cổng kiểm đầy đủ. Commit `feat(worker): Worker phục vụ ảnh và audio từ R2, hỗ trợ Range`.

### Task 10: Vận hành và bàn giao

**Files:**
- Create: `instrumentation.ts`, `Dockerfile`, `.dockerignore`, `docker-compose.prod.yml`, `.github/workflows/backup.yml`
- Modify: `next.config.ts`, `package.json`, `.env.example`, `README.md`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (mục 5: Auth.js → Better Auth, trỏ tới spec backend)

**Interfaces:**
- Produces:
  - `instrumentation.ts`: `register()` chỉ khởi tạo `@sentry/nextjs` khi `NEXT_RUNTIME === 'nodejs'` và có `SENTRY_DSN` (`tracesSampleRate: 0`); `export const onRequestError = Sentry.captureRequestError`. Chỉ phía server; phía trình duyệt để giai đoạn tích hợp.
  - `next.config.ts`: `output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined` (giữ `pnpm start` của e2e như cũ).
  - `Dockerfile` nhiều tầng trên `node:22-alpine` + pnpm, build với `BUILD_STANDALONE=1`, chạy `node server.js` cổng 3000. `docker-compose.prod.yml`: `app` + `postgres:17` (volume) + service `migrate` chạy `pnpm db:migrate` một lần trước `app`.
  - `backup.yml`: `schedule: '0 20 * * *'` + `workflow_dispatch`. Bước đầu thoát 0 kèm `::notice::` khi secret `DATABASE_URL` rỗng. Còn lại: `docker run --rm postgres:17 pg_dump --no-owner "$DATABASE_URL" | gzip > backup.sql.gz`, rồi `aws s3 cp` lên `s3://$S3_BUCKET/backups/<YYYY-MM-DD>.sql.gz` với `--endpoint-url $S3_ENDPOINT`. Giữ 7 bản bằng lifecycle rule của R2 (việc của chủ dự án, ghi trong README).
  - README thêm mục "Backend (MOCK=0)": `docker compose up -d --wait`, `pnpm db:migrate`, `pnpm db:seed`, `MOCK=0 pnpm dev`, tài khoản dev và mật khẩu `matkhau-dev`, `pnpm test:db`, `pnpm admin:grant`. Thay mục "Bước tiếp theo" bằng danh sách việc của giai đoạn tích hợp và việc deploy của chủ dự án, chép từ spec backend mục 8, kèm tên từng biến môi trường cần đặt và lifecycle rule `backups/` 7 ngày.

- [ ] **Step 1:** `pnpm build`. Expected: PASS khi không có `SENTRY_DSN` và khi có một DSN giả.
- [ ] **Step 2:** `docker build -t truyen .`. Expected: build xong. Nếu máy không chạy được Docker build thì ghi rõ là đã bỏ qua.
- [ ] **Step 3:** `docker compose -f docker-compose.prod.yml up -d --wait` rồi mở `http://localhost:3000` với `MOCK=1`. Expected: trang chủ 200.
- [ ] **Step 4:** Cổng kiểm đầy đủ, cả `pnpm test:db`. Expected: PASS.
- [ ] **Step 5:** Commit `chore(ops): Sentry phía server, Dockerfile, sao lưu hằng đêm, README backend`.
