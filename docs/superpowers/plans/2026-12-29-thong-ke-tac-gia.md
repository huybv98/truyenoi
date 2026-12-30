# Thống kê cho tác giả: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tác giả xem được 30 ngày gần nhất của mọi truyện và của từng truyện, và biết người đọc bỏ dở ở chương nào.

**Architecture:** Hai hàm đọc mới trong `Repo`: `storyDailyStats` (số theo truyện và ngày) và `readerPlaces` (số người ở từng chương, tính từ `reading_progress`). Service `author-stats.ts` kiểm quyền, điền đủ 30 ngày và sắp xếp. Hai trang server gọi thẳng service. Bảng 30 ngày tách từ trang thống kê của quản trị thành thành phần dùng chung.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-thong-ke-tac-gia-design.md`

Đường dẫn dưới đây tính từ `apps/web/`, trừ khi bắt đầu bằng `docs/` hoặc `apps/`.

## Global Constraints

- Không migration, không gói mới, không endpoint `/api/v1` mới, không đổi `packages/api` và `apps/mobile/src`.
- Không đổi cách đếm lượt đọc (`incrementViews`).
- Repo giả và Postgres trả cùng kết quả. Service test chạy trên cả hai qua `pnpm test:db`.
- Ngày là ngày Việt Nam, tính bằng `vnDay` (`src/lib/vn-day.ts`). Cửa sổ: 30 ngày là `vnDay(now, 29)` tới nay, 7 ngày là `vnDay(now, 6)` tới nay.
- Không trả mã hay tên người đọc ra khỏi `Repo`, chỉ trả số đếm.
- Màu lấy từ token, icon Phosphor, vùng chạm ≥ 44px trên màn cảm ứng, giữ `focus-visible`. Comment trong code viết tiếng Anh.
- `src/server/mock/repo.ts` đã 483 dòng: hàm mới đặt ở tệp riêng.
- Mỗi task một commit, tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm. Chỉ `git add` tệp của task: cây làm việc đang có thay đổi khác ở `mail.ts`, `digest.ts`, `digest.test.ts`.

## Review Focus

- Truyện ra chương mới sau thời gian dài: người đã đọc hết chương cũ không bị tính là bỏ dở (Task 2, người B).
- Chương đăng lúc 00:30 giờ Việt Nam vào đúng ngày đó, không vào hôm trước (Task 1).
- Tác giả chưa có truyện nào: trang mở được, 30 dòng 0, không lỗi (Task 1, Task 3).
- Người chỉ nghe, chưa đọc: vẫn có vị trí (Task 2, người G).
- Tác giả đổi mã truyện trên URL sang truyện người khác: bị chặn (Task 2, Task 3).

---

### Task 1: Số liệu theo ngày

**Files:**
- Create: `src/server/db/repo/author-stats.ts`, `src/server/mock/author-stats.ts`, `src/server/services/author-stats.ts`
- Modify: `src/server/repo.ts`, `src/server/db/repo/index.ts`, `src/server/mock/repo.ts` (chèn module, `isFollowing`, `setFollowing`, `listFollowing`), `src/server/mock/state.ts`, `src/server/mock/account.ts:43`, `src/server/mock/data.ts`, `scripts/seed.ts:167`, `src/server/services/author.ts` (thêm `export` cho `requireAuthor`)
- Test: `tests/unit/services/author-stats.test.ts`, `tests/db/parity.test.ts`

**Interfaces:**
- Consumes: `STATS_DAYS` (30) từ `services/admin-stats.ts`; `requireAuthor(viewer)` từ `services/author.ts`.
- Produces:

```ts
// src/server/repo.ts
export interface StoryDayCounts { storyId: string; day: string; views: number; follows: number; chapters: number; comments: number; reviews: number }
// Repo: days from `since` (Vietnam day) that have any activity of these stories, in any order; empty days are left out.
storyDailyStats(storyIds: string[], since: string): Promise<StoryDayCounts[]>

