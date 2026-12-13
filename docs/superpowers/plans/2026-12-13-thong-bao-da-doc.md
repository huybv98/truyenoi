# Thông báo đã đọc và số trên chuông: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thông báo có trạng thái đã đọc (bấm dòng, "đọc hết", đọc chương) và chuông header hiện số chưa đọc.

**Architecture:** `Repo` thêm 4 hàm (mock + Postgres). Service `notifications` thêm đếm, đánh dấu một, đánh dấu hết; `saveProgress` đánh dấu thông báo chương ≤ N. Hai route `PUT` mới. Layout `(site)` đếm số chưa đọc, `SiteChrome` đưa vào một context nhỏ để header vẽ số và màn Thông báo trừ số ngay khi bấm.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-thong-bao-da-doc-design.md`

## Global Constraints

- `/api/v1` chỉ thêm: trường mới, endpoint mới; không đổi hình dạng cái có sẵn.
- Không request định kỳ phía trình duyệt; số trên chuông chỉ lấy khi layout vẽ.
- Màu chỉ từ token theme (header đang dùng `bg-acb` + `text-white` cho nút đăng nhập: theo đúng cặp đó). Icon chỉ Phosphor. Vùng chạm nút chuông giữ ≥ 44px trên màn cảm ứng.
- Chữ giao diện chính xác: `Đánh dấu đã đọc hết`, nhãn chuông `Thông báo` hoặc `Thông báo, {N} chưa đọc`, số hiện `9+` khi N ≥ 10.
- Comment code tiếng Anh, chỉ giải thích lý do. TDD: test đỏ trước. Test e2e là hợp đồng.
- Mỗi task một commit Conventional Commits tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm; không `--no-verify`.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`, cộng `pnpm test:db` (cần Docker) và `MOCK=0 pnpm e2e` trên DB vừa `pnpm db:seed`.

## Review Focus

- Id thông báo của người khác hoặc không tồn tại: `PUT …/{id}/read` trả 404, không đổi dữ liệu của ai. (Task 1, Task 2)
- Đọc lại chương cũ khi tiến độ đã cao hơn: vẫn đánh dấu thông báo chương ≤ N, dù tiến độ không lùi. (Task 1)
- "Đọc hết" khi có hơn 50 thông báo (màn chỉ hiện 50): mọi thông báo chưa đọc đều thành đã đọc. (Task 1)
- Gọi `PUT` thất bại (mất mạng): bấm dòng vẫn mở link, không văng lỗi; "đọc hết" báo toast lỗi, danh sách giữ nguyên. (Task 4)
- Số 9 hiện `9`, 10 hiện `9+`, 0 không hiện gì và nhãn chuông chỉ là `Thông báo`. (Task 3)

---

### Task 1: Dữ liệu và service đánh dấu đã đọc

**Files:**
- Modify: `src/server/repo.ts` (khối notifications, quanh dòng 72)
- Modify: `src/server/db/repo/notifications.ts`
- Modify: `src/server/mock/repo.ts` (State, `initState`, khối notifications quanh dòng 325)
- Modify: `src/server/mock/notifications.ts`
- Modify: `src/server/services/notifications.ts`
- Modify: `src/server/services/library.ts` (`saveProgress`)
- Modify: `src/lib/api/types.ts`
- Test: `tests/unit/services/notifications.test.ts`, `tests/unit/services/library.test.ts`, `tests/db/activity.test.ts`

**Interfaces:**
- Produces (Repo, `src/server/repo.ts`):
  - `countUnreadNotifications(userId: string): Promise<number>`
  - `markNotificationRead(userId: string, id: string): Promise<boolean>` — `false` khi id không phải của `userId`; dòng đã đọc vẫn trả `true`.
  - `markAllNotificationsRead(userId: string): Promise<void>`
  - `markChapterNotificationsRead(userId: string, slug: string, upToN: number): Promise<void>` — chỉ dòng `new_chapter` có `href` dạng `/truyen/{slug}/chuong/{n}` với `n <= upToN`.
- Produces (types): `export interface NotificationPage extends Paginated<Notification> { unreadCount: number }`
- Produces (service `src/server/services/notifications.ts`):
  - `pageNotifications(viewerId: string | null, page?: number): Promise<NotificationPage>`
  - `unreadCount(viewerId: string): Promise<number>` — không gọi `requireUser` (layout đã có người dùng).
  - `markNotificationRead(viewerId: string | null, id: string): Promise<void>` — ném `notFound('Không tìm thấy thông báo')` khi repo trả `false`.
  - `markAllNotificationsRead(viewerId: string | null): Promise<void>`

- [ ] **Step 1: Đổi dữ liệu mẫu cho giống backend**

