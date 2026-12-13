# Đồng bộ cài đặt đọc theo tài khoản: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cài đặt đọc chữ và đọc tranh (gồm kiểu đọc, hướng đọc) lưu theo tài khoản. Mở trình đọc ở máy khác thấy cài đặt mới nhất ngay từ bản render server, không nháy. `localStorage` vẫn là bản tại chỗ; bản sửa sau cùng thắng theo `updatedAt`. Khách giữ nguyên hành vi chỉ lưu trên máy.

**Architecture:** Cột `user.reader_settings` jsonb null giữ `{ text?, comic?, updatedAt }`. `Repo.saveReaderSettings` ghi có điều kiện (bỏ qua bản cũ hơn bản đang lưu) và trả bản đã lưu; `Repo.findUser` trả thêm `readerSettings`, nên `getViewer()` đưa nó vào `Me` mà không thêm truy vấn. Trang chương truyền `viewer.readerSettings` vào `TextReader`/`ComicReader`; hook cài đặt chọn bản mới hơn giữa máy và tài khoản ngay khi render (server và lần hydrate đều thấy bản tài khoản), rồi đẩy bản máy lên `PUT /me/reader-settings` sau 1 giây không đổi nữa. Kiểu và hàm kiểm dữ liệu (`parseSettings`, `parseComicSettings` và bản nhận `unknown`) chuyển sang `src/lib/reader-settings.ts` để server, schema zod và client dùng chung (ESLint cấm `src/server` import `src/components`).