// src/server/services/author-stats.ts
export type AuthorDay = Omit<StoryDayCounts, 'storyId'>
export interface AuthorStoryStats { id: string; title: string; views7: number; views30: number; views: number; followers: number; rating: number; ratingCount: number }
export interface AuthorStats { days: AuthorDay[]; stories: AuthorStoryStats[] }
export async function getAuthorStats(viewer: Me | null): Promise<AuthorStats>
```

- [ ] **Step 1: Viết test thất bại** `tests/unit/services/author-stats.test.ts`

Dùng `resetMockState` và `viewerOf` như `admin-stats.test.ts`. `s` là truyện mới do `u1` tạo bằng `createStory`; `before` là kết quả trước khi ghi, vì `u1` còn có truyện seed.

```ts
it('đủ 30 ngày, mới nhất trên cùng; mỗi loại vào đúng ngày của nó', async () => {
  // Ghi cho s: incrementViews hôm nay ×2, vnDay(now, 6) ×1, vnDay(now, 7) ×1; u-khac theo dõi; u-kiem-khach bình luận và chấm 5 sao;
  // chương 1 publishChapter với giờ `${vnDay(now, 2)}T00:30:00+07:00`.
  expect(after.days.map((d) => d.day)).toEqual(Array.from({ length: 30 }, (_, i) => vnDay(now, i)))
  const diff = (i: number, k: 'views' | 'follows' | 'chapters' | 'comments' | 'reviews') => after.days[i][k] - before.days[i][k]
  expect([diff(0, 'views'), diff(6, 'views'), diff(7, 'views')]).toEqual([2, 1, 1])
  expect([diff(0, 'follows'), diff(0, 'comments'), diff(0, 'reviews')]).toEqual([1, 1, 1])
  expect([diff(2, 'chapters'), diff(3, 'chapters')]).toEqual([1, 0])
  expect(after.stories.find((x) => x.id === s.id)).toMatchObject({ views7: 3, views30: 4, views: 4, followers: 1, rating: 5, ratingCount: 1 })
})
it('bỏ theo dõi thì không còn trong Theo dõi mới', ...)            // setFollowing true rồi false: days[0].follows bằng before
it('không tính truyện của người khác', ...)                          // incrementViews('long-vuong-id', today): kết quả không đổi
it('truyện đọc nhiều nhất 30 ngày đứng đầu', ...)                   // views30 giảm dần
it('tác giả chưa có truyện: 30 ngày số 0, danh sách rỗng', ...)      // viewer u-khac
it('chỉ tác giả và quản trị viên', ...)                              // reader, mod: 403; null: 401
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test author-stats`
Expected: FAIL, không tìm thấy `@/server/services/author-stats`.

- [ ] **Step 3: Repo giả ghi giờ theo dõi**

`State.follows` đổi thành `Map<string, Map<string, string>>` (người → truyện → giờ ISO). `mockDb` thêm `followedAt: at(3 * 1440)`; `mockDb.followed` giữ nguyên. `setFollowing` ghi giờ hiện tại. `scripts/seed.ts` đặt `createdAt: new Date(mockDb.followedAt)` cho `follows`, để hai repo khớp ngày.

- [ ] **Step 4: Viết `storyDailyStats` ở hai repo**

Postgres: năm truy vấn trong `Promise.all`, nhóm theo truyện và ngày, cùng cách đổi ngày và chặn `from` như `dailyStats` (`db/repo/admin-stories.ts`), thêm `inArray(storyId, storyIds)`. `follows` tính theo `createdAt`, `chapters` theo `publishedAt`. Danh sách rỗng trả `[]`.

- [ ] **Step 5: Viết `getAuthorStats`**

Lấy truyện bằng `listStoriesByOwner(user.id)`, gọi `storyDailyStats` một lần, cộng dồn hai chiều: theo ngày cho `days`, theo truyện cho `views7` và `views30`. Bằng `views30` thì giữ thứ tự của `listStoriesByOwner`.

- [ ] **Step 6: Thêm parity** vào `tests/db/parity.test.ts`, cạnh "số liệu theo ngày giống nhau trong cửa sổ 30 ngày"

```ts
it('số liệu theo ngày của từng truyện giống nhau', async () => {
  const run = async (r: typeof pgRepo) => (await r.storyDailyStats(['kiem-tam-id', 'hai-tac-id'], '2026-11-20'))
    .sort((a, b) => a.day.localeCompare(b.day) || a.storyId.localeCompare(b.storyId))
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg.reduce((n, d) => n + d.follows, 0)).toBe(2)
})
```

Mốc cố định vì đồng hồ của dữ liệu giả đứng ở 2026-12-10.

- [ ] **Step 7: Chạy, phải xanh**

Run: `pnpm --filter @truyenoi/web test`, rồi `pnpm test:db`, rồi `pnpm typecheck`
Expected: PASS cả ba. `test:db` cần Postgres và S3 trong `docker-compose.yml`; cổng khác mặc định thì đặt `TEST_DATABASE_URL` và `TEST_S3_ENDPOINT`.

- [ ] **Step 8: Commit** `feat(author): số liệu theo ngày cho truyện của tác giả`

---

### Task 2: Người đọc dừng ở đâu

**Files:**
- Modify: `src/server/repo.ts`, `src/server/db/repo/author-stats.ts`, `src/server/mock/author-stats.ts`, `src/server/services/author-stats.ts`
- Test: `tests/unit/services/author-stats.test.ts`, `tests/db/parity.test.ts`

**Interfaces:**
- Consumes: `AuthorDay`, `storyDailyStats` (Task 1); `requireStoryAccess(storyId, viewer)` từ `services/shared.ts`.
- Produces:

```ts
// src/server/repo.ts
// One row per chapter n that is some reader's place: the higher of the chapter they read and the one they listen to.
// stopped: of those, the ones quiet since before `before` (ISO) although a later chapter was already published by then.
readerPlaces(storyId: string, before: string): Promise<{ n: number; readers: number; stopped: number }[]>

