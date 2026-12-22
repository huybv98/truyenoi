# App di động 1/3: Nền tảng Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo sẵn sàng cho app: monorepo với gói hợp đồng dùng chung, và server có đủ đăng nhập từ app, chặn người dùng, xóa tài khoản.

**Architecture:** Dời app Next vào `apps/web` không đổi hành vi, tách kiểu, schema, client và luật thuần sang `packages/api` (mã nguồn TypeScript, không build). Tính năng server mới theo đúng lớp hiện có: route `/api/v1` → service → `Repo` (Postgres và giả).

**Tech Stack:** pnpm workspace, Next.js 16, Better Auth 1.7 với `@better-auth/expo`, Drizzle + Postgres, zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-app-di-dong-design.md`

## Global Constraints

- **Điều kiện bắt đầu:** kế hoạch `2026-12-22-thong-bao-day-email.md` đã xong và cây làm việc sạch. Task 1 dời gần như mọi file; làm song song với kế hoạch đó sẽ xung đột.
- Luật trong `AGENTS.md`. `/api/v1` chỉ thêm. Thêm hàm vào `Repo` thì có ở cả `db/repo` và `mock`.
- Task 1 và 2 không đổi hành vi: không sửa nội dung test ngoài đường dẫn import; test đỏ thì sửa phần dời.
- Không để lại file chuyển tiếp ở chỗ cũ.
- Dependency mới duy nhất của web: `@better-auth/expo`, cùng phiên bản với `better-auth`.
- Scheme của app: `truyenoi`.
- Lệnh kiểm đầy đủ ("cổng kiểm"): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`, `pnpm test:db`. Chạy từ PowerShell ở gốc repo. `lint`, `typecheck`, `test` chạy song song được; `build` và `e2e` thì không, vì cùng ghi `.next`.
- Mỗi task ít nhất một commit; không `--no-verify`.

## Review Focus

1. Người bị chặn trả lời một bình luận của người khác: trả lời đó ẩn với người chặn, bình luận gốc vẫn hiện (Task 5).
2. Trang bình luận có nhiều người bị chặn: `total` và `hasMore` tính sau khi lọc, không có trang rỗng giữa chừng (Task 5).
3. Xóa tài khoản có bình luận gốc được người khác trả lời: `commentCount` khớp số dòng còn lại (Task 6).
4. Hai request xóa tài khoản gần như cùng lúc: lần sau nhận 401, không phải 500 (Task 6).
5. `docker compose -f docker-compose.prod.yml` vẫn dựng và chạy migrate sau khi dời (Task 1).

## File Structure

| File | Trách nhiệm |
|---|---|
| `package.json` (gốc) | lệnh ủy quyền, `prepare`, `packageManager` |
| `pnpm-workspace.yaml` | `packages: ['apps/*', 'packages/*']`, giữ `allowBuilds` |
| `apps/web/**` | app Next hiện tại, nguyên cấu trúc bên trong |
| `packages/api/src/*.ts` | hợp đồng và luật thuần |
| `contracts/*.json` | mẫu phản hồi |
| `apps/web/src/server/services/{blocks,account}.ts` | chặn, xóa tài khoản |
| `apps/web/src/server/db/repo/{blocks,account}.ts`, `apps/web/src/server/mock/{blocks,account}.ts` | truy vấn, bản giả |

---

### Task 1: Dời web vào `apps/web`

**Files:**
- Move (`git mv`): `src`, `tests`, `public`, `drizzle`, `scripts`, `workers`, `components.json`, `drizzle.config.ts`, `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `tsconfig.json`, `vercel.json`, `vitest.config.ts`, `vitest.db.config.ts`, `vitest.setup.ts`, `.env.example`, `package.json`, `Dockerfile` → `apps/web/`
- Create: `package.json` (gốc)
- Modify: `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.gitignore`, `.dockerignore`, `docker-compose.prod.yml`, `.githooks/pre-commit`, `.github/workflows/ci.yml`, `apps/web/next.config.ts`, `apps/web/Dockerfile`, `README.md`, `AGENTS.md`

**Interfaces:**
- Produces: gói `@truyenoi/web` ở `apps/web`. Lệnh gốc `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `e2e`, `test:db`, `db:generate`, `db:migrate`, `db:seed`, `admin:grant` cho kết quả như trước.

