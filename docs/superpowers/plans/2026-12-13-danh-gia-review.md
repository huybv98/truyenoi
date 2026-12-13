# Đánh giá sao và review truyện: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người đã đọc ít nhất 1 chương chấm 1–5 sao kèm nhận xét (một review mỗi người mỗi truyện); số sao của truyện là trung bình các review; khối "Đánh giá" trên tab Thông tin và trang `/truyen/[slug]/danh-gia`.

**Architecture:** Bảng `reviews`, `review_reports`, cột `stories.rating_count`; `rating` và `rating_count` tính lại bằng cách gộp từ `reviews` trong cùng transaction mỗi lần ghi (khóa dòng truyện bằng `lockStory` có sẵn). `Repo` thêm 6 hàm (mock + Postgres). Service mới `src/server/services/reviews.ts`. Ba route mới theo mẫu bình luận. `StorySummary.ratingCount`, `StoryDetail.viewer.review`, `viewer.canReview`. Giao diện: `src/components/reviews/`.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-danh-gia-review-design.md`

## Global Constraints

- `/api/v1` chỉ thêm. `StorySummary.rating` giữ kiểu `number`, nghĩa mới "trung bình review, 0 khi chưa có".
- Mọi tầng đi qua `Repo`; mock và Postgres cho cùng kết quả (`tests/db/parity.test.ts`, service test chạy trên cả hai qua `pnpm test:db`).
- Màu chỉ từ token theme, icon chỉ Phosphor, nút icon có `aria-label`, vùng chạm ≥ 44px trên màn cảm ứng, không bỏ focus-visible.
- Chữ giao diện chính xác: `Đánh giá`, `Chấm điểm của bạn`, `Đọc ít nhất 1 chương để chấm điểm.`, `Xem tất cả {N} đánh giá`, `Chưa có`, `{N} sao`, `Gửi đánh giá`, `Sửa`, `Xóa`, `Báo cáo`.
- Comment code tiếng Anh, chỉ giải thích lý do. TDD: test đỏ trước. Test e2e là hợp đồng.
- Mỗi task một commit Conventional Commits tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm; không `--no-verify`.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder (spec để ngỏ)

- **Ai là "tác giả của truyện":** người có `story.ownerId` là người đang đăng nhập. `story.author.id` trong dữ liệu là mã bút danh (`a-…`), không phải id người dùng, nên không so được.
- **Form chấm:** mở trong `Dialog` có sẵn (`src/components/ui/dialog.tsx`). 5 nút sao là `button` có `aria-label` "N sao", `aria-pressed` cho sao đang chọn, cỡ `size-11` (44px) ở mọi màn. Ô nhận xét dùng `Textarea` có sẵn. Xóa hỏi xác nhận bằng một `Dialog` thứ hai.
- **Icon sao:** `Star` của `@phosphor-icons/react/dist/ssr`, `weight="fill"` cho sao được chấm.
- **Ô thống kê "Đánh giá" tab Thông tin:** ô đã có icon sao, nên giá trị là `4.3` (không lặp ký tự ★); khi `ratingCount = 0` là `Chưa có`. `StoryListItem` (sắp xếp `rating`) và dòng truyện khu tác giả hiện `★ 4.3`, hoặc `Chưa có đánh giá` (chữ "Chưa có" đứng một mình giữa dòng meta sẽ không rõ là gì).
- **Gợi ý "Đọc ít nhất 1 chương…":** hiện khi `canReview = false`, chưa có review và `readChapter`, `listenChapter` đều null. `canReview = false` mà đã đọc thì chỉ có thể là tác giả: không hiện gì. Tác giả chưa đọc truyện mình sẽ thấy gợi ý này; chấp nhận, vì API không lộ `ownerId`.
- **Review của mình mà `canReview` thành false** (ví dụ được chuyển làm chủ truyện): vẫn hiện, chỉ có nút `Xóa`, không có `Sửa`.
- **Trang `/danh-gia`:** tải thêm bằng nút `Xem thêm đánh giá`, giống hệt danh sách bình luận hiện có (danh sách bình luận cũng dùng nút, không tự tải khi cuộn). Không sửa/xóa ở trang này; sửa/xóa ở tab Thông tin. `robots: noindex` như trang bình luận.
- **Thứ tự review:** `updated_at` giảm dần, hòa thì `id` tăng dần (Postgres) / thứ tự chèn (mock). Seed không có hai review cùng truyện cùng thời điểm, nên hai bên không lệch.
- **Trung bình:** `sum(stars)::float8 / count(*)` trong SQL (phép chia double, giống `sum / count` của JS, để parity không lệch ở chữ số cuối như khi dùng `avg()` numeric).
- **Giới hạn tốc độ:** `PUT /me/reviews/{slug}` 5 lần/60 giây, khóa `review:{userId}` (như `POST` bình luận). Báo cáo review dùng chung khóa `report:{userId}` với báo cáo bình luận (10 lần/giờ cho cả hai).
- **Người dùng bị xóa:** review bị xóa theo (cascade), số sao truyện **không** tính lại cho tới lần ghi review tiếp theo của truyện đó. Chấp nhận lệch: chưa có luồng xóa tài khoản trong app; thêm tính lại vào `cron/cleanup` khi có.
- **Gộp truyện (admin merge):** review của truyện bị gộp mất theo cascade, không chuyển sang truyện đích (chuyển sẽ đụng ràng buộc một review mỗi người). Truyện đích giữ số của mình.
- **Seed:** 8 người chấm (mọi người dùng mẫu trừ `u1` và `u-kiem-khach`, là người xem của e2e ở mock và backend, để họ không có sẵn review). Truyện thứ `i` có `(i*5+4) % 7` review (0–6), sao `5 - (i*3 + j*2) % 4` (2–5). `Kiếm Tâm Vấn Đạo` có 4 review (e2e kiểm link "Xem tất cả 4 đánh giá"); có truyện 0, 1, 2 và ≥ 3 lượt.
- **Migration:** sinh bằng `pnpm db:generate`, thêm tay `UPDATE "stories" SET "rating" = 0;` vào cuối file.

## Review Focus

- Hai người chấm cùng lúc một truyện: `rating_count` đúng bằng số dòng `reviews` (khóa dòng truyện trước khi ghi, gộp lại sau). (Task 1)
- Chấm lại là sửa, không thêm dòng; `ratingCount` không tăng. (Task 1)
- `stars` 0, 6, 4.5, `"5"`; `body` 2001 ký tự sau `trim` → 400. Tác giả → 403, chưa đọc → 403, hai thông báo khác nhau. (Task 1, Task 2)
- `DELETE` khi chưa có review → 204, không đổi số. (Task 2)
- Sắp xếp "Đánh giá cao": truyện ≥ 3 lượt luôn đứng trước, kể cả khi truyện 1 lượt 5 sao. (Task 1, Task 3)
- Khối đánh giá không lặp review của mình trong 3 review mới nhất. (Task 4)

---

### Task 1: Dữ liệu, Repo và service đánh giá

**Files:**
- Modify: `src/server/db/schema.ts` (thêm `reviews`, `reviewReports`, `stories.ratingCount`)
- Create: `drizzle/0005_reviews.sql` + `drizzle/meta/*` (`pnpm db:generate --name reviews`, thêm dòng `UPDATE`)
- Modify: `src/lib/api/types.ts` (`Review`, `StorySummary.ratingCount`, `viewer.review`, `viewer.canReview`), `src/lib/api/schemas.ts` (`reviewSchema`, `ratingCount`, `viewer`)
- Modify: `src/server/repo.ts`, Create: `src/server/db/repo/reviews.ts`, Modify: `src/server/db/repo/index.ts`, `src/server/db/repo/map.ts` (`ratingCount` trong `storyCols`), `src/server/db/repo/stories.ts` (sort `rating`)
- Modify: `src/server/mock/data.ts` (bỏ `r` giả, sinh review), `src/server/mock/repo.ts`, `scripts/seed.ts`
- Create: `src/server/services/reviews.ts`; Modify: `src/server/services/shared.ts` (`toSummary`), `src/server/services/stories.ts` (`getStory`)
- Test: Create `tests/unit/services/reviews.test.ts`; Modify `tests/unit/services/stories.test.ts`, `tests/db/parity.test.ts`; fixture `StorySummary` trong test component thêm `ratingCount`.

**Interfaces:**
- Types: `export interface Review { id: string; user: { id: string; name: string; avatarUrl: string | null }; stars: number; body: string; createdAt: string; updatedAt: string }`
- Repo (`src/server/repo.ts`):
  - `type ReviewRow = Review & { storyId: string }`, `interface ReviewReportRow { reviewId: string; userId: string; reason: string; createdAt: string }`
  - `listReviewPage(storyId: string, p: PageArgs): Promise<Rows<ReviewRow>>` — `updatedAt` mới trước
  - `findReview(storyId: string, userId: string): Promise<ReviewRow | null>`
  - `findReviewById(id: string): Promise<ReviewRow | null>`
  - `saveReview(r: { storyId: string; user: Review['user']; stars: number; body: string; now: string }): Promise<ReviewRow>` — tạo hoặc sửa; tính lại `rating`, `ratingCount` cùng transaction
  - `deleteReview(storyId: string, userId: string): Promise<void>` — tính lại như trên; không có dòng thì thôi
  - `insertReviewReport(r: ReviewReportRow): Promise<void>` — một lần mỗi người mỗi review
- Service (`src/server/services/reviews.ts`):
  - `listReviews(slug: string, opts?: { page?: number; pageSize?: number }): Promise<Paginated<Review> | null>` (mặc định 20, tối đa 50)
  - `saveReview(slug: string, viewerId: string | null, input: { stars: number; body?: string }): Promise<Review>` — 401, 404 `Không tìm thấy truyện`, 400 `{ stars: 'Chọn từ 1 đến 5 sao' }` / `{ body: 'Nhận xét tối đa 2000 ký tự' }`, 403 `Bạn không thể chấm truyện của chính mình`, 403 `Đọc ít nhất 1 chương để chấm điểm`
  - `deleteReview(slug: string, viewerId: string | null): Promise<void>`
  - `reportReview(id: string, viewerId: string | null, reason: string): Promise<void>` — 404 `Không tìm thấy đánh giá`, 400 lý do 1–500
  - `getStory` thêm `viewer.review`, `viewer.canReview`

- [ ] **Step 1: Test đỏ `tests/unit/services/reviews.test.ts`** (chạy cả mock lẫn Postgres)

```ts
it('truyện mẫu có review, số sao là trung bình', async () => {
  const s = (await getStory('kiem-tam-van-dao', null))!
  const all = (await listReviews('kiem-tam-van-dao'))!
  expect(s.ratingCount).toBe(4); expect(all.total).toBe(4)
  expect(s.rating).toBe(all.items.reduce((n, r) => n + r.stars, 0) / 4)
  const t = all.items.map((r) => r.updatedAt); expect(t).toEqual([...t].sort().reverse())
})
it('chấm, chấm lại là sửa, xóa: số sao và lượt tính lại', async () => { /* u1 đọc tho-san (tiến độ 20) */ })
it('khách 401, tác giả 403, chưa đọc 403, sao và nhận xét sai 400, truyện không có 404', async () => {})
it('viewer có review và canReview', async () => {})
it('báo cáo review: id lạ 404, lý do rỗng 400, báo cáo lại không lỗi', async () => {})
```
Sửa `stories.test.ts` "sắp xếp đánh giá cao…": nhóm `ratingCount >= 3` đứng trước, trong nhóm `rating` giảm dần; có cả hai nhóm.
Thêm vào `parity.test.ts`: `listReviewPage('kiem-tam-id', …)` và `findReview` giống nhau; sort `rating` đã nằm trong danh sách sort hiện có.

- [ ] **Step 2: Chạy, xác nhận đỏ** — `pnpm vitest run tests/unit/services` → FAIL (module `reviews` chưa có).
- [ ] **Step 3: Cài đặt** schema + migration, Repo mock/pg, data/seed, service. `pnpm db:migrate` trên DB dev.
- [ ] **Step 4: Xanh** — `pnpm vitest run tests/unit` và `pnpm test:db`.
- [ ] **Step 5: Commit** — `feat(reviews): bảng đánh giá, dữ liệu mẫu, Repo và service`

---

### Task 2: API đánh giá

**Files:**
- Create: `src/app/api/v1/stories/[slug]/reviews/route.ts` (`GET`), `src/app/api/v1/me/reviews/[slug]/route.ts` (`PUT`, `DELETE`), `src/app/api/v1/reviews/[id]/report/route.ts` (`POST`)
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (kiểu `Review`, `ratingCount`, `viewer.review`, `viewer.canReview`, bảng endpoint); `docs/superpowers/specs/2026-12-11-truyen-backend-design.md` (bảng dữ liệu, bỏ "Không có endpoint chấm điểm", ghi các quyết định ở mục 9)
- Test: `tests/unit/api/authed-routes.test.ts`, `tests/unit/api/read-routes.test.ts`

- [ ] **Step 1: Test đỏ** — `GET …/reviews` 200 `Paginated` (truyện lạ 404); `PUT` `{ stars: 4 }` → 200 `Review`; `PUT` `{ stars: 9 }` → 400 `fields.stars`; `PUT` truyện của mình → 403; `DELETE` → 204 hai lần; `POST /reviews/{id}/report` → 204, id lạ 404.
- [ ] **Step 2: Đỏ** — `pnpm vitest run tests/unit/api`.
- [ ] **Step 3: Route** theo mẫu `comments/route.ts`, `comments/[id]/report/route.ts`. Zod chỉ kiểm kiểu (`{ stars: z.number(), body: z.string().optional() }`); số nguyên 1–5 và độ dài sau `trim` do service kiểm, để thông báo lỗi trường giống nhau ở mọi đường vào.
- [ ] **Step 4: Xanh**, cập nhật hai spec.
- [ ] **Step 5: Commit** — `feat(api): endpoint đánh giá truyện`

---

### Task 3: Số sao từ review, "Chưa có" khi chưa ai chấm

**Files:**
- Modify: `src/components/story-page/InfoTab.tsx` (ô thống kê), `src/components/story/StoryListItem.tsx`, `src/components/author/AuthorDashboard.tsx`
- Test: `tests/unit/components/shell.test.tsx` (StoryListItem), `tests/unit/components/reviews.test.tsx` (InfoTab stat), Create `tests/e2e/reviews.spec.ts` (sắp xếp)

- [ ] **Step 1: Test đỏ (unit)** — `StoryListItem` `ratingCount: 0` → `Chưa có đánh giá`; `InfoTab` `ratingCount: 0` → ô Đánh giá `Chưa có`, `ratingCount: 2, rating: 4.25` → `4.3`.
- [ ] **Step 2: Test đỏ (e2e)** — `GET /api/v1/stories?sort=rating&pageSize=50`: mọi truyện ≥ 3 lượt đứng trước truyện < 3 lượt, trong mỗi nhóm `rating` không tăng, có cả hai nhóm. `/kham-pha?sort=rating`: dòng đầu có `★ d.d`.
- [ ] **Step 3: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit/components`, `pnpm exec playwright test tests/e2e/reviews.spec.ts`.
- [ ] **Step 4: Commit** — `feat(story): số sao lấy từ đánh giá, chưa ai chấm thì hiện "Chưa có"`