// src/server/services/author-stats.ts
export const STOPPED_AFTER_DAYS = 14
export const TOP_STOPS = 10
export interface ReaderStats { readers: number; caughtUp: number; stopped: number; stops: { n: number; readers: number }[] }
export interface StoryStats { id: string; title: string; days: AuthorDay[]; readers: ReaderStats }
export async function getStoryStats(storyId: string, viewer: Me | null): Promise<StoryStats>
```

- [ ] **Step 1: Viết test thất bại**

Truyện mới do `u1` tạo. Chương 1, 2, 3 đăng 20 ngày trước, chương 4 đăng 1 ngày trước (`repo.insertChapter`, `repo.publishChapter(id, giờ)`). Mỗi người một `advanceProgress` với `at` như bảng, `force: false`.

| Người | Đọc | Nghe | Lần cuối | Kết quả |
| --- | --- | --- | --- | --- |
| A, E | 1 | | 15 ngày trước | dừng ở 1 |
| F | 2 | | 15 ngày trước | dừng ở 2 |
| B | 1 | 3 | 15 ngày trước | ở 3, không dừng: chương 4 mới ra |
| C | 2 | | hôm nay | ở 2, không dừng |
| D | 4 | | hôm nay | đang ở chương mới nhất |
| G | | 2 | 15 ngày trước | dừng ở 2 |

```ts
it('đếm người đọc, người ở chương mới nhất và chỗ dừng', async () => {
  expect((await getStoryStats(s.id, U1)).readers).toEqual({ readers: 7, caughtUp: 1, stopped: 4, stops: [{ n: 1, readers: 2 }, { n: 2, readers: 2 }] })
})
it('chỉ liệt kê 10 chương, bằng nhau thì chương nhỏ trước', ...)   // 12 chương cũ, 11 người dừng ở 1..11: stopped 11, stops là 1..10
it('chưa ai đọc: mọi số là 0', ...)                                 // { readers: 0, caughtUp: 0, stopped: 0, stops: [] }
it('days chỉ gồm truyện này', ...)                                  // incrementViews('hai-tac-id', today) không đổi days của s
it('người khác bị chặn, quản trị viên xem được', ...)               // u-khac: 403; admin: có kết quả; mã không có: 404
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test author-stats`
Expected: FAIL, `getStoryStats` không có.

- [ ] **Step 3: Viết `readerPlaces`**

Postgres, một câu lệnh:

```sql
with seen as (select greatest(read_n, listen_n) as n, last_read_at from reading_progress where story_id = $1)
select n, count(*)::int as readers,
  (count(*) filter (where last_read_at < $2 and n < (
    select max(c.n) from chapters c where c.story_id = $1 and c.status = 'published' and c.published_at < $2)))::int as stopped
