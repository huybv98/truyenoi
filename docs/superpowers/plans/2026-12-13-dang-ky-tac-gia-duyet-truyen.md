# Đăng ký tác giả công khai và duyệt truyện: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người đọc gửi đơn xin làm tác giả ở màn Tôi; admin duyệt hoặc từ chối (kèm lý do). Truyện tác giả tạo mới phải được admin duyệt mới hiện công khai; tác giả và admin vẫn mở được truyện chưa duyệt. Kết quả mỗi quyết định gửi thông báo `system`.

**Architecture:** Cột `stories.moderation` (`pending|approved|rejected`, mặc định `approved`) và `stories.moderation_note`; bảng `author_applications` với unique index có điều kiện "một đơn `pending` mỗi người". Mọi danh sách công khai (`queryStories`, `relatedStories`, `searchAuthors`, `listRecentComments`) lọc `approved` trong cả hai `Repo`. Trang truyện, chương, bình luận, đánh giá, theo dõi, tiến độ đều tìm truyện qua `findStoryRow` (services/shared.ts), gọi `Repo.findStoryBySlug(slug, visibleTo)`: Repo chỉ trả truyện chưa duyệt khi `visibleTo` là chủ truyện hoặc admin. Quyết định của admin (`decideStory`, `decideApplication`) là một transaction: đổi trạng thái (chỉ khi đang `pending`), đổi role khi duyệt đơn, chèn thông báo.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-dang-ky-tac-gia-duyet-truyen-design.md`

## Global Constraints

- `/api/v1` chỉ thêm: endpoint mới; `AuthorDashboard.stories[]` thêm `moderation`, `moderationNote`. `GET /stories*` cũ giữ hành vi với truyện `approved`; truyện chưa duyệt là 404 với người không phải chủ hay admin, như truyện không tồn tại.
- Mọi tầng đi qua `Repo`; mock và Postgres cho cùng kết quả (`tests/db/parity.test.ts`; service test chạy trên cả hai qua `pnpm test:db`).
- Màu chỉ từ token theme, icon chỉ Phosphor, vùng chạm ≥ 44px trên màn cảm ứng, không bỏ focus-visible, nút icon có `aria-label`. Dùng `Button`, `Dialog`, `Input`, `Textarea`, `Label` trong `src/components/ui/`.
- Comment code tiếng Anh, chỉ giải thích lý do. TDD: test đỏ trước. Test e2e là hợp đồng.
- Mỗi task một commit Conventional Commits tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm; không `--no-verify`. Chỉ stage file mình sửa.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder (spec để ngỏ hoặc cần chốt thêm)

- **Thông báo `system` đã có:** enum, check constraint (`notifications_kind_check`) và icon riêng (`Info`) đã thêm từ cảnh báo dung lượng. Không cần migration hay icon mới cho phần này.
- **Sitemap:** dự án không có sitemap (`src/app/robots.ts`: mọi trang sau tường đăng nhập). Không có gì để lọc.
- **Truy cập một truyện:** `Repo.findStoryBySlug(slug, visibleTo?)`. Không truyền `visibleTo` (khu tác giả, tạo slug) thì không lọc; truyền `null` (khách) hoặc `{ id, role }` thì truyện chưa duyệt chỉ hiện khi `id` là chủ hoặc `role` là admin. `findStoryRow` gọi lần đầu không lọc, gặp truyện chưa duyệt mới đọc session (`getViewer`) và hỏi Repo lần hai với người xem đó; nhờ vậy truyện đã duyệt (gần như mọi lượt xem) không tốn thêm truy vấn session, còn quy tắc nằm ở Repo.
- **Danh sách công khai** = `queryStories` (trang chủ, Khám phá, tìm kiếm, `/stories`), `relatedStories`, `searchAuthors`, `listRecentComments` (bình luận gần đây ở trang chủ). Tủ truyện và "Đọc tiếp" của chính người dùng không lọc: chỉ chủ truyện (hoặc admin) theo dõi hay đọc được truyện chưa duyệt.
- **Truyện đã có:** migration thêm cột với mặc định `'approved'`, nên mọi dòng cũ là `approved`. Seed không có truyện chờ duyệt (giữ các con số 72 truyện mà test hiện có dựa vào).
- **Tạo truyện:** `moderation = 'approved'` khi role trong session là `admin`, ngược lại `pending`.
- **Sửa truyện bị từ chối:** `PATCH /author/stories/{id}` bởi người không phải admin đưa truyện `rejected` về `pending` và xóa `moderationNote`. Sửa chương không đổi trạng thái (spec chỉ nói "sửa truyện").
- **Quyết định chỉ áp cho truyện/đơn đang `pending`;** gọi lại hoặc hai admin cùng bấm → 409 `CONFLICT`. Không có "gỡ duyệt" truyện đã duyệt (không trong spec).
- **Lý do từ chối:** bắt buộc, 1–500 ký tự sau khi trim → 400 `fields.note`.
- **Approve/reject trả 204**, như `merge`.
- **Đơn đăng ký:** bút danh 2–50, giới thiệu 10–1000 ký tự (sau trim); link mẫu không bắt buộc, chuỗi rỗng = không có, phải là URL `http:`/`https:`, tối đa 500 ký tự. Kiểm ở `src/lib/author-application.ts`, dùng chung cho form và service để cùng thông báo lỗi. 409 khi role trong session là `author`/`admin` (mod cũng được xin: mod chưa có quyền đăng truyện), khi có đơn `pending`, khi đơn gần nhất bị từ chối chưa đủ 7 ngày (tính từ `decidedAt`). Giới hạn tốc độ 5 lần/phút như bình luận.
- **Duyệt đơn** đặt role `author` trực tiếp ở Repo (không qua `updateUser` của admin, vốn cấm đổi role của chính mình: ở mock mọi vai trò đều là `u1`). Tên hiển thị không đổi; bút danh chỉ để admin xem.
- **Nội dung thông báo:**
  - Đơn duyệt: `Đơn đăng ký tác giả của bạn đã được duyệt. Bạn có thể đăng truyện ngay.` → `/tac-gia`.
  - Đơn từ chối: `Đơn đăng ký tác giả của bạn bị từ chối: {lý do}` → `/toi/dang-ky-tac-gia`.
  - Truyện duyệt: `Truyện {tên} đã được duyệt và hiện công khai.` → `/truyen/{slug}`.
  - Truyện từ chối: `Truyện {tên} bị từ chối: {lý do}` → `/tac-gia`.
  Truyện không có chủ (`ownerId` null) thì không gửi.
- **Thông báo ở mock:** danh sách seed vẫn dùng chung; mock thêm thông báo riêng theo `userId` (chỉ từ các quyết định duyệt), gộp vào khi liệt kê.
- **Đăng chương của truyện chưa duyệt:** `notifyNewChapter` (Postgres) không chèn gì khi truyện không `approved`. Mock vốn không tạo thông báo chương mới.
- **Chỗ đặt form:** trang con `/toi/dang-ky-tac-gia`; màn Tôi có mục `Đăng ký làm tác giả` (icon `PenNib`) cho người không phải tác giả/admin. Trang con hiện trạng thái đơn gần nhất: `Đang chờ duyệt`; bị từ chối thì lý do và ngày được gửi lại (hoặc form nếu đã qua 7 ngày); đã là tác giả thì link tới Khu tác giả.
- **Bố cục `/quan-tri`:** hai bảng mới xếp ngay dưới khung dung lượng, trên bảng Người dùng (hàng đợi cần xử lý lên trước): `Truyện chờ duyệt` (Truyện có link xem, Tác giả, Thể loại, Số chương, Ngày tạo, Duyệt/Từ chối) và `Đơn đăng ký tác giả` (Người gửi = tên trên email, Bút danh, Giới thiệu, Link, Ngày gửi, Duyệt/Từ chối; tên và email chung một ô để chỉ bảng Người dùng có cột Email, như `app-fit.spec` tìm). Bảng cuộn ngang trong khung như bảng cũ. Hiện 50 mục đầu, cũ trước; không phân trang (shortcut, ghi trong code). Từ chối mở `Dialog` có ô `Lý do từ chối` bắt buộc.
- **Khu tác giả:** thẻ truyện có nhãn `Chờ duyệt` hoặc dòng `Bị từ chối: {lý do}`.
- **Index:** `author_applications` có unique index có điều kiện `(user_id) where status = 'pending'` và index `(user_id, created_at)`; không index `stories.moderation` (bảng nhỏ, lọc `approved` gần như không loại dòng nào).
- **Seed:** một đơn `pending` của `Bảo Ngọc` để bảng admin có dữ liệu và parity có dòng để so; e2e không đụng đơn này.
- **Thứ tự e2e:** `moderation.spec.ts` chạy ở hai project riêng (`app-duyet`, `web-duyet`) phụ thuộc `app` và `web`, tức sau mọi spec khác: duyệt/từ chối gửi thông báo cho tài khoản dùng chung (mock: mọi vai trò là `u1`; backend: tác giả và độc giả seed), sẽ làm lệch số chuông của `notifications.spec` nếu chạy song song.
- **e2e duyệt truyện:** gọi API admin trong test (`page.request`), không viết helper riêng: chỉ hai chỗ dùng. Truyện e2e tạo không có chương nên không vào danh sách nào kể cả khi duyệt, và bị xóa ở cuối test (giữ 72 truyện của `explore.spec`, danh sách trùng của `admin.spec`).

## Test e2e hiện có bị đổi hợp đồng

Không có. Đã rà `tests/e2e/*.spec.ts`: không test nào tạo truyện bằng tài khoản tác giả rồi xem công khai (`author.spec.ts` chỉ tạo chương trên truyện seed `kiem-tam-id`, vốn `approved`, và chủ ý không tạo truyện để giữ con số 72 của `explore.spec`). Luồng tạo → chờ duyệt → duyệt → hiện công khai được kiểm bằng test mới trong `tests/e2e/moderation.spec.ts`.

## Review Focus

- Truyện chưa duyệt không lọt qua bất kỳ danh sách công khai nào, ở cả hai repo (Task 1).
- Khách và người khác nhận 404 ở trang truyện, chương, audio, bình luận, đánh giá, theo dõi; chủ và admin mở được (Task 1).
- Hai admin cùng duyệt một đơn: một 204, một 409; role chỉ đổi một lần, một thông báo (Task 2, Task 3).
- Một đơn `pending` mỗi người kể cả khi hai request song song (unique index → 409, không 500) (Task 3).

---

### Task 1: Truyện mới chờ duyệt, ẩn khỏi trang công khai

**Files:**
- Modify: `src/server/db/schema.ts` (`stories.moderation`, `stories.moderationNote`); Create: `drizzle/0007_story_moderation.sql` + `drizzle/meta/*`
- Modify: `src/lib/api/types.ts` (`Moderation`, `AuthorStory`, `AuthorDashboard.stories`)
- Modify: `src/server/repo.ts` (`StoryRow`, `NewStory.moderation`, `StoryPatch`, `findStoryBySlug(slug, visibleTo?)`)
- Modify: `src/server/db/repo/map.ts`, `src/server/db/repo/stories.ts`, `src/server/db/repo/comments.ts`, `src/server/db/repo/notifications.ts`
- Modify: `src/server/mock/data.ts` (`MockStory.moderation`), `src/server/mock/repo.ts`
- Modify: `src/server/services/shared.ts` (`findStoryRow`), `src/server/services/author.ts`
- Test: `tests/unit/services/author.test.ts`, `tests/db/parity.test.ts`

**Interfaces:**
- `export type Moderation = 'pending' | 'approved' | 'rejected'`
- `export interface AuthorStory extends StorySummary { draftCount: number; moderation: Moderation; moderationNote: string | null }`
- Repo: `findStoryBySlug(slug: string, visibleTo?: { id: string; role: Role } | null)`

- [ ] **Step 1: Test đỏ**
  - `author.test.ts`: tác giả tạo truyện → `moderation: 'pending'` ở dashboard; admin tạo → `approved`. Truyện chờ duyệt có một chương đã đăng: không có trong `queryStories` (kể cả `q` theo tên), `getRelated` của truyện cùng tác giả, `searchAuthors`; `getStory`/`getChapter`/`listChapters` trả `null` với khách và tác giả khác, trả dữ liệu với chủ và admin (session giả qua `vi.mock('@/server/session')`). Từ chối rồi chủ sửa tên → `pending`, `moderationNote` null.
  - `parity.test.ts`: `findStoryBySlug` với `visibleTo` khách / chủ / admin cho cùng kết quả trên truyện chờ duyệt; danh sách công khai không có nó ở cả hai repo.
- [ ] **Step 2: Đỏ** — `pnpm vitest run tests/unit/services/author.test.ts`.
- [ ] **Step 3: Cài đặt**, `pnpm db:generate --name story_moderation`, `pnpm db:migrate`.
- [ ] **Step 4: Xanh** — `pnpm vitest run tests/unit` và `pnpm test:db`.
- [ ] **Step 5: Commit** — `feat(stories): truyện mới chờ duyệt, ẩn khỏi trang công khai`

---

### Task 2: API duyệt và từ chối truyện

**Files:**
- Modify: `src/server/repo.ts` (`NewNotice`, `queryModeration`, `decideStory`), `src/server/db/repo/stories.ts`, `src/server/db/repo/notifications.ts` (`insertNotice`), `src/server/mock/repo.ts` (thông báo riêng theo người)
- Modify: `src/lib/api/types.ts` (`AdminStory`), `src/lib/api/schemas.ts` (`adminStorySchema`)
- Modify: `src/server/services/admin.ts` (`listModerationStories`, `approveStory`, `rejectStory`)
- Create: `src/app/api/v1/admin/stories/route.ts`, `src/app/api/v1/admin/stories/[id]/approve/route.ts`, `src/app/api/v1/admin/stories/[id]/reject/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md`
- Test: `tests/unit/services/admin.test.ts`, `tests/unit/api/role-routes.test.ts`, `tests/db/parity.test.ts`

**Interfaces:**
- `export interface AdminStory extends StorySummary { moderation: Moderation; moderationNote: string | null }`
- Repo:
  - `queryModeration(o: { moderation: Moderation } & PageArgs): Promise<Rows<StoryRow>>` — cũ trước (`createdAt`, rồi thứ tự chèn)
  - `decideStory(id: string, d: { moderation: 'approved' | 'rejected'; note: string | null; notice: NewNotice | null }): Promise<boolean>` — chỉ khi đang `pending`; false khi không đổi
- `GET /admin/stories?moderation=pending|approved|rejected&page=` → `Paginated<AdminStory>`; `POST /admin/stories/{id}/approve` → 204; `POST /admin/stories/{id}/reject` body `{ note }` → 204

- [ ] **Step 1: Test đỏ** — service: liệt kê có truyện vừa tạo; duyệt → hiện ở `queryStories`, chủ có thông báo `system` link `/truyen/{slug}`; từ chối không lý do → 400 `fields.note`; duyệt lần hai → 409; truyện không có → 404; không phải admin → 403. Route: tác giả gọi → 403; `moderation=xyz` → 400. Parity: `queryModeration` giống nhau.
- [ ] **Step 2: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit`, `pnpm test:db`.
- [ ] **Step 3: Commit** — `feat(api): admin duyệt và từ chối truyện`

---

### Task 3: Đơn đăng ký tác giả (dữ liệu, service, API)

**Files:**
- Modify: `src/server/db/schema.ts` (`authorApplications`); Create: `drizzle/0008_author_applications.sql` + `drizzle/meta/*`
- Create: `src/lib/author-application.ts` (`validateApplication`, `REAPPLY_DAYS`), `src/server/db/repo/applications.ts`, `src/server/services/applications.ts`
- Modify: `src/server/repo.ts`, `src/server/db/repo/index.ts`, `src/server/mock/data.ts`, `src/server/mock/repo.ts`, `scripts/seed.ts`
- Modify: `src/lib/api/types.ts` (`AuthorApplication`, `AdminAuthorApplication`), `src/lib/api/schemas.ts`
- Create: `src/app/api/v1/me/author-application/route.ts`, `src/app/api/v1/admin/author-applications/route.ts`, `.../[id]/approve/route.ts`, `.../[id]/reject/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md`
- Test: Create `tests/unit/services/applications.test.ts`, `tests/unit/author-application.test.ts`; Modify `tests/unit/api/role-routes.test.ts`, `tests/db/parity.test.ts`, Create `tests/db/committed/applications.test.ts`

**Interfaces:**
- `AuthorApplication { id; penName; intro; sampleUrl: string | null; status: Moderation; note: string | null; createdAt; decidedAt: string | null }`
- `AdminAuthorApplication extends AuthorApplication { user: { id; name; email } }`
- Repo: `findLatestApplication(userId)`, `insertApplication(a)` (409 khi đã có đơn chờ), `queryApplications({ status?, page, pageSize })` (cũ trước, kèm tên và email), `decideApplication(id, { status, note, by, now, notice })` → `boolean`

- [ ] **Step 1: Test đỏ** — validate (biên 2/50, 10/1000, URL `ftp:` và `javascript:` bị từ chối, chuỗi rỗng = null); gửi đơn → `pending`; gửi lại → 409; tác giả gửi → 409; duyệt → role `author`, thông báo link `/tac-gia`; từ chối có lý do → thông báo có lý do; gửi lại trong 7 ngày → 409, sau 7 ngày được; quyết định đơn không chờ → 409; danh sách admin có đơn seed của Bảo Ngọc trước đơn mới. Committed (Postgres thật): hai `insertApplication` song song → một thành công, một 409; hai `decideApplication` song song → đúng một `true`, một thông báo.
- [ ] **Step 2: Đỏ → cài đặt** (`pnpm db:generate --name author_applications`, `pnpm db:migrate`) **→ xanh** — `pnpm vitest run tests/unit`, `pnpm test:db`.
- [ ] **Step 3: Commit** — `feat(api): đơn đăng ký tác giả`

---

### Task 4: Bảng duyệt ở trang Quản trị

**Files:**
- Create: `src/components/admin/ModerationQueue.tsx` (một bảng dùng cho cả hai hàng đợi: trang server dựng ô, bảng lo Duyệt/Từ chối qua `POST {base}/{id}/approve|reject`)
- Modify: `src/app/(site)/quan-tri/page.tsx`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (6.13)
- Test: `tests/unit/components/admin.test.tsx`, `tests/unit/admin-page.test.tsx` (mock hai service mới), Create `tests/e2e/moderation.spec.ts` (phần admin)

- [ ] **Step 1: Test đỏ (unit)** — bảng rỗng hiện `Không có truyện nào chờ duyệt.` / `Không có đơn nào chờ duyệt.`; bấm `Duyệt` gọi đúng endpoint; `Từ chối` mở dialog, lý do trống báo `Nhập lý do từ chối` và không gọi API, có lý do thì POST `{ note }`.
- [ ] **Step 2: Test đỏ (e2e)** — tác giả tạo truyện qua API → khách `GET /api/v1/stories/{slug}` 404 → admin thấy dòng ở `Truyện chờ duyệt`, bấm `Duyệt`, dòng biến mất → khách 200; dọn bằng `DELETE /api/v1/admin/stories/{id}`.
- [ ] **Step 3: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit/components tests/unit/admin-page.test.tsx`, `pnpm exec playwright test tests/e2e/moderation.spec.ts`.
- [ ] **Step 4: Commit** — `feat(admin): bảng truyện chờ duyệt và đơn đăng ký tác giả`

---

### Task 5: Đăng ký làm tác giả ở màn Tôi

**Files:**
- Create: `src/app/(site)/toi/dang-ky-tac-gia/page.tsx`, `src/components/me/AuthorApplicationForm.tsx`
- Modify: `src/app/(site)/toi/page.tsx`
- Test: Create `tests/unit/components/author-application.test.tsx`; `tests/e2e/moderation.spec.ts` (phần đăng ký)

- [ ] **Step 1: Test đỏ (unit)** — form báo lỗi theo trường như `validateApplication`; gửi thành công → `Đang chờ duyệt`; đơn bị từ chối trong 7 ngày → lý do và `Bạn có thể gửi lại từ {ngày}`, không có form.
- [ ] **Step 2: Test đỏ (e2e, chỉ project `web`: một người đọc dùng chung)** — người đọc mở `/toi` → `Đăng ký làm tác giả` → điền và `Gửi đơn` → `Đang chờ duyệt`; admin duyệt ở `/quan-tri`; người đọc thấy thông báo `Đơn đăng ký tác giả của bạn đã được duyệt`. Dọn: duyệt đơn E2E còn treo, backend trả role người đọc về `reader`.
- [ ] **Step 3: Đỏ → cài đặt → xanh**.
- [ ] **Step 4: Commit** — `feat(me): đăng ký làm tác giả ở màn Tôi`

---

### Task 6: Nhãn duyệt trong khu tác giả

**Files:**
- Modify: `src/components/author/AuthorDashboard.tsx`
- Test: `tests/unit/components/author.test.tsx`; `tests/e2e/moderation.spec.ts` (từ chối → nhãn lý do → sửa → `Chờ duyệt`)

- [ ] **Step 1: Test đỏ** — thẻ truyện `pending` có `Chờ duyệt`; `rejected` có `Bị từ chối: {lý do}`; `approved` không có nhãn. e2e: admin từ chối qua dialog với lý do → `/tac-gia` hiện `Bị từ chối: …`; tác giả sửa tên → `Chờ duyệt`.
- [ ] **Step 2: Đỏ → cài đặt → xanh**.
- [ ] **Step 3: Kiểm tra đầy đủ** — lệnh ở Global Constraints.
- [ ] **Step 4: Commit** — `feat(author): nhãn chờ duyệt và bị từ chối trong khu tác giả`