- [ ] **Step 1: Chốt mốc.** Cây sạch, kế hoạch push đã xong. Chạy cổng kiểm và ghi số test của từng bộ. Đây là số phải khớp ở Step 6.
- [ ] **Step 2: Dời** bằng `git mv`. File không theo dõi trong git (`.env`) thì chép sang `apps/web/.env`, giữ bản gốc cho `docker-compose.prod.yml`. Xóa `.next` và `node_modules` ở gốc rồi `pnpm install`.
- [ ] **Step 3: Lệnh gốc.** `lint`, `typecheck`, `test` là `pnpm -r run <tên>`; các lệnh còn lại là `pnpm --filter @truyenoi/web <tên>`. `prepare` (đặt `core.hooksPath`) và `packageManager` ở gốc. `.gitignore` bỏ dấu `/` đầu dòng của `/node_modules`, `/.next/`, `/out/`, `/build`, `/coverage`.
- [ ] **Step 4: Docker.** Ngữ cảnh build vẫn là gốc repo, `dockerfile: apps/web/Dockerfile`. `next.config.ts` thêm `outputFileTracingRoot` là gốc repo khi `BUILD_STANDALONE=1`; server nằm ở `apps/web/server.js` trong bản standalone. Cài bằng `pnpm install --frozen-lockfile --filter @truyenoi/web...`. Service `migrate` chạy trong `apps/web`.
- [ ] **Step 5: Hook và CI.** `pre-commit` chạy eslint trong `apps/web` cho file dưới `apps/web`, rồi `pnpm -s typecheck` như cũ. Đường dẫn trong README và `AGENTS.md` đổi theo. Phần chữ do `next dev` ghi vào `AGENTS.md`: chạy `pnpm dev` một lần, xem nó ghi file nào, commit bản nó sinh ra.
- [ ] **Step 6: Kiểm.** Cổng kiểm. Expected: PASS, số test bằng Step 1. Rồi `docker compose -f docker-compose.prod.yml up -d --build --wait` và `curl -I http://localhost:3000/dang-nhap`. Expected: 200. Sau đó `down` (không `-v`).
- [ ] **Step 7: Commit** `refactor(repo): dời web vào apps/web, thành monorepo pnpm`. Thân commit ghi: trước khi deploy, chủ dự án phải đổi Root Directory của Vercel thành `apps/web`.

### Task 2: Gói `@truyenoi/api`

**Files:**
- Create: `packages/api/{package.json,tsconfig.json,vitest.config.ts}`, `packages/api/src/listen.ts`, `packages/api/src/inline.ts`
- Move sang `packages/api/src/`: từ `apps/web/src/lib/api/` là `types.ts`, `schemas.ts`, `client.ts`; từ `apps/web/src/lib/` là `reader-settings.ts`, `story-query.ts`, `errors.ts`, `format.ts`, `genre-tone.ts`, `theme.ts`, `chapter-report.ts`, `auth-errors.ts`, `text.ts`, `copyright-claim.ts`, `author-application.ts`, `tags.ts`
- Move test tương ứng sang `packages/api/tests/`
- Modify: mọi import; `apps/web/next.config.ts` (`transpilePackages: ['@truyenoi/api']`), `apps/web/src/components/reader/inline.tsx`, `apps/web/src/components/listen/useSleepTimer.ts` (xóa, thay bằng `listen.ts`), `apps/web/tests/unit/{import-cycles,style-guard}.test.ts`

**Interfaces:**
- Produces: `import { … } from '@truyenoi/api/<tên file>'` (`exports: { "./*": "./src/*.ts" }`).
- Produces, `client.ts`: `interface ApiOptions { baseUrl?: string; headers?: () => HeadersInit | Promise<HeadersInit>; credentials?: RequestCredentials; onUnauthenticated?: () => void }`; `createApiFetch(o?: ApiOptions): typeof apiFetch`; `apiFetch = createApiFetch()` giữ nguyên chữ ký.
- Produces, `schemas.ts`: `homeFeedSchema`, `genreSchema`, `recentCommentSchema`, `libraryItemSchema`, `notificationSchema`, `notificationPageSchema`; `lenientArray<T>(item: z.ZodType<T>): z.ZodType<T[], unknown>` (bỏ mục sai, `console.warn` một lần mỗi lần gọi, kèm số mục và đường dẫn trường sai, không kèm nội dung).
- Produces, `listen.ts`: `RATES`, `Rate`, `TIMERS`, `Timer`, `TIMER_LABEL`, `nextRate`, `nextTimer`, `afterEnded`.
- Produces, `inline.ts`: `type InlineNode = string | { bold: InlineNode[] } | { italic: InlineNode[] }`; `parseInline(text: string): InlineNode[]`; `isQuote(text: string): boolean`.