`src/server/mock/notifications.ts`: `n1` thành `{ text: 'Mùa Hạ Năm Ấy vừa có chương 120.', href: '/truyen/mua-ha-nam-ay/chuong/120' }` (không e2e nào đọc truyện này, nên tiến độ của các test khác không đánh dấu nó); `n3` thành `{ text: 'Thành Phố Không Ngủ vừa có chương 230.', href: '/truyen/thanh-pho-khong-ngu/chuong/230' }`. Giữ id, kind, read, createdAt. Bỏ comment "no read-state mutation yet". `scripts/seed.ts` đọc file này nên DB seed cũng đổi theo.

- [ ] **Step 2: Viết test đỏ (mock) trong `tests/unit/services/notifications.test.ts`**

```ts
it('pageNotifications có unreadCount đếm mọi dòng chưa đọc', async () => {
  expect((await pageNotifications('u1')).unreadCount).toBe(2) // n1, n2
})
it('đánh dấu một dòng: chỉ dòng đó, gọi lại vẫn được, id lạ thì 404', async () => {
  await markNotificationRead('u1', 'n2')
  await markNotificationRead('u1', 'n2')
  const p = await pageNotifications('u1')
  expect(p.items.find((n) => n.id === 'n2')!.read).toBe(true)
  expect(p.items.find((n) => n.id === 'n1')!.read).toBe(false)
  expect(p.unreadCount).toBe(1)
  await expect(markNotificationRead('u1', 'khong-co')).rejects.toMatchObject({ status: 404 })
  await expect(markNotificationRead(null, 'n1')).rejects.toMatchObject({ status: 401 })
})
it('đọc hết: unreadCount về 0', async () => {
  await markAllNotificationsRead('u1')
  expect((await pageNotifications('u1')).unreadCount).toBe(0)
  expect(await unreadCount('u1')).toBe(0)
})
```

- [ ] **Step 3: Viết test đỏ trong `tests/unit/services/library.test.ts`**

```ts
it('lưu tiến độ chương N đánh dấu thông báo chương mới <= N của truyện đó, cả khi tiến độ không lùi', async () => {
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 119 })
  expect((await pageNotifications('u1')).items.find((n) => n.id === 'n1')!.read).toBe(false)
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 120 })
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 3 }) // lower than stored: progress stays, marking still runs
  const p = await pageNotifications('u1')
  expect(p.items.find((n) => n.id === 'n1')!.read).toBe(true)
  expect(p.items.find((n) => n.id === 'n2')!.read).toBe(false) // reply rows are never touched by reading
})
it('nghe chương cũng đánh dấu', async () => {
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'listen', n: 120, positionSec: 5 })
  expect((await pageNotifications('u1')).items.find((n) => n.id === 'n1')!.read).toBe(true)
})
```

- [ ] **Step 4: Chạy, xác nhận đỏ**

Run: `pnpm vitest run tests/unit/services/notifications.test.ts tests/unit/services/library.test.ts`
Expected: FAIL (`unreadCount` undefined, hàm chưa export).

- [ ] **Step 5: Cài đặt**

- Repo interface: 4 hàm như Interfaces.
- Mock: `State` thêm `notificationReads: Map<string, Set<string>>` (userId → id đã đọc), khởi tạo rỗng trong `initState`. `listNotificationPage` trả `read: n.read || reads.has(n.id)`. Số chương lấy bằng regex `^/truyen/([^/]+)/chuong/(\d+)$` trên `href`.
- Postgres: `count` với `read = false`; `update … set read = true where id = ? and user_id = ? returning id`; `update` đọc hết theo `user_id`; chương: `kind = 'new_chapter' and read = false and href like '/truyen/{slug}/chuong/%' escape '\' and split_part(href, '/', 5)::int <= {upToN}` (dùng `escapeLike` có sẵn trong `./map`).
- `saveProgress`: gọi `repo.markChapterNotificationsRead(user.id, s.slug, input.n)` ngay sau bước kiểm `n`, trước đoạn "progress never moves backwards".

- [ ] **Step 6: Chạy, xác nhận xanh**

Run: `pnpm vitest run tests/unit/services`
Expected: PASS (kể cả test cũ "đủ 3 loại", "total: 4").

- [ ] **Step 7: Test Postgres trong `tests/db/activity.test.ts`**

```ts
it('đánh dấu đã đọc: một dòng, theo chương <= N, đọc hết; id của người khác thì không đổi', async () => {
  await repo().setFollowing('u-khac', STORY, true)
  for (const n of [904, 905, 906]) await repo().publishChapter((await draft(n)).id, '2030-01-03T00:00:00.000Z')
  const mine = (await notices('u-khac')).filter((x) => x.createdAt === '2030-01-03T00:00:00.000Z')
  expect(await repo().markNotificationRead('u1', mine[0].id)).toBe(false)
  await repo().markChapterNotificationsRead('u-khac', SLUG, 905)
  const after = await notices('u-khac')
  const readOf = (n: number) => after.find((x) => x.href === `/truyen/${SLUG}/chuong/${n}`)!.read
  expect([readOf(904), readOf(905), readOf(906)]).toEqual([true, true, false])
  expect(await repo().markNotificationRead('u-khac', mine[0].id)).toBe(true)
  await repo().markAllNotificationsRead('u-khac')
  expect(await repo().countUnreadNotifications('u-khac')).toBe(0)
})
```