from seen where n is not null group by n
```

`reading_progress` không có index theo `story_id`, nên câu này quét cả bảng. Chấp nhận vì chỉ tác giả mở trang này. Ghi trong code: `shortcut: scans reading_progress, add an index on story_id once the table passes a few hundred thousand rows`.

- [ ] **Step 4: Viết `getStoryStats`**

`before` là hiện tại trừ `STOPPED_AFTER_DAYS` ngày. `caughtUp` là số người có `n >= story.chapterCount`. `stops` lấy dòng `stopped > 0`, xếp `stopped` giảm dần rồi `n` tăng dần, lấy `TOP_STOPS` dòng. Phần điền 30 ngày dùng chung một hàm nội bộ với `getAuthorStats`.

- [ ] **Step 5: Thêm parity:** `readerPlaces('kiem-tam-id', '2026-12-15T00:00:00.000Z')` giống nhau ở hai repo và bằng `[{ n: 312, readers: 1, stopped: 1 }]` (seed: đọc 312, nghe 305).

- [ ] **Step 6: Chạy, phải xanh:** ba lệnh của Task 1, Step 7.

- [ ] **Step 7: Commit** `feat(author): đếm chỗ người đọc bỏ dở`

---

### Task 3: Hai trang thống kê

**Files:**
- Create: `src/components/stats/DailyTable.tsx`, `src/app/(site)/tac-gia/thong-ke/page.tsx`, `src/app/(site)/tac-gia/truyen/[id]/thong-ke/page.tsx`
- Modify: `src/app/(site)/quan-tri/thong-ke/page.tsx`, `src/components/author/AuthorDashboard.tsx`, `src/app/(site)/tac-gia/truyen/[id]/page.tsx`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (6.12, 7.H)
- Test: `tests/e2e/author-stats.spec.ts`

**Interfaces:**
- Consumes: `getAuthorStats`, `getStoryStats`, `STOPPED_AFTER_DAYS` (Task 1, 2); `STATS_DAYS`.
- Produces: `DailyTable<K extends string>({ days, columns }: { days: ({ day: string } & Record<K, number>)[]; columns: readonly (readonly [K, string])[] })`

- [ ] **Step 1: Viết e2e thất bại** `tests/e2e/author-stats.spec.ts`, vai trò bằng `asRole`

Các spec khác tạo truyện và đọc truyện dưới cùng tài khoản, nên không kiểm con số hay số dòng của bảng truyện.

```ts
test('tác giả mở thống kê, rồi thống kê của một truyện', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'author')
  await page.goto('/tac-gia')
  await page.getByRole('link', { name: 'Thống kê' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/thong-ke$/)
  await expect(page.getByRole('heading', { name: 'Thống kê', level: 1 })).toBeVisible()
  await expect(page.getByTestId('stats-row')).toHaveCount(30)
  await expect(page.getByRole('columnheader', { name: 'Theo dõi mới' })).toBeVisible()
  await page.getByRole('link', { name: 'Kiếm Tâm Vấn Đạo' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id\/thong-ke$/)
  await expect(page.getByTestId('stats-row')).toHaveCount(30)
  await expect(page.getByRole('heading', { name: 'Dừng đọc giữa chừng' })).toBeVisible()
  await expect(page.getByText(/người đã đọc/)).toBeVisible()
})
test('từ trang quản lý truyện mở được thống kê', ...)     // /tac-gia/truyen/kiem-tam-id, link 'Thống kê'
test('người đọc không vào được', ...)                      // asRole reader: hai trang đều rời khỏi URL thống kê
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm e2e author-stats`
Expected: FAIL, không có link "Thống kê".

- [ ] **Step 3: Tách `DailyTable`** từ bảng trong `quan-tri/thong-ke/page.tsx`, giữ nguyên giao diện, `data-testid="stats-row"` và thanh ngang `aria-hidden`. Trang quản trị dùng lại nó.

Một điểm đổi có chủ ý: số hiện đủ bằng `toLocaleString('vi-VN')` thay cho `formatCount`. `formatCount` hiện cả 1.040 và 1.490 thành "1k", nên không thấy ngày nào hơn ngày nào. Trang quản trị cũng đổi theo.

Run: `pnpm e2e admin-stats`. Expected: PASS, không sửa test.

- [ ] **Step 4: Trang `/tac-gia/thong-ke`**

`requireViewer('/tac-gia/thong-ke', 'author')`, `Crumbs` (Khu tác giả / Thống kê), metadata `Thống kê · Khu tác giả · Truyện Ơi` với `robots` như các trang tác giả khác. Thứ tự cột: Lượt đọc, Theo dõi mới, Chương đăng, Bình luận, Đánh giá, để điện thoại thấy lượt đọc mà không phải cuộn ngang.

Chữ chính xác:
- Dưới tiêu đề: `30 ngày gần nhất theo giờ Việt Nam, mới nhất ở trên.`
- Dưới bảng ngày: `Mỗi lần mở một chương tính một lượt đọc, kể cả mở lại và chương sau được tải sẵn. Theo dõi mới không gồm người đã bỏ theo dõi.`
- Bảng truyện, tiêu đề `Từng truyện`, cột: `Truyện`, `7 ngày`, `30 ngày`, `Tổng lượt đọc`, `Theo dõi`, `Đánh giá` (`★ 4.3` hoặc `Chưa có`). Chưa có truyện: `Bạn chưa có truyện nào.`

- [ ] **Step 5: Trang `/tac-gia/truyen/[id]/thong-ke`**

`Crumbs`: Khu tác giả / tên truyện (link về trang quản lý) / Thống kê. Bảng ngày và hai câu chú thích như trên. Truyện của người khác xử lý như trang quản lý truyện hiện có.

Khung `Dừng đọc giữa chừng`:
- `readers = 0`: `Chưa có ai đọc truyện này.`
- Còn lại: `{readers} người đã đọc, {caughtUp} người đang ở chương mới nhất.`
- `stopped = 0`: `Không có ai bỏ dở quá 14 ngày.`
- `stopped > 0`: `{stopped} người không đọc tiếp trong 14 ngày qua dù đã có chương sau. Họ dừng nhiều nhất ở:` rồi `<ol>`, mỗi dòng `Chương {n}` và `{readers} người`.

- [ ] **Step 6: Link vào**

`AuthorDashboard`: nút outline `Thống kê` (icon `ChartBar`) đứng trước "Tạo truyện mới"; nút "Tạo truyện mới" vẫn sát mép phải trên web (`layout.spec.ts` kiểm). Điện thoại: hai nút chung một hàng. Trang quản lý truyện: nút outline `Thống kê` sau "Sửa thông tin".

- [ ] **Step 7: Chạy, phải xanh**

Run: `pnpm --filter @truyenoi/web test`, rồi `pnpm e2e author-stats admin-stats layout app-fit author`
Expected: PASS. Mở hai trang ở bề ngang 390px và 1280px, sáng và tối: trang không cuộn ngang, chỉ bảng cuộn trong khung của nó.

- [ ] **Step 8: Cập nhật spec nền tảng:** 6.12 thêm hai trang và hai nút; 7.H ghi phần lượt xem đã làm 2026-12-29, doanh thu chờ ví xu.

- [ ] **Step 9: Commit** `feat(author): trang thống kê cho tác giả`

---

### Task 4: Nói rõ với người đọc

**Files:**
- Modify: `src/lib/info-pages.ts` (`bao-mat` mục 4, `huong-dan` mục "Trở thành tác giả"), `apps/mobile/store/quyen-rieng-tu.md` (bảng "Từng loại dữ liệu")
- Test: `tests/unit/info-pages.test.ts`

- [ ] **Step 1: Viết test thất bại:** `textOf('bao-mat')` chứa câu ở Step 2.
- [ ] **Step 2: Thêm vào chính sách bảo mật, mục 4:** `Tác giả xem được số lượt đọc, số người theo dõi và số người đọc tới từng chương của truyện họ đăng. Đó chỉ là số đếm: tác giả không thấy ai đọc tới đâu.`
- [ ] **Step 3: Thêm vào hướng dẫn:** `Trang Thống kê trong Khu tác giả cho biết lượt đọc 30 ngày gần nhất và những chương người đọc hay dừng lại.`
- [ ] **Step 4: Sửa `quyen-rieng-tu.md`:** dòng App interactions thêm vào cột cuối "Tác giả xem được số người đọc tới từng chương, không kèm tên"; dòng Other actions thêm mục đích Analytics, vì số người theo dõi mới và đánh giá theo ngày hiện cho tác giả.
- [ ] **Step 5: Chạy, phải xanh:** `pnpm --filter @truyenoi/web test info-pages`
- [ ] **Step 6: Commit** `docs(privacy): tác giả xem được số đếm về người đọc`

---

## Trước khi báo xong

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`
- [ ] `pnpm db:seed` trên cơ sở dữ liệu máy này, rồi `MOCK=0 pnpm e2e author-stats admin-stats`

## Triển khai

Không có migration và không có biến môi trường mới. Deploy web là xong. App không cần build lại.