- [ ] **Step 1: Test thất bại** trong `packages/api/tests/`:

```ts
it('createApiFetch ghép baseUrl và gửi headers của app', ...)      // fetch nhận 'https://x.vn/api/v1/me', header Cookie, credentials 'omit'
it('401 gọi onUnauthenticated một lần rồi vẫn ném ApiClientError', ...)
it('mất mạng: ném NETWORK, không gọi onUnauthenticated', ...)
it('lenientArray bỏ mục sai, giữ mục đúng và thứ tự', ...)         // kind 'gift' lạ → bỏ; không phải mảng → lỗi như thường
it('parseInline: đậm, nghiêng, lồng nhau, 5*3*2 giữ nguyên', ...)  // cùng ca với tests/unit/inline.test.tsx
```

- [ ] **Step 2:** `pnpm --filter @truyenoi/api test`. Expected: FAIL.
- [ ] **Step 3: Dời và đổi import.** `GENRE_TONE_CLASS` (lớp Tailwind) và `exploreCanonical` ở lại web, trong `apps/web/src/lib/{genre-tone-class,explore-canonical}.ts`. Eslint của web: `packages/api` không được import `react`, `next`, `@/`. `style-guard` quét thêm `packages/api/src` với cùng danh sách ngoại lệ màu.
- [ ] **Step 4:** `inline.tsx` của web dựng `<strong>`, `<em>` từ `parseInline`; `inline.test.tsx` không sửa.
- [ ] **Step 5:** Cổng kiểm. Expected: PASS; tổng số test của web và gói bằng Task 1 cộng test mới. `grep -r "@/lib/api" apps/web` không còn kết quả.
- [ ] **Step 6: Commit** `refactor(api): tách hợp đồng và luật thuần sang packages/api`.

### Task 3: Đăng nhập từ app

**Files:**
- Modify: `apps/web/package.json`, `apps/web/src/server/auth.ts`, `README.md` (mục app: cookie thay Bearer, lý do ở spec mục 5)
- Test: `apps/web/tests/db/app-auth.test.ts`

**Interfaces:**
- Produces: `/api/auth/*` nhận request có `expo-origin: truyenoi://`; `/api/v1/*` nhận header `Cookie` chép từ phiên đó.

- [ ] **Step 1: Test thất bại**, gọi `getAuth().handler(new Request(...))` với Postgres thật:

```ts
it('đăng nhập với expo-origin truyenoi://: 200 và có cookie phiên', ...)
it('expo-origin của scheme lạ (evil://) khi có cookie: 403', ...)
it('getSession với cookie đó trả đúng người', ...)
it('đăng nhập Google từ app: callbackURL truyenoi:// được nhận, evil:// bị từ chối', ...)
it('request của trang khác vẫn bị chặn như trước (Origin https://evil.com)', ...)
```

- [ ] **Step 2:** `pnpm test:db tests/db/app-auth.test.ts`. Expected: FAIL ở ca 1 hoặc 4.
- [ ] **Step 3: Cài đặt.** `plugins: [expo()]`, `trustedOrigins: [env.siteUrl, 'truyenoi://']`. Không thêm `exp://`: app dùng bản build riêng, không dùng Expo Go.
- [ ] **Step 4:** Chạy lại, thêm `pnpm test` và e2e `auth.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(auth): nhận đăng nhập từ app di động`.

### Task 4: Mẫu hợp đồng

**Files:**
- Create: `contracts/*.json`, `apps/web/scripts/contracts.ts`, `apps/web/tests/unit/contracts.test.ts`, `packages/api/src/contract.ts`, `packages/api/tests/contract.test.ts`
- Modify: `apps/web/package.json` (`contracts:write`)

**Interfaces:**
- Produces: `missingFields(sample: unknown, actual: unknown): string[]` trong `contract.ts`: đường dẫn có trong mẫu mà phản hồi thiếu hoặc khác kiểu JSON. `null` ở một bên khớp mọi kiểu; mảng so phần tử đầu của mẫu với mọi phần tử của phản hồi.
- Produces: tệp mẫu `home`, `genres`, `stories`, `story`, `related`, `chapters`, `chapter-text`, `chapter-comic`, `chapter-audio`, `comments`, `reviews`, `me`, `library`, `notifications`, `notify-settings`, `authors`, `tags`.