Run: `pnpm test:db -- tests/db/activity.test.ts` (Docker phải chạy)
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/server src/lib/api/types.ts tests/unit/services tests/db/activity.test.ts
git commit  # feat(notifications): đánh dấu thông báo đã đọc ở tầng dữ liệu và service
```

---

### Task 2: API đánh dấu đã đọc

**Files:**
- Create: `src/app/api/v1/me/notifications/[id]/read/route.ts`
- Create: `src/app/api/v1/me/notifications/read/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (bảng endpoint, dòng `/me/notifications`; kiểu `NotificationPage`)
- Modify: `docs/superpowers/specs/2026-12-11-truyen-backend-design.md` (bỏ dòng "Không có endpoint đánh dấu thông báo đã đọc.")
- Test: `tests/unit/api/authed-routes.test.ts`

**Interfaces:**
- Consumes: `markNotificationRead`, `markAllNotificationsRead`, `pageNotifications` (Task 1).
- Produces: `PUT /api/v1/me/notifications/{id}/read` → 204 | 404 `NOT_FOUND`; `PUT /api/v1/me/notifications/read` → 204; `GET /api/v1/me/notifications` có thêm `unreadCount`.

- [ ] **Step 1: Test đỏ**

Theo mẫu `putProgress` trong file: `PUT` một dòng `n1` → 204; `GET` → `unreadCount` 1; `PUT` id `khong-co` → 404, `error.code` `NOT_FOUND`; `PUT` đọc hết → 204; `GET` → `unreadCount` 0.

- [ ] **Step 2: Chạy, xác nhận đỏ**

Run: `pnpm vitest run tests/unit/api/authed-routes.test.ts` — Expected: FAIL (module route chưa có).

- [ ] **Step 3: Hai route `PUT`**

Theo mẫu `src/app/api/v1/me/progress/[slug]/route.ts`: `withRoute`, `requireViewer()` từ `@/server/route`, trả `noContent()`. Không giới hạn tốc độ.

- [ ] **Step 4: Chạy, xác nhận xanh; cập nhật hai spec**

Run: `pnpm vitest run tests/unit/api` — Expected: PASS.

- [ ] **Step 5: Commit** — `feat(api): endpoint đánh dấu thông báo đã đọc và unreadCount`

---

### Task 3: Số chưa đọc trên chuông

**Files:**
- Create: `src/components/shell/unread.tsx`
- Modify: `src/components/shell/SiteChrome.tsx`, `src/components/shell/Header.tsx:69`, `src/app/(site)/layout.tsx`
- Test: `tests/unit/components/shell.test.tsx`, Create: `tests/e2e/notifications.spec.ts`

**Interfaces:**
- Consumes: `unreadCount(viewerId: string)` (Task 1).
- Produces (`src/components/shell/unread.tsx`, `'use client'`):
  - `UnreadProvider({ count, children }: { count: number; children: ReactNode })` — giữ số trong state; khi prop `count` đổi (layout vẽ lại sau `router.refresh()`), nhận số mới theo mẫu `UsersTable` (`if (src !== count) …`).
  - `useUnread(): { count: number; setCount: Dispatch<SetStateAction<number>> }` — ngoài provider trả `{ count: 0, setCount: () => {} }`.
- `SiteChrome` nhận thêm prop `unread: number`, bọc nội dung trong `UnreadProvider`. `Header` không đổi props; đọc `useUnread()`.

- [ ] **Step 1: Test đỏ (unit) trong `shell.test.tsx`**

Render `Header` trong `UnreadProvider`: `count={3}` → `getByRole('link', { name: 'Thông báo, 3 chưa đọc' })` và `getByTestId('bell-count')` có chữ `3`; `count={9}` → `9`; `count={10}` → `9+`; `count={0}` → link tên đúng `Thông báo`, `queryByTestId('bell-count')` là `null`.

- [ ] **Step 2: Test đỏ (e2e) trong `tests/e2e/notifications.spec.ts`**

Đăng nhập `author` (`asRole`; trong backend đây là người có thông báo seed). Mở `/thong-bao`: số trên chuông (`bell-count`, không có thì 0) bằng số chữ `Chưa đọc` trong danh sách. Chạy ở cả hai project, chỉ đọc nên không đua với Task 4.

- [ ] **Step 3: Chạy, xác nhận đỏ**

