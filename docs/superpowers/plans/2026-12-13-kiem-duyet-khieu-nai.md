# Kiểm duyệt báo cáo và khiếu nại bản quyền: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin đọc và xử lý báo cáo bình luận/review (ẩn hẳn nội dung, kèm tùy chọn khóa bình luận người viết 7 ngày, hoặc bỏ qua); người dùng gửi khiếu nại bản quyền từ trang truyện, admin gỡ truyện hoặc bác bỏ.

**Architecture:** Báo cáo dùng lại `comment_reports` và `review_reports`; Repo gộp theo nội dung (`queryReports`). Ẩn = xóa thật trong một transaction dưới `lockStory` (khóa mà `mergeStory`, `saveReview`, `deleteReview` đang dùng): bình luận giảm `commentCount` đúng số dòng bị xóa (gốc kèm trả lời), review tính lại `rating`/`ratingCount` bằng `recount` sẵn có. Khóa bình luận là cột `user.muted_until`; `addComment` và `saveReview` đọc nó và trả 403. Khiếu nại là bảng `copyright_claims`; "Gỡ truyện" đặt `stories.moderation = 'rejected'` (truyện biến mất như truyện bị từ chối) và chèn thông báo `system` cùng transaction, như `decideStory`.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-kiem-duyet-khieu-nai-design.md`

## Global Constraints

- `/api/v1` chỉ thêm: endpoint mới, trường mới `AdminOverview.pending`. `POST /stories/{slug}/comments` và `PUT /me/reviews/{slug}` có thêm một trường hợp 403 (người bị khóa), cùng mã lỗi `FORBIDDEN` app cũ đã xử lý.
- Mọi tầng đi qua `Repo`; mock và Postgres cho cùng kết quả (`tests/db/parity.test.ts`; service test chạy cả hai qua `pnpm test:db`). Hai admin cùng bấm: test trong `tests/db/committed/`.
- Màu chỉ từ token theme, icon chỉ Phosphor, vùng chạm ≥ 44px trên màn cảm ứng, không bỏ focus-visible, nút icon có `aria-label`. Dùng `Button`, `Dialog`, `Input`, `Textarea`, `Label` (và `Checkbox` thêm bằng shadcn CLI) trong `src/components/ui/`.
- File `.ts`/`.tsx` dưới khoảng 500 dòng: `src/server/mock/repo.ts` đã 529 dòng nên tách trước (Task 1).
- Comment code tiếng Anh, chỉ giải thích lý do. TDD: test đỏ trước. Test e2e là hợp đồng.
- Mỗi task một commit Conventional Commits tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm; không `--no-verify`. Chỉ stage file mình sửa.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder (spec để ngỏ hoặc cần chốt thêm)

- **Dòng báo cáo** (`AdminReport`): `kind`, `id`, `body` (cắt 200 ký tự ở service, thêm `…`), `stars` (review; bình luận là `null`, để admin thấy review chỉ chấm sao), `user` (người viết), `story` (`slug`, `title`), `reportCount`, `lastReportedAt`, `reasons` (tối đa 3 lý do mới nhất: admin cần biết vì sao bị báo cáo, spec chỉ liệt kê cột). Thứ tự: `reportCount` giảm, `lastReportedAt` mới trước, rồi `kind`, `id` để hai repo hòa nhau giống nhau. Bình luận trả lời có dòng riêng.
- **Ẩn bình luận gốc** xóa cả trả lời (cascade sẵn có, Postgres xóa tường minh `id = X or parent_id = X` để đếm đúng số dòng); ẩn một trả lời chỉ xóa trả lời đó. `commentCount` trừ đúng số dòng bị xóa, không đếm lại: số seed là số mẫu, không bằng số dòng thật. Thông báo "đã trả lời bình luận" cũ vẫn giữ (chỉ trỏ tới trang bình luận).
- **Ẩn/Bỏ qua chỉ áp cho nội dung đang có báo cáo:** nội dung không tồn tại → 404; còn tồn tại nhưng không còn báo cáo → 409 `CONFLICT` `Báo cáo này đã được xử lý`. Hai admin cùng ẩn: một 204, một 404 hoặc 409 tùy lúc; Repo bảo đảm chỉ một lần xóa và một lần trừ số.
- **Khóa bình luận:** `muted_until = lúc ẩn + 7 ngày`, không bao giờ rút ngắn một khóa dài hơn đang có (`greatest`). Chặn gửi bình luận và lưu review (403 `Bạn tạm thời không bình luận được tới {HH:mm dd/MM/yyyy giờ Việt Nam}`); vẫn được thích, báo cáo, xóa review của mình. Không gửi thông báo khi ẩn (spec không yêu cầu; lời 403 đã nói tới khi nào). Không có API gỡ khóa (spec không có).
- **Lời 403 tới người đọc:** khung bình luận hiện đúng lời của server khi 403 (hiện đang thay mọi lỗi bằng "Không gửi được bình luận"); form review vốn đã hiện lời server.
- **Body của hide:** `{ mute?: boolean }` là JSON bắt buộc (gửi `{}` khi không khóa), như mọi POST có body trong repo (`readBody`).
- **`kind` sai** (`/admin/reports/abc/...`) → 404 như id không tồn tại.
- **Ô "Chờ xử lý"** = `AdminOverview.pending` (đơn tác giả chờ + truyện chờ + số nội dung đang bị báo cáo + khiếu nại mở), tính ở `adminCounts` của Repo. Ô đặt đầu hàng số liệu; lưới 2 cột (app) / 5 cột (web).
- **Khiếu nại:** họ tên 2–100, email dạng `a@b.c` tối đa 200, mô tả 10–2000, link bằng chứng không bắt buộc (rỗng = không có; `http`/`https`, tối đa 500), `confirm` phải `true`, mọi độ dài tính sau trim. Kiểm ở `src/lib/copyright-claim.ts`, dùng chung cho form và service để cùng lời. Truyện phải mở được với người gửi (`findStoryRow`), không thì 404. Giới hạn 5 lần/phút như bình luận. `POST` trả `CopyrightClaim { id, status, createdAt }` 201. Không chặn khiếu nại trùng (giới hạn tốc độ đủ cho P1).
- **Gỡ truyện:** đặt `moderation = 'rejected'`, `moderationNote = 'Gỡ do khiếu nại bản quyền'` bất kể trạng thái trước; mọi khiếu nại đang mở của truyện đó cùng thành `removed` (tránh để admin thấy đơn thừa cho truyện đã gỡ). Thông báo chủ truyện: `Truyện {tên} đã bị gỡ do khiếu nại bản quyền.` → `/tac-gia`; truyện không có chủ thì không gửi. Khu tác giả hiện sẵn `Bị từ chối: Gỡ do khiếu nại bản quyền`.
- **Chủ truyện sửa truyện đã gỡ** thì truyện về `pending` theo luật sẵn có của truyện bị từ chối, và quay lại bảng "Truyện chờ duyệt". Cố ý không chặn ở P1 (admin vẫn phải duyệt lại); ghi vào thân commit.
- **Quyết định khiếu nại** chỉ khi đơn `open`; gọi lại hoặc hai admin cùng bấm → 409. Danh sách admin mặc định `status=open`, cũ trước, kèm `story { id, slug, title }`.
- **Index:** `copyright_claims` chỉ có khóa chính và FK; không index `status` hay `story_id` (bảng nhỏ, như quyết định không index `stories.moderation`).
- **Bố cục `/quan-tri`:** hai bảng mới ngay sau "Đơn đăng ký tác giả", trước bảng Người dùng: `Báo cáo` (Loại, Nội dung, Người viết, Truyện, Lượt báo cáo, Báo cáo gần nhất; nút `Ẩn`, `Bỏ qua`) và `Khiếu nại bản quyền` (Truyện, Người gửi = tên trên email, Nội dung kèm link bằng chứng, Ngày gửi; nút `Gỡ truyện`, `Bác bỏ`). Một component mới `ActionQueue` cho cả hai (ModerationQueue giữ nguyên: hành động khác hẳn). Hiện 50 mục đầu, không phân trang, như hai bảng duyệt.
- **Hộp xác nhận:** `Ẩn` và `Gỡ truyện` mở `Dialog` (không hoàn tác được); hộp Ẩn có ô `Khóa bình luận của người viết 7 ngày` (mặc định không chọn). `Bỏ qua` và `Bác bỏ` chạy ngay: không mất dữ liệu.
- **Form khiếu nại:** `Dialog` mở từ nút dạng link nhỏ `Báo vi phạm bản quyền` cuối tab Thông tin (người dùng ở lại trang truyện). Gửi xong thay form bằng `Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.`
- **Seed:** bình luận của Hoàng Long trên Kiếm Tâm bị 2 người báo cáo, một review của Đức Huy bị 1 người báo cáo, một khiếu nại mở cho Mùa Hạ Năm Ấy (gửi bởi Đức Huy). Không đụng tài khoản e2e (Minh An, Kiếm Khách, Thu Hà); e2e không đụng các dòng này.
- **e2e:** `tests/e2e/reports.spec.ts` chạy trong `app-duyet`/`web-duyet` (gỡ truyện gửi thông báo cho tài khoản dùng chung). Mỗi test tự tạo bình luận/truyện riêng (tên kèm project và giờ) và tự dọn. Khóa bình luận không chạy e2e: mock mọi vai trò là `u1`, backend dùng chung một độc giả, và không có API gỡ khóa; nó được kiểm ở service test trên cả hai repo và unit test của hộp Ẩn.

## Test hiện có bị đổi

- `tests/unit/admin-page.test.tsx`: thêm mock cho service và component mới mà trang import (không đổi kỳ vọng).
- `tests/unit/services/admin.test.ts` 'tổng quan': không đổi (dùng `toMatchObject`).
- Không test e2e nào đổi. Đã rà: `admin.spec` chỉ tìm heading `Người dùng` và bảng có cột Email; `moderation.spec` lọc theo `moderation-row` (bảng mới dùng test id khác).

## Review Focus

- `commentCount`, `rating`, `ratingCount` đúng sau khi ẩn, ở cả hai repo, kể cả hai admin cùng ẩn (Task 2).
- Người bị khóa: 403 ở bình luận và review, khóa không bị rút ngắn (Task 2).
- Gỡ truyện: truyện 404 với người lạ, khiếu nại mở khác của truyện đóng theo, đúng một thông báo khi hai admin cùng bấm (Task 4).

---

### Task 1: Tách trạng thái mock khỏi `mock/repo.ts`

**Files:**
- Create: `src/server/mock/state.ts` (`State`, `initState`, `st`, `resetMockState`, `cp`, `pageOf`, `must`, `storyRow`, `pushNotice`, `reviewsOf`, `recount`, `dayKey`)
- Modify: `src/server/mock/repo.ts` (import từ `state.ts`, re-export `resetMockState`)

- [ ] **Step 1:** Chuyển nguyên văn, không đổi hành vi.
- [ ] **Step 2: Xanh** — `pnpm vitest run tests/unit`, `pnpm typecheck`.
- [ ] **Step 3: Commit** — `refactor(mock): tách trạng thái mock ra state.ts`

---

### Task 2: Repo và service xử lý báo cáo, khóa bình luận

**Files:**
- Modify: `src/server/db/schema.ts` (`user.mutedUntil`); Create: `drizzle/0009_user_muted_until.sql` + `drizzle/meta/*`
- Modify: `src/lib/api/types.ts` (`ReportKind`, `AdminReport`)
- Modify: `src/server/repo.ts` (`ReportedRow`, `queryReports`, `hideReported`, `dismissReports`, `findMutedUntil`)
- Create: `src/server/db/repo/reports.ts`; Modify: `src/server/db/repo/index.ts`
- Create: `src/server/mock/moderation.ts`; Modify: `src/server/mock/state.ts`, `src/server/mock/repo.ts`, `src/server/mock/data.ts` (báo cáo seed), `scripts/seed.ts`
- Create: `src/server/services/reports.ts` (`listReports`, `hideReported`, `dismissReports`, `MUTE_DAYS`)
- Modify: `src/server/services/shared.ts` (`requireNotMuted`), `src/server/services/comments.ts`, `src/server/services/reviews.ts`
- Test: Create `tests/unit/services/reports.test.ts`, `tests/db/committed/reports.test.ts`; Modify `tests/db/parity.test.ts`

**Interfaces:**
- `export type ReportKind = 'comment' | 'review'`
- `export interface AdminReport { kind: ReportKind; id: string; body: string; stars: number | null; user: { id: string; name: string }; story: { slug: string; title: string }; reportCount: number; lastReportedAt: string; reasons: string[] }`
- Repo:
  - `queryReports(p: PageArgs): Promise<Rows<ReportedRow>>` — `ReportedRow` = `AdminReport` với `body` đầy đủ
  - `hideReported(kind, id, muteUntil: string | null): Promise<boolean>` — false khi nội dung không còn báo cáo nào
  - `dismissReports(kind, id): Promise<boolean>` — false khi không có báo cáo nào để xóa
  - `findMutedUntil(userId): Promise<string | null>`

- [ ] **Step 1: Test đỏ** — service: danh sách seed có bình luận Hoàng Long (2 lượt) trước review Đức Huy (1 lượt), có lý do; nội dung dài bị cắt 200; ẩn bình luận gốc có trả lời → mất khỏi `listComments`, `commentCount` giảm 2, báo cáo biến mất; ẩn review → `rating`/`ratingCount` tính lại; ẩn kèm khóa → người viết gửi bình luận/review nhận 403 có giờ, khóa sau ngắn hơn không rút ngắn; bỏ qua → nội dung còn, báo cáo hết, bỏ qua lại → 409; không phải admin → 403; id không có → 404. Parity: `queryReports` giống nhau (cả trang 2), `findMutedUntil` sau khi ẩn kèm khóa. Committed: hai `hideReported` song song trên bình luận có trả lời → đúng một `true`, `commentCount` chỉ giảm một lần.
- [ ] **Step 2: Đỏ** — `pnpm vitest run tests/unit/services/reports.test.ts`.
- [ ] **Step 3: Cài đặt**, `pnpm db:generate --name user_muted_until`, `pnpm db:migrate`.
- [ ] **Step 4: Xanh** — `pnpm vitest run tests/unit`, `pnpm test:db`.
- [ ] **Step 5: Commit** — `feat(reports): ẩn nội dung bị báo cáo và khóa bình luận 7 ngày`

---

### Task 3: API xử lý báo cáo

**Files:**
- Create: `src/app/api/v1/admin/reports/route.ts`, `src/app/api/v1/admin/reports/[kind]/[id]/hide/route.ts`, `src/app/api/v1/admin/reports/[kind]/[id]/dismiss/route.ts`
- Modify: `src/lib/api/schemas.ts` (`reportKindSchema`), `src/components/comments/CommentList.tsx` (hiện lời 403), `docs/superpowers/specs/2026-12-10-truyen-api-design.md`
- Test: `tests/unit/api/role-routes.test.ts`, `tests/unit/components/comment-list.test.tsx`

**Interfaces:** `GET /admin/reports?page=&pageSize=` → `Paginated<AdminReport>`; `POST /admin/reports/{kind}/{id}/hide` body `{ mute?: boolean }` → 204; `POST /admin/reports/{kind}/{id}/dismiss` → 204.

- [ ] **Step 1: Test đỏ** — route: độc giả gọi → 403; `kind` lạ → 404; admin ẩn kèm `mute: true` → 204 và người viết bị khóa. Component: gửi bình luận nhận 403 thì hiện đúng lời server.
- [ ] **Step 2: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit/api tests/unit/components/comment-list.test.tsx`.
- [ ] **Step 3: Commit** — `feat(api): admin xử lý báo cáo bình luận và review`

---

### Task 4: Khiếu nại bản quyền (dữ liệu, service, API)

**Files:**
- Modify: `src/server/db/schema.ts` (`copyrightClaims`); Create: `drizzle/0010_copyright_claims.sql` + `drizzle/meta/*`
- Create: `src/lib/copyright-claim.ts` (`claimErrors`, `normalizeClaim`); Modify: `src/lib/author-application.ts` (export `isWebUrl`)
- Modify: `src/lib/api/types.ts` (`ClaimStatus`, `CopyrightClaimInput`, `CopyrightClaim`, `AdminCopyrightClaim`), `src/lib/api/schemas.ts`
- Modify: `src/server/repo.ts` (`ClaimRow`, `insertClaim`, `findClaim`, `queryClaims`, `decideClaim`)
- Create: `src/server/db/repo/claims.ts`; Modify: `src/server/db/repo/index.ts`, `src/server/mock/moderation.ts`, `src/server/mock/state.ts`, `src/server/mock/repo.ts` (`deleteStory` bỏ khiếu nại), `src/server/mock/data.ts`, `scripts/seed.ts`
- Create: `src/server/services/claims.ts`
- Create: `src/app/api/v1/stories/[slug]/copyright-claims/route.ts`, `src/app/api/v1/admin/copyright-claims/route.ts`, `.../[id]/remove/route.ts`, `.../[id]/dismiss/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md`
- Test: Create `tests/unit/copyright-claim.test.ts`, `tests/unit/services/claims.test.ts`, `tests/db/committed/claims.test.ts`; Modify `tests/unit/api/role-routes.test.ts`, `tests/db/parity.test.ts`

**Interfaces:**
- `export type ClaimStatus = 'open' | 'removed' | 'dismissed'`
- `export interface CopyrightClaimInput { name: string; email: string; description: string; evidenceUrl?: string | null; confirm: boolean }`
- `export interface CopyrightClaim { id: string; status: ClaimStatus; createdAt: string }`
- `export interface AdminCopyrightClaim extends CopyrightClaim { story: { id: string; slug: string; title: string }; userId: string | null; name: string; email: string; description: string; evidenceUrl: string | null; decidedAt: string | null }`
- Repo: `insertClaim(c)`, `findClaim(id)`, `queryClaims({ status } & PageArgs)` (cũ trước, kèm truyện), `decideClaim(id, { status: 'removed' | 'dismissed'; by; now; notice: NewNotice | null }): Promise<boolean>`

- [ ] **Step 1: Test đỏ** — validate (biên độ dài, email sai, `javascript:` bị từ chối, `confirm: false`); gửi → `open`; truyện không có → 404; admin thấy khiếu nại seed trước khiếu nại mới; gỡ → truyện 404 với khách, khiếu nại mở khác của truyện thành `removed`, chủ có thông báo `system` → `/tac-gia`, khu tác giả có lý do; bác bỏ → truyện còn; quyết định lại → 409; không phải admin → 403. Route: độc giả gọi API admin → 403. Parity: `queryClaims` giống nhau. Committed: hai `decideClaim` song song → đúng một `true`, một thông báo.
- [ ] **Step 2: Đỏ → cài đặt** (`pnpm db:generate --name copyright_claims`, `pnpm db:migrate`) **→ xanh** — `pnpm vitest run tests/unit`, `pnpm test:db`.
- [ ] **Step 3: Commit** — `feat(api): khiếu nại bản quyền và gỡ truyện`

---

### Task 5: Bảng báo cáo, khiếu nại và ô "Chờ xử lý" ở trang Quản trị

**Files:**
- Run: `pnpm dlx shadcn@latest add checkbox` → `src/components/ui/checkbox.tsx`
- Create: `src/components/admin/ActionQueue.tsx`
- Modify: `src/lib/api/types.ts` (`AdminOverview.pending`), `src/server/repo.ts` (`adminCounts`), `src/server/db/repo/usage.ts` hoặc nơi `adminCounts` đang ở, `src/server/mock/repo.ts`
- Modify: `src/app/(site)/quan-tri/page.tsx`, `playwright.config.ts` (thêm `reports.spec.ts` vào nhóm chạy sau)
- Test: Create `tests/unit/components/action-queue.test.tsx`, `tests/e2e/reports.spec.ts` (phần báo cáo); Modify `tests/unit/admin-page.test.tsx`, `tests/unit/services/admin.test.ts`, `tests/db/parity.test.ts`

- [ ] **Step 1: Test đỏ (unit)** — bảng rỗng hiện lời rỗng; `Bỏ qua` gọi `POST {base}/{path}/dismiss` ngay; `Ẩn` mở hộp, xác nhận gửi `{ mute: false }`, chọn ô khóa thì `{ mute: true }`; lỗi server hiện trong hộp. `pending` của tổng quan = 4 với seed (1 đơn + 2 nội dung + 1 khiếu nại).
- [ ] **Step 2: Test đỏ (e2e)** — độc giả đăng bình luận qua API, báo cáo nó; admin thấy dòng ở `Báo cáo` với lý do, `Ẩn` → hộp → xác nhận → dòng biến mất, bình luận không còn trong API. Bình luận thứ hai: `Bỏ qua` → dòng biến mất, bình luận còn; dọn bằng báo cáo lại rồi ẩn qua API.
- [ ] **Step 3: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit`, `pnpm test:db`, `pnpm exec playwright test tests/e2e/reports.spec.ts`.
- [ ] **Step 4: Commit** — `feat(admin): bảng báo cáo, khiếu nại bản quyền và ô chờ xử lý`

---

### Task 6: Form báo vi phạm bản quyền ở trang truyện

**Files:**
- Create: `src/components/story-page/CopyrightClaimDialog.tsx`
- Modify: `src/components/story-page/InfoTab.tsx`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (nhắc form ở trang truyện và hai bảng ở 6.13)
- Test: Create `tests/unit/components/copyright-claim.test.tsx`; `tests/e2e/reports.spec.ts` (phần khiếu nại)

- [ ] **Step 1: Test đỏ (unit)** — lỗi theo trường như `claimErrors` (không gọi API); chưa tích xác nhận → lời ở ô xác nhận; gửi được → lời cảm ơn.
- [ ] **Step 2: Test đỏ (e2e)** — tác giả tạo truyện, admin duyệt qua API; độc giả mở trang truyện → `Báo vi phạm bản quyền` → điền → `Gửi khiếu nại` → lời cảm ơn; admin thấy dòng ở `Khiếu nại bản quyền` → `Gỡ truyện` → hộp → xác nhận → dòng biến mất → khách 404 → tác giả có thông báo `đã bị gỡ do khiếu nại bản quyền`. Test thứ hai: khiếu nại qua API, `Bác bỏ` → khách vẫn 200. Dọn: xóa truyện.
- [ ] **Step 3: Đỏ → cài đặt → xanh**.
- [ ] **Step 4: Kiểm tra đầy đủ** — lệnh ở Global Constraints.
- [ ] **Step 5: Commit** — `feat(story-page): form báo vi phạm bản quyền`