- [ ] **Step 1: Test thất bại.** `missingFields({a:1},{a:1,b:2})` là `[]`; `({a:1},{})` là `['a']`; `({a:1},{a:'1'})` là `['a']`; `({a:null},{a:{}})` là `[]`; `({l:[{x:1}]},{l:[{x:1},{}]})` là `['l.1.x']`. `contracts.test.ts`: với mỗi tệp mẫu, gọi route handler ở chế độ giả (vai trò độc giả), `missingFields(mẫu, phản hồi)` là `[]`.
- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** `contracts:write` chỉ tạo tệp chưa có, không ghi đè; muốn thêm trường vào mẫu thì sửa tay. Mẫu đầu danh sách có đủ trường không null (truyện có audio, có tag, có `viewer.review`), mảng cắt còn 2 phần tử.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Thử xóa tạm một trường trong `toChapterItem`, xác nhận test đỏ và nêu đúng đường dẫn, rồi hoàn lại.
- [ ] **Step 5: Commit** `test(contracts): mẫu phản hồi cho app di động`.

### Task 5: Chặn người dùng

**Files:**
- Modify: `apps/web/src/server/db/schema.ts`, `apps/web/src/server/repo.ts`, `apps/web/src/server/db/repo/{index,comments,reviews}.ts`, `apps/web/src/server/mock/{repo,state}.ts`, `apps/web/src/server/services/{comments,reviews,home}.ts`, `packages/api/src/{types,schemas}.ts`, route `stories/[slug]/reviews`
- Create: migration qua `pnpm db:generate`, `apps/web/src/server/db/repo/blocks.ts`, `apps/web/src/server/mock/blocks.ts`, `apps/web/src/server/services/blocks.ts`, `apps/web/src/app/api/v1/me/blocks/route.ts`, `apps/web/src/app/api/v1/me/blocks/[userId]/route.ts`, `contracts/blocks.json`
- Test: `apps/web/tests/unit/services/blocks.test.ts` (chạy cả giả và Postgres), `apps/web/tests/unit/api/authed-routes.test.ts`

**Interfaces:**
- Produces, `types.ts`: `interface BlockedUser { id: string; name: string; avatarUrl: string | null; blockedAt: string }`; schema `blockedUserSchema`.
- Produces, `Repo`: `setBlocked(userId: string, blockedId: string, on: boolean, now: string): Promise<void>`; `listBlocked(userId: string): Promise<BlockedUser[]>` (mới trước); `isBlocked(userId: string, byId: string): Promise<boolean>`. `listCommentPage` đã có `viewerId`; `listReviewPage(storyId, p: PageArgs & { viewerId: string | null })`; `listRecentComments(limit, showAdult?, viewerId?: string | null)`.
- Produces, API: `GET /me/blocks` → `BlockedUser[]`; `PUT /me/blocks/{userId}`, `DELETE /me/blocks/{userId}` → 204, gọi lại vẫn 204.

- [ ] **Step 1: Test thất bại** trong `blocks.test.ts`:

```ts
it('chặn: bình luận gốc, trả lời, đánh giá, bình luận mới ở trang chủ của người đó ẩn với người chặn', ...)
it('người bị chặn trả lời bình luận người khác: chỉ trả lời đó ẩn', ...)
it('người khác và khách vẫn thấy đủ', ...)
it('25 bình luận, 10 của người bị chặn: total 15, trang 1 đủ 15, hasMore false', ...)
it('commentCount, rating, ratingCount của truyện không đổi', ...)
it('người bị chặn trả lời: người chặn không có thông báo mới', ...)
it('bỏ chặn: hiện lại', ...)
it('tự chặn mình: 400; người không tồn tại: 404; khách: 401; người thứ 501: 409', ...)
```

- [ ] **Step 2:** `pnpm --filter @truyenoi/web exec vitest run tests/unit/services/blocks.test.ts`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Bảng `user_blocks`: khóa chính `(user_id, blocked_id)`, cả hai xóa theo user, `created_at`. Lọc bằng `not exists` trong câu truy vấn, ở cả dòng và `count`, không lọc sau khi phân trang. Ở luồng trả lời trong `insertComment`, chỗ tạo thông báo `reply` kiểm `isBlocked`. Câu lỗi: "Bạn không thể tự chặn mình", "Không tìm thấy người dùng", "Bạn đã chặn tối đa 500 người". Giới hạn `rateLimit('block:' + me.id, 30, 60)`.
- [ ] **Step 4:** Chạy lại, rồi `pnpm test:db`. Expected: PASS.
- [ ] **Step 5:** Thêm endpoint và kiểu vào spec API. **Commit** `feat(blocks): chặn người dùng, ẩn bình luận và đánh giá của họ`.