Run: `pnpm vitest run tests/unit/components/shell.test.tsx` và `pnpm exec playwright test tests/e2e/notifications.spec.ts` — Expected: FAIL.

- [ ] **Step 4: Cài đặt**

- Layout `(site)`: sau kiểm `viewer`, `const unread = await unreadCount(viewer.id)`, truyền `<SiteChrome unread={unread}>`.
- `Header`: link chuông thêm `relative`, `aria-label` theo Global Constraints; số là `<span aria-hidden data-testid="bell-count">` góc trên phải, `bg-acb text-white`, chữ `text-2xs` đậm, tròn, không đổi cỡ vùng bấm.

- [ ] **Step 5: Chạy, xác nhận xanh** (hai lệnh Step 3) — Expected: PASS.

- [ ] **Step 6: Commit** — `feat(shell): chuông hiện số thông báo chưa đọc`

---

### Task 4: Màn Thông báo: bấm dòng và "Đánh dấu đã đọc hết"

**Files:**
- Create: `src/components/notifications/NotificationList.tsx`
- Modify: `src/app/(site)/thong-bao/page.tsx` (dùng component mới; bỏ comment "Read state is not wired up yet…")
- Test: `tests/unit/components/notifications.test.tsx`, `tests/e2e/notifications.spec.ts`

**Interfaces:**
- Consumes: `useUnread()` (Task 3); hai endpoint `PUT` (Task 2).
- Produces: `NotificationList({ items, now }: { items: Notification[]; now: string })` (`now` là ISO do server đưa, để giờ "x trước" không lệch hydration). Trang truyền `now={now.toISOString()}`.

- [ ] **Step 1: Test đỏ (unit)**

Giữ test cũ của file (chữ `Chưa đọc` là `sr-only`). Thêm, với `apiFetch` mock và `UnreadProvider count={2}`:
- Bấm dòng chưa đọc → `apiFetch` gọi `('/api/v1/me/notifications/n1/read', …, expect.objectContaining({ method: 'PUT', keepalive: true }))`; dòng đó hết chữ `Chưa đọc`; số trong provider còn 1; link vẫn `href` gốc.
- Bấm dòng đã đọc → không gọi `apiFetch`.
- `apiFetch` reject khi bấm dòng → không ném lỗi chưa bắt.
- Bấm `Đánh dấu đã đọc hết` → gọi `('/api/v1/me/notifications/read', …, { method: 'PUT' })`; không còn `Chưa đọc`; nút biến mất; `router.refresh` được gọi.
- `apiFetch` reject khi đọc hết → toast `TOAST_FAILED`, các dòng giữ `Chưa đọc`.
- Không dòng nào chưa đọc và `count` 0 → không có nút.

- [ ] **Step 2: Test đỏ (e2e), chỉ project `web`**

Trong `notifications.spec.ts`, đăng nhập `author`, mở `/thong-bao`, lấy số chuông N (kỳ vọng > 0: cần DB vừa seed ở chế độ backend). Bấm dòng chưa đọc đầu tiên, nhớ chữ của nó → URL bằng `href` của dòng. `page.goto('/thong-bao')` → dòng có chữ đó không còn `Chưa đọc`, chuông là N−1 (hoặc không có số nếu N−1 = 0). Bấm `Đánh dấu đã đọc hết` → không còn `Chưa đọc`, không có `bell-count`; tải lại vẫn vậy.

- [ ] **Step 3: Chạy, xác nhận đỏ** — `pnpm vitest run tests/unit/components/notifications.test.tsx`, `pnpm exec playwright test tests/e2e/notifications.spec.ts`.

- [ ] **Step 4: Cài đặt**

- Dòng: giữ markup hiện tại của trang (Link, icon, chữ đậm/chấm). `onClick` của dòng chưa đọc: thêm id vào state `readIds`, `setCount((c) => Math.max(0, c - 1))`, gọi `PUT …/{id}/read` với `keepalive: true`, `.catch(() => {})`. Không chặn điều hướng của Link.
- Nút `Đánh dấu đã đọc hết` (`Button variant="outline" size="sm"`): hiện khi `count > 0` hoặc còn dòng chưa đọc trong danh sách; đặt cùng hàng tiêu đề trên web, canh phải phía trên danh sách trên app. Bấm: tắt nút khi đang gửi; thành công → mọi dòng đã đọc, `setCount(0)`, `router.refresh()`; lỗi → `useToast()(TOAST_FAILED, 'error')` theo cách các component khác đang gọi.

- [ ] **Step 5: Chạy, xác nhận xanh** (hai lệnh Step 3) — Expected: PASS.

- [ ] **Step 6: Kiểm tra đầy đủ** — lệnh ở Global Constraints. Expected: tất cả PASS.

- [ ] **Step 7: Commit** — `feat(notifications): bấm dòng để đọc và nút đánh dấu đã đọc hết`