**Tech Stack:** Next.js 16 App Router, React 19 (`useSyncExternalStore`), Drizzle/Postgres (jsonb), zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-dong-bo-cai-dat-doc-design.md`

## Global Constraints

- `/api/v1` chỉ thêm: `Me.readerSettings: ReaderSettings | null` (cũng có trong `GET /me`); endpoint mới `PUT /me/reader-settings`. Không gộp với `PUT /me/settings` (`showAdult`).
- Mọi tầng đi qua `Repo`; mock và Postgres cho cùng kết quả (`tests/db/parity.test.ts`; service test chạy cả hai qua `pnpm test:db`).
- JSON từ mạng chỉ định hình bằng zod (`readerSettingsSchema`), không `as T`. Cùng hàm kiểm cho `localStorage`, phản hồi API và body request.
- Comment code tiếng Anh, chỉ giải thích lý do. TDD: test đỏ trước. Test e2e là hợp đồng.
- Mỗi task một commit Conventional Commits tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm; không `--no-verify`. Chỉ stage file mình sửa.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder (spec để ngỏ hoặc cần chốt thêm)

- **Dạng dữ liệu:** `ReaderSettings = { text?: TextSettings; comic?: ComicSettings; updatedAt: string }` (ISO). Một `updatedAt` cho cả tài liệu như spec. `TextSettings`, `ComicSettings`, `ReaderSettings` khai báo trong `src/lib/api/types.ts` (là hợp đồng API).
- **Kiểm dữ liệu:** `toTextSettings(o: unknown)` / `toComicSettings(o: unknown)` trong `src/lib/reader-settings.ts`, trường lạ về mặc định từng trường như `parseSettings` hiện nay; `parseSettings(raw)` / `parseComicSettings(raw)` giữ tên, chỉ thêm bước `JSON.parse`. `readerSettingsSchema` (zod) = `text`/`comic` là `z.unknown().transform(toTextSettings/toComicSettings).optional()`, `updatedAt` là `z.iso.datetime({ offset: true })`. Nên body có giá trị lạ vẫn lưu được (trường lạ thành mặc định); thiếu hoặc sai `updatedAt`, body không phải object → 400.
- **Gửi thiếu `text` hoặc `comic`:** giữ bản đang lưu của phần đó (gộp nông). Client chỉ gửi phần vừa đổi. Postgres gộp bằng `coalesce(reader_settings, '{}') || $body` trong cùng câu `update` có điều kiện, nên không có khe đọc-rồi-ghi.
- **Bản cũ hơn:** server bỏ qua khi `updatedAt` gửi lên nhỏ hơn hẳn bản đang lưu và trả bản đang lưu (bằng nhau thì ghi, để gửi lại là vô hại). So bằng thời điểm (`timestamptz` ở Postgres, `Date.parse` ở mock), không so chuỗi.
- **Đồng hồ máy chạy nhanh:** server lưu `min(updatedAt gửi lên, giờ server)` để một máy lệch giờ về tương lai không khóa mọi máy khác. Đồng hồ chạy chậm thì bản sửa có thể thua (giới hạn của "bản sửa sau cùng thắng" theo giờ máy; ghi `shortcut:` trong code).
- **Bản tại chỗ:** giữ hai khóa `truyen-reader-text` / `truyen-reader-comic`, JSON thêm trường `updatedAt` (ISO) đặt khi người dùng đổi. Dữ liệu cũ không có `updatedAt` coi như cũ hơn mọi bản tài khoản và **không** tự đẩy lên; lần đổi đầu tiên sẽ đẩy. Như vậy không ghi đè tài khoản bằng cài đặt cũ trên một máy lâu không mở.
- **Chọn bản hiển thị (mỗi phần chữ/tranh):** có bản tài khoản của phần đó và (bản máy không có `updatedAt` hoặc `tài khoản.updatedAt >= máy.updatedAt`) → bản tài khoản, rồi ghi nó xuống máy trong effect. Ngược lại → bản máy. Đẩy lên khi đã đăng nhập, bản máy có `updatedAt` và (tài khoản chưa có gì hoặc `máy.updatedAt > tài khoản.updatedAt`).
- **Render server không nháy:** prop `account` từ trang chương (`(reader)/truyen/[slug]/chuong/[n]/page.tsx`, đã gọi `getViewer()`) vào `TextReader`/`ComicReader`, tới `useTextSettings(account, isLoggedIn)` / `useComicSettings(account, isLoggedIn)`. `getServerSnapshot` là "không có bản máy", nên server và lần hydrate cùng ra bản tài khoản; sau hydrate chỉ đổi khi bản máy mới hơn (sửa lúc mất mạng). Không dùng layout `(reader)` vì chỉ trang chương cần, và trang đã có `viewer`.
- **Gửi lên:** hẹn giờ 1 giây ở cấp module cho mỗi phần (đổi tiếp thì hẹn lại), không gắn với component, nên chuyển chương vẫn gửi. Body `{ [phần]: cài đặt, updatedAt }`. Thành công thì ghi bản server trả về xuống máy nếu trong lúc chờ người dùng chưa đổi nữa (nên khi server bỏ qua vì có bản mới hơn, máy theo bản đó; khi server kẹp giờ, máy nhận giờ đã kẹp). Lỗi mạng/API thì bỏ qua: bản máy vẫn mới hơn nên lần mở trình đọc sau sẽ gửi lại. Không gửi khi rời trang (bản máy đã giữ, lần sau gửi bù).
- **Gộp với `show_adult`:** để riêng (cột và endpoint riêng) như kế hoạch PWA/18+ đã chốt; `showAdult` là cài đặt nội dung, không thuộc trình đọc.
- **Giới hạn tốc độ:** không thêm, như `PUT /me/progress` (spec).
- **Màn khác:** xem trước chương của tác giả (`ChapterPreview`) vẫn dùng mặc định, không đọc cài đặt tài khoản.
- **e2e dùng chung tài khoản:** đổi cài đặt trong trình đọc giờ ghi vào tài khoản đọc dùng chung (mock: mọi vai trò là `u1`; backend: độc giả seed) và mọi context mới sẽ thấy nó. Hai test hiện có đổi cài đặt qua giao diện được chuyển nguyên nội dung sang `tests/e2e/reader-settings.spec.ts` chạy ở `web-duyet` sau mọi spec khác (một project, để hai project không đổi cùng lúc), `afterEach` trả tài khoản về cài đặt mặc định bằng `PUT /me/reader-settings` với giờ hiện tại. Seed xóa cột (truncate `user`), nên `pnpm db:seed` trước e2e `MOCK=0` đưa tài khoản về "chưa có cài đặt"; chế độ mock khởi động server mới mỗi lượt.

## Test e2e hiện có bị đổi

- `reader-text.spec.ts` › `web: nút công cụ và khung đọc toàn màn` và `reader-comic.spec.ts` › `lật trang: phím, hướng phải sang trái, nhớ sau khi tải lại`: chuyển sang `reader-settings.spec.ts`, thân test giữ nguyên, thêm `afterEach` trả lại cài đặt. Lý do: khi chạy song song ở project `web`, cài đặt "Lật trang"/"Phải → trái"/"Toàn màn" lưu vào tài khoản chung sẽ làm các test đọc tranh cuộn dọc ở project `app` chạy cùng lúc mở ra chế độ lật trang. Không đổi điều test khẳng định.
- `playwright.config.ts`: thêm `reader-settings` vào nhóm chạy sau cùng ở `web-duyet`.

## Review Focus

- Bản cũ hơn không ghi đè, ở cả hai repo; gộp nông giữ phần không gửi (Task 2).
- Không nháy: HTML server của trang chương đã mang cỡ chữ/nền của tài khoản (Task 4, e2e không JavaScript).
- Bản máy cũ không có `updatedAt` không bị đẩy lên (Task 4).
- Khách không gọi API (Task 4).

---

### Task 1: Tách kiểm dữ liệu cài đặt đọc sang `src/lib`

**Files:**
- Create: `src/lib/reader-settings.ts` (mặc định, bảng nền/khung, `clampFontSize`, `toTextSettings`, `toComicSettings`, `parseSettings`, `parseComicSettings`)
- Modify: `src/lib/api/types.ts` (`TextSettings`, `ComicSettings`, `ReaderSettings`)
- Modify: `src/components/reader/readerSettings.ts` (chỉ còn khóa và hook), import ở `TextReader`, `ComicReader`, `ComicPager`, `TextSettingsPanel`, `ComicSettingsPanel`, `src/components/author/ChapterPreview.tsx`
- Test: `tests/unit/reader.test.ts`, `reader-pager.test.tsx`, `reader-panels.test.tsx` (đường import); thêm ca `toTextSettings`/`toComicSettings` nhận object

- [ ] **Step 1: Test đỏ** — `toTextSettings({ fontSize: 99, bg: 'nope' })` → cỡ 28, nền mặc định; `toComicSettings('x')` → mặc định; import từ `@/lib/reader-settings`.
- [ ] **Step 2: Đỏ → chuyển code → xanh** — `pnpm vitest run tests/unit/reader.test.ts tests/unit/reader-pager.test.tsx tests/unit/reader-panels.test.tsx`, `pnpm typecheck`.
- [ ] **Step 3: Commit** — `refactor(reader): tách kiểm dữ liệu cài đặt đọc sang src/lib`

---

### Task 2: Lưu cài đặt đọc theo tài khoản (dữ liệu, Repo, service)

**Files:**
- Modify: `src/server/db/schema.ts` (`user.readerSettings` jsonb); Create: `drizzle/0013_reader_settings.sql` + `drizzle/meta/*`
- Modify: `src/lib/api/types.ts` (`ReaderSettings`, `Me.readerSettings`), `src/lib/api/schemas.ts` (`readerSettingsSchema`, `meSchema.readerSettings` mặc định `null` cho server cũ; phải đi cùng `Me` để `meSchema` vẫn khớp kiểu)
- Modify: `src/server/repo.ts` (`UserRow.readerSettings`, `saveReaderSettings`), `src/server/db/repo/users.ts`, `src/server/mock/state.ts`, `src/server/mock/repo.ts`
- Modify: `src/server/session.ts`, `src/server/services/users.ts` (`saveReaderSettings`)
- Test: Create `tests/unit/services/reader-settings.test.ts`; `tests/db/parity.test.ts`; fixture `Me` thêm `readerSettings: null`

**Interfaces:**
- `Repo.saveReaderSettings(userId: string, s: ReaderSettings): Promise<ReaderSettings>` — trả bản đang lưu sau lần ghi (hoặc bản cũ nếu bỏ qua)
- `saveReaderSettings(viewer: Me | null, s: ReaderSettings): Promise<ReaderSettings>` (401 khi khách; kẹp `updatedAt` về giờ server)

- [ ] **Step 1: Test đỏ** — lưu lần đầu → `findUser` có bản đó; gửi `updatedAt` cũ hơn → trả bản đang lưu, không đổi; gửi chỉ `comic` mới hơn → giữ `text`; `updatedAt` ở tương lai → lưu giờ server; khách 401. Parity: chuỗi lưu như trên ở cả hai repo cho cùng kết quả và cùng `findUser`.
- [ ] **Step 2: Đỏ** — `pnpm vitest run tests/unit/services/reader-settings.test.ts`.
- [ ] **Step 3: Cài đặt**, `pnpm db:generate --name reader_settings`, `pnpm db:migrate`.
- [ ] **Step 4: Xanh** — `pnpm vitest run tests/unit` và `pnpm test:db`.
- [ ] **Step 5: Commit** — `feat(me): lưu cài đặt đọc theo tài khoản`

---

### Task 3: API cài đặt đọc

**Files:**
- Create: `src/app/api/v1/me/reader-settings/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md`
- Test: `tests/unit/api/read-routes.test.ts` (dùng phiên mock thật, nên `GET /me` đọc lại được bản đã lưu)

- [ ] **Step 1: Test đỏ** — `PUT /me/reader-settings` → 200 bản đã lưu, trường lạ về mặc định; `GET /me` có `readerSettings`; PUT cũ hơn → 200 bản đang lưu; thiếu `updatedAt` → 400; khách 401.
- [ ] **Step 2: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit/api`.
- [ ] **Step 3: Commit** — `feat(api): đọc và lưu cài đặt đọc qua /me/reader-settings`

---

### Task 4: Trình đọc đồng bộ cài đặt với tài khoản

**Files:**
- Modify: `src/components/reader/readerSettings.ts` (chọn bản mới hơn, hẹn giờ gửi 1 giây, ghi bản server trả về), `TextReader.tsx`, `ComicReader.tsx` (prop `account`), `src/app/(reader)/truyen/[slug]/chuong/[n]/page.tsx`
- Modify: `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (dòng "đồng bộ theo tài khoản ở P1")
- Test: Create `tests/unit/reader-sync.test.tsx`; Create `tests/e2e/reader-settings.spec.ts` (hai test chuyển sang + test đồng bộ); `tests/e2e/reader-text.spec.ts`, `reader-comic.spec.ts` (bỏ hai test đã chuyển); `playwright.config.ts`

- [ ] **Step 1: Test đỏ (unit)** — render với tài khoản mới hơn máy → hiện bản tài khoản ngay lần render đầu (`renderToString` cũng vậy) và ghi xuống máy; máy mới hơn → hiện bản máy và PUT một lần sau 1 giây; đổi 3 lần liên tiếp → một PUT với giá trị cuối; bản máy không có `updatedAt` không gửi; khách không gọi API; server trả bản khác (mới hơn) → máy theo bản đó.
- [ ] **Step 2: Test đỏ (e2e)** — web: đổi cỡ chữ và nền, chờ PUT; context mới không JavaScript mở chương → bài viết đã có cỡ chữ và nền đó; context mới có JavaScript → panel hiện đúng giá trị. Tranh: đổi "Lật trang" rồi context mới mở thẳng chế độ lật trang.
- [ ] **Step 3: Đỏ → cài đặt → xanh** — `pnpm vitest run tests/unit/reader-sync.test.tsx`, `pnpm exec playwright test tests/e2e/reader-settings.spec.ts --project web-duyet --no-deps`.
- [ ] **Step 4: Kiểm tra đầy đủ** — lệnh ở Global Constraints.
- [ ] **Step 5: Commit** — `feat(reader): đồng bộ cài đặt đọc với tài khoản`