---

### Task 4: Khối "Đánh giá" và form chấm trên tab Thông tin

**Files:**
- Create: `src/components/reviews/ReviewItem.tsx` (một review + Báo cáo), `src/components/reviews/ReviewForm.tsx` (Dialog chọn sao + nhận xét), `src/components/reviews/ReviewSection.tsx`
- Modify: `src/components/story-page/InfoTab.tsx`, `src/components/story-page/StoryView.tsx` (prop `reviews: Review[]`), `src/app/(site)/truyen/[slug]/page.tsx` (`listReviews(slug, { pageSize: 4 })`)
- Test: `tests/unit/components/reviews.test.tsx`, `tests/e2e/reviews.spec.ts`

**Interfaces:**
- `ReviewSection({ story, reviews, now }: { story: StoryDetail; reviews: Review[]; now: string })` — `reviews` là trang đầu, component bỏ review của mình rồi lấy 3.
- `ReviewItem({ review, now, mine? }: …)` — `data-testid="review"`; `mine` thì không có nút Báo cáo.

- [ ] **Step 1: Test đỏ (unit)** —
  - `canReview`: bấm `Chấm điểm của bạn` → dialog; `Gửi đánh giá` khóa; bấm `4 sao` → mở khóa; gửi → `fetch('/api/v1/me/reviews/x', PUT, { stars: 4, body: '' })`; xong thì hiện review của mình với `Sửa`, `Xóa`.
  - `Xóa` → dialog xác nhận → `Xóa` → `DELETE`; nút `Chấm điểm của bạn` trở lại.
  - Khách (`viewer: null`) bấm → `router.push('/dang-nhap?next=…')`. Gửi bị 401 → cũng sang đăng nhập.
  - Chưa đọc → chữ gợi ý, không có nút; tác giả (đã đọc, `canReview: false`) → không nút, không gợi ý.
  - 3 review mới nhất không có review của mình; `ratingCount 5` → link `Xem tất cả 5 đánh giá`; `ratingCount 3` → không link.