### Task 6: Xóa tài khoản

**Files:**
- Create: `apps/web/src/server/services/account.ts`, `apps/web/src/server/db/repo/account.ts`, `apps/web/src/server/mock/account.ts`, `apps/web/src/components/me/DeleteAccount.tsx`
- Modify: `apps/web/src/server/repo.ts`, `apps/web/src/app/api/v1/me/route.ts` (`DELETE`), `apps/web/src/app/(site)/toi/ho-so/page.tsx`, `apps/web/src/lib/info-pages.ts`, `apps/web/src/components/shell/Footer.tsx`, `packages/api/src/schemas.ts`
- Test: `apps/web/tests/db/account.test.ts`, `apps/web/tests/unit/services/account.test.ts`, `apps/web/tests/unit/components/delete-account.test.tsx`, `apps/web/tests/unit/info-pages.test.ts`, `apps/web/tests/e2e/info.spec.ts`

**Interfaces:**
- Produces, `Repo`: `deleteAccount(userId: string): Promise<boolean>` (một transaction; false khi người đó không còn).
- Produces, service: `deleteAccount(viewer: Me | null, input: { confirmEmail: string }): Promise<void>`; `countOwnStories(userId: string): Promise<number>`.
- Produces, API: `DELETE /api/v1/me` body `{ confirmEmail: string }` → 204; `GET /api/v1/me/delete-preview` → `{ stories: number }` (schema `deletePreviewSchema`).
- Produces: trang công khai `/thong-tin/xoa-tai-khoan`.

- [ ] **Step 1: Test thất bại.** `tests/db/account.test.ts`:

```ts
it('xóa user, phiên, tiến độ, theo dõi, bình luận, đánh giá, thông báo, thiết bị push, danh sách chặn', ...)
it('truyện người khác: commentCount, rating, ratingCount, followers và likes của bình luận tính lại đúng', ...)
it('bình luận gốc bị xóa kéo theo trả lời của người khác, commentCount khớp số dòng còn lại', ...)
it('truyện của tác giả bị xóa cùng chương; ảnh, audio, bìa, banner và avatar thành orphaned', ...)
it('khiếu nại bản quyền còn lại với userId null', ...)
it('một bước lỗi thì không gì bị xóa', ...)
```

`services/account.test.ts`: email sai → 400 `fields.confirmEmail` "Email không khớp với tài khoản"; so email không phân biệt hoa thường, bỏ khoảng trắng hai đầu; `admin` → 409 "Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước."; khách → 401; gọi lần hai → 401. Component: nút khóa tới khi email khớp; tác giả có 3 truyện thấy "3 truyện của bạn cùng mọi chương sẽ bị xóa"; xóa xong về `/dang-nhap`. E2e: khách mở được `/thong-tin/xoa-tai-khoan`.

- [ ] **Step 2:** Chạy các file. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Trong transaction: khóa dòng user bằng `for update`; ghi lại id truyện bị ảnh hưởng (bình luận, đánh giá, theo dõi) và id bình luận đã thích; xóa truyện sở hữu bằng đúng logic của `deleteStory` (tách phần dùng `tx` ra hàm chung); đánh dấu avatar `orphaned`; xóa user; tính lại số đếm bằng `count` và `avg` trên các dòng còn lại. Dùng transaction, không gọi mạng. `rateLimit('delete-account:' + me.id, 5, 3600)`.
- [ ] **Step 4: Chữ.** Trang `/thong-tin/xoa-tai-khoan` (có trong mục lục, không phải bản nháp): các bước xóa trong app và trên web, dữ liệu bị xóa, dữ liệu giữ lại (khiếu nại bản quyền; bản sao lưu tối đa 7 ngày), cách gửi yêu cầu qua email khi không đăng nhập được. Mục 5 của chính sách bảo mật trỏ tới trang này.
- [ ] **Step 5:** Chạy lại, rồi cổng kiểm. Expected: PASS.
- [ ] **Step 6:** Cập nhật spec API và spec nền tảng 6.11. **Commit** `feat(account): người dùng tự xóa tài khoản`.