- [ ] **Step 2: Test đỏ (e2e)** —
  - `Kiếm Tâm Vấn Đạo`: tiêu đề khối có `4 lượt`, 3 `review`, link `Xem tất cả 4 đánh giá`.
  - `Quán Trọ Cuối Đường` (người xem chưa đọc ở cả mock lẫn backend): có chữ gợi ý, không có nút.
  - Chỉ project `web` (cả hai project dùng chung kho mock): ghi tiến độ `tho-san-bong-dem` chương 1 qua API, mở trang, xóa review sót lại nếu có; chấm 5 sao kèm nhận xét riêng → review hiện, số lượt +1; sửa thành 3 sao → hiện `3 sao`; xóa → số lượt về như cũ.
- [ ] **Step 3: Đỏ → cài đặt → xanh.**
- [ ] **Step 4: Commit** — `feat(story-page): khối đánh giá và form chấm điểm`

---

### Task 5: Trang tất cả đánh giá

**Files:**
- Create: `src/app/(site)/truyen/[slug]/danh-gia/page.tsx`, `src/components/reviews/ReviewList.tsx`
- Test: `tests/unit/components/reviews.test.tsx`, `tests/e2e/reviews.spec.ts`

- [ ] **Step 1: Test đỏ** — unit: `ReviewList` có `hasMore` → bấm `Xem thêm đánh giá` → gọi `/api/v1/stories/x/reviews?page=2`, nối thêm không trùng. e2e: bấm link `Xem tất cả 4 đánh giá` ở `Kiếm Tâm Vấn Đạo` → URL `/truyen/kiem-tam-van-dao/danh-gia`, tiêu đề `Đánh giá (4)`, 4 `review`.
- [ ] **Step 2: Đỏ → cài đặt → xanh.**
- [ ] **Step 3: Kiểm tra đầy đủ** — lệnh ở Global Constraints.
- [ ] **Step 4: Commit** — `feat(reviews): trang tất cả đánh giá của truyện`
