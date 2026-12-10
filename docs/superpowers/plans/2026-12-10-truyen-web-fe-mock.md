# Giao diện web truyen với dữ liệu giả: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng toàn bộ giao diện web thật (app trên điện thoại + web máy tính) theo bản mẫu đã duyệt, chạy bằng dữ liệu giả sau đúng hợp đồng API, để chủ dự án duyệt trước khi làm backend.

**Architecture:** Next.js App Router. Trang là Server Component gọi thẳng hàm service (`src/server/services/*`); thành phần tương tác gọi route `/api/v1/*`. Cả hai đi qua một lớp `Repo` (`src/server/repo.ts`), giai đoạn này là bản dữ liệu giả trong bộ nhớ; giai đoạn backend chỉ thay `Repo` bằng Drizzle/Postgres, không đổi service, route hay giao diện.

**Tech Stack:** Next.js (bản ổn định mới nhất lúc khởi tạo), React, TypeScript strict, Tailwind CSS v4, shadcn/ui (Radix), `@phosphor-icons/react`, `next/font` (Be Vietnam Pro, Lora), zod, Vitest + Testing Library (jsdom), Playwright, pnpm, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (mục 6 là giao diện) và `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (hợp đồng API). Bản mẫu tham chiếu: `docs/prototype/ban-mau-truyen.html`; mở trong trình duyệt để so từng màn.

## Global Constraints

- Thư mục dự án: `D:\Project\my-project\truyenoi` (đã có `docs/`). Code Next.js nằm ngay ở gốc thư mục này.
- Toàn bộ chữ trên giao diện là tiếng Việt, lấy đúng câu chữ trong bản mẫu và spec mục 6.
- Breakpoint duy nhất giữa "app" và "web": `768px` (Tailwind `md`). Dưới 768px là giao diện app, từ 768px là giao diện web.
- Màu chỉ lấy từ CSS variables ở spec mục 6.1 (`--bg --sf --sf2 --fg --mu --bd --ac --acb --acs`); không viết mã màu trực tiếp trong component, trừ màu nền của trình đọc (spec 6.7, 6.9).
- Icon chỉ dùng `@phosphor-icons/react` (Server Component import từ `@phosphor-icons/react/dist/ssr`). Kiểu `regular`; mục đang chọn ở menu dưới và nút Theo dõi đã bật dùng `fill`.
- Vùng chạm tối thiểu 44×44px dưới 768px.
- Không dùng: Vercel KV, Vercel Blob, Vercel Image Optimization (`images.unoptimized: true`), Edge Config.
- Kiểu dữ liệu API lấy nguyên văn từ `2026-12-10-truyen-api-design.md` mục 3; không đổi tên trường.
- Dữ liệu giả không được lọt vào nhánh backend sau này: mọi thứ giả nằm trong `src/server/mock/`, `public/mock/` và sau cờ `MOCK=1`.
- `localStorage` có thể không dùng được (chế độ ẩn danh): mọi lần đọc/ghi bọc `try/catch`, lỗi thì dùng giá trị mặc định.
- Commit nhỏ sau mỗi bước xanh, message kiểu Conventional Commits.

## Review Focus

- Tìm kiếm có dấu, không dấu, chữ `đ`, chữ hoa, thừa khoảng trắng (`"  KIEM tam "`, `"đế"` ↔ `"de"`) phải cho cùng kết quả. Test ở Task 3 (`norm`) và Task 4 (`queryStories`).
- URL hoặc query rác (`page=-1`, `pageSize=1000`, `sort=abc`, `minChapters=500&maxChapters=50`, `genres=khong-co`) không được làm sập trang: trang bỏ qua giá trị sai, API trả 400 `VALIDATION_ERROR`. Test ở Task 5.
- Số chương ngoài phạm vi hoặc không phải số (`/chuong/0`, `/chuong/abc`, `/chuong/99999`) phải ra trang 404, không lỗi 500. Test ở Task 11 (e2e).
- Chương cuối cùng: app ngừng nối chương và hiện "Bạn đã đọc tới chương mới nhất"; web tắt nút "Chương sau"; màn Nghe dừng thay vì nhảy sang chương không tồn tại. Test ở Task 11, 12, 13.
- Khách bấm Theo dõi, gửi bình luận hoặc vào `/tu-truyen`, `/tac-gia`, `/quan-tri` thì được đưa tới `/dang-nhap?next=...`, không lỗi; đăng nhập xong quay lại đúng trang. Test ở Task 6.

---

## Cấu trúc file

```
src/
  app/
    (site)/layout.tsx                 khung có header, footer, menu dưới
    (site)/page.tsx                   Trang chủ
    (site)/kham-pha/page.tsx          Khám phá
    (site)/truyen/[slug]/page.tsx     Trang truyện
    (site)/truyen/[slug]/binh-luan/page.tsx
    (site)/tu-truyen/page.tsx  (site)/toi/page.tsx  (site)/thong-bao/page.tsx
    (site)/dang-nhap/page.tsx  (site)/dang-ky/page.tsx  (site)/quen-mat-khau/page.tsx
    (site)/tac-gia/...                Khu tác giả
    (site)/quan-tri/page.tsx
    (reader)/layout.tsx               toàn màn hình, không có khung
    (reader)/truyen/[slug]/chuong/[n]/page.tsx
    (reader)/truyen/[slug]/nghe/[n]/page.tsx
    api/v1/**/route.ts
    layout.tsx  not-found.tsx  error.tsx  sitemap.ts  robots.ts  globals.css
  components/ui/          shadcn (sheet, dialog, popover, tooltip, tabs)
  components/shell/       Header, BottomNav, Footer, MegaMenu
  components/story/       Cover, StoryCard, StoryListItem, StoryGridItem, Rail, HeroCarousel, SectionHeader, GenreTags
  components/explore/  components/story-page/  components/reader/  components/listen/  components/author/  components/admin/
  lib/api/types.ts        hợp đồng (chép từ tài liệu API)
  lib/api/client.ts       fetch cho Client Component
  lib/text.ts  lib/format.ts  lib/story-query.ts  lib/theme.ts  lib/upload.ts  lib/storage.ts
  server/repo.ts          interface Repo + getRepo()
  server/mock/data.ts  server/mock/repo.ts
  server/services/*.ts  server/session.ts  server/http.ts
public/mock/              ảnh bìa, banner, audio giả
scripts/gen-mock-audio.mjs
tests/unit/**  tests/e2e/**
```

---

### Task 1: Khởi tạo dự án, công cụ kiểm tra và CI

**Files:**
- Create: toàn bộ khung `create-next-app`, `.prettierrc`, `vitest.config.ts`, `vitest.setup.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `.env.example`, `README.md`, `tests/unit/smoke.test.ts`, `tests/e2e/smoke.spec.ts`
- Modify: `next.config.ts`, `package.json`

**Interfaces:**
- Produces: script `pnpm lint`, `pnpm typecheck` (`tsc --noEmit`), `pnpm test` (Vitest, `tests/unit`), `pnpm e2e` (Playwright, `tests/e2e`), `pnpm build`. Alias `@/*` → `src/*`.

- [ ] **Step 1:** `git init` trong `D:\Project\my-project\truyen`, rồi `pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm`. Nếu lệnh từ chối vì thư mục không trống thì tạo ở `../truyen-tmp` rồi chuyển toàn bộ file sang, giữ nguyên `docs/`.
- [ ] **Step 2:** Cài: `pnpm add zod @phosphor-icons/react` và `pnpm add -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @playwright/test prettier prettier-plugin-tailwindcss`. `pnpm dlx shadcn@latest init` (style mặc định, base color slate, CSS variables bật), rồi `pnpm dlx shadcn@latest add sheet dialog popover tooltip tabs`.
- [ ] **Step 3:** `next.config.ts`: `images: { unoptimized: true }`. `tsconfig.json`: `strict: true`. Playwright: 2 project `app` (viewport 390×844) và `web` (1280×800), `webServer: pnpm dev`, chỉ Chromium. `.env.example` có `MOCK=1`, `NEXT_PUBLIC_MOCK=1`, `SITE_URL=http://localhost:3000`.
- [ ] **Step 4: Viết test khói**

```ts
// tests/unit/smoke.test.ts
it('chạy được vitest', () => { expect(1 + 1).toBe(2) })
// tests/e2e/smoke.spec.ts
test('trang chủ trả 200', async ({ page }) => { const r = await page.goto('/'); expect(r?.status()).toBe(200) })
```

- [ ] **Step 5:** Chạy `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`. Expected: tất cả PASS.
- [ ] **Step 6:** CI `.github/workflows/ci.yml`: trên push/PR, Node 22, pnpm, chạy lint, typecheck, test, build, `pnpm exec playwright install --with-deps chromium`, e2e. `.gitignore` có `.env*.local`, `.codegraph/`, `test-results/`, `playwright-report/`.
- [ ] **Step 7:** Commit `chore: khởi tạo Next.js, Vitest, Playwright, CI`.

### Task 2: Màu, phông, chế độ sáng/tối và màu nhấn

**Files:**
- Create: `src/lib/theme.ts`, `src/lib/storage.ts`, `src/components/theme/ThemeScript.tsx`, `src/components/theme/ThemeProvider.tsx`, `tests/unit/theme.test.ts`
- Modify: `src/app/globals.css`, `src/app/layout.tsx`

**Interfaces:**
- Produces:
  - `type ThemePref = 'light' | 'dark' | 'system'`, `type Accent = 'indigo' | 'emerald' | 'amber'`
  - `resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark'`
  - `ACCENTS: Record<Accent, { label: string; acb: string; acLight: string; acDark: string; acsLight: string; acsDark: string }>`; nhãn `Chàm`, `Xanh ngọc`, `Cam đất`
  - `contrastRatio(hexA: string, hexB: string): number`
  - `safeGet(key: string): string | null`, `safeSet(key: string, value: string): void` (trong `storage.ts`, nuốt lỗi)
  - Hook `useTheme(): { pref: ThemePref; theme: 'light'|'dark'; accent: Accent; setPref(p): void; setAccent(a): void; toggle(): void }`
  - Khóa localStorage: `truyen-theme`, `truyen-accent`. Thuộc tính trên `<html>`: `data-theme`, `data-accent`.
  - Lớp Tailwind từ token: `bg-bg bg-sf bg-sf2 text-fg text-mu border-bd text-ac bg-acb bg-acs` (khai báo bằng `@theme inline` trỏ tới CSS variables).

- [ ] **Step 1: Viết test**

```ts
it('system theo máy', () => { expect(resolveTheme('system', true)).toBe('dark'); expect(resolveTheme('system', false)).toBe('light') })
it('chọn tay thắng', () => { expect(resolveTheme('light', true)).toBe('light') })
it.each(['indigo','emerald','amber'] as const)('nút chữ trắng trên %s đạt 4.5:1', a => {
  expect(contrastRatio('#ffffff', ACCENTS[a].acb)).toBeGreaterThanOrEqual(4.5) })
it('giá trị màu đúng spec', () => { expect(ACCENTS.indigo.acDark).toBe('#a5b4fc'); expect(ACCENTS.emerald.acb).toBe('#047857'); expect(ACCENTS.amber.acsDark).toBe('#3a1a0b') })
it('safeGet không ném lỗi khi localStorage hỏng', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
  expect(safeGet('truyen-theme')).toBeNull() })
```

- [ ] **Step 2:** `pnpm test tests/unit/theme.test.ts`. Expected: FAIL (chưa có module).
- [ ] **Step 3:** Viết `theme.ts`, `storage.ts`; `globals.css` khai báo đủ bảng màu spec 6.1 cho `:root`, `[data-theme=dark]`, `[data-accent=…]` và các tổ hợp. `ThemeScript` là thẻ `<script>` inline trong `<head>` đặt `data-theme`/`data-accent` trước khi vẽ (tránh chớp màu). `layout.tsx` nạp Be Vietnam Pro (400–800, subset `vietnamese`,`latin`) vào `--font-ui` và Lora (400, 600, 700) vào `--font-read`, `lang="vi"`, `suppressHydrationWarning` trên `<html>`.
- [ ] **Step 4:** `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(theme): token màu, sáng/tối/hệ thống, 3 màu nhấn`.

### Task 3: Hợp đồng API, tiện ích chữ và dữ liệu giả

**Files:**
- Create: `src/lib/api/types.ts`, `src/lib/text.ts`, `src/lib/format.ts`, `src/server/mock/data.ts`, `scripts/gen-mock-audio.mjs`, `public/mock/*`, `tests/unit/text.test.ts`, `tests/unit/format.test.ts`, `tests/unit/mock-data.test.ts`

**Interfaces:**
- Produces:
  - `src/lib/api/types.ts`: chép nguyên văn khối TypeScript ở tài liệu API mục 3.
  - `norm(s: string): string` (bỏ dấu, `đ→d`, chữ thường, gộp khoảng trắng, cắt hai đầu); `slugify(s: string): string`
  - `formatCount(n: number): string` (`1200000→"1.2M"`, `34000→"34k"`, `999→"999"`, `1000000→"1M"`); `formatDuration(sec: number): string` (`65→"01:05"`, `3723→"1:02:03"`); `timeAgo(iso: string, now: Date): string` (`"5 phút"`, `"2 giờ"`, `"3 ngày"`)
  - `mockDb: { stories: MockStory[]; genres: Genre[]; comments: Comment[]; users: AdminUser[] }` với `MockStory = StoryDetail-like` gồm thêm `progress`, `bannerUrl`, `audioChapters: Set<number>`
- Người dùng giả `u1` (Minh An) là chủ của `kiem-tam-id` và `hai-tac-id`, theo dõi 4 truyện như bản mẫu (`kiem-tam`, `hai-tac`, `tho-san`, `mua-ha`).
- Định danh truyện giả: `slug = slugify(title)` (vd `kiem-tam-van-dao`, `mua-ha-nam-ay`, `hai-tac-bien-suong`), `id = '{id trong bản mẫu}-id'` (vd `kiem-tam-id`, `hai-tac-id`).
- Dữ liệu giả lấy từ bản mẫu: 12 truyện viết tay + 60 truyện sinh tự động (tổng 72, tên không trùng), 13 thể loại `GENRES`, đoạn văn `TXT`, tên chương `CT`, bình luận `CM`/`RECENT`, `PICKS` (BTV đề cử), tiến độ `PROG` (đọc) và `LPROG` (nghe). Thời gian (`up`, `cr` tính bằng phút/ngày trong bản mẫu) đổi thành ISO tính từ một mốc cố định `MOCK_NOW = '2026-12-10T08:00:00Z'` để test ổn định.

- [ ] **Step 1: Viết test**

```ts
it('norm bỏ dấu', () => { expect(norm('  KIẾM   Tâm ')).toBe('kiem tam'); expect(norm('Đế Vương')).toBe('de vuong') })
it('slugify', () => { expect(slugify('Kiếm Tâm Vấn Đạo')).toBe('kiem-tam-van-dao') })
it('formatCount', () => { expect(formatCount(1200000)).toBe('1.2M'); expect(formatCount(1000000)).toBe('1M'); expect(formatCount(34000)).toBe('34k'); expect(formatCount(999)).toBe('999') })
it('formatDuration', () => { expect(formatDuration(65)).toBe('01:05'); expect(formatDuration(3723)).toBe('1:02:03') })
it('dữ liệu giả', () => {
  expect(mockDb.stories).toHaveLength(72)
  expect(new Set(mockDb.stories.map(s => s.slug)).size).toBe(72)
  expect(mockDb.stories.find(s => s.slug === 'kiem-tam-van-dao')?.chapterCount).toBe(500) })
```

- [ ] **Step 2:** `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Viết các module. Ảnh: chép `docs/prototype/img/*.svg` sang `public/mock/img/` (bìa `c-{scene}-{0|1}.svg`, banner `b-{scene}.svg`); ánh xạ thể loại → cảnh theo `SCN` của bản mẫu. Trang truyện tranh giả dùng lại 20 ảnh bìa xoay vòng, 8 trang mỗi chương. `scripts/gen-mock-audio.mjs` sinh `public/mock/audio/sample.wav`: 60 giây, mono, 8kHz, 8-bit, sóng sin 440Hz âm lượng nhỏ; mọi chương có audio dùng chung tệp này, `durationSec = 60`, `narrator` = tên tác giả.
- [ ] **Step 4:** `node scripts/gen-mock-audio.mjs && pnpm test`. Expected: PASS, có tệp `public/mock/audio/sample.wav` khoảng 480KB.
- [ ] **Step 5:** Commit `feat(mock): hợp đồng API, tiện ích chữ, dữ liệu giả`.

### Task 4: Lớp Repo và các service

**Files:**
- Create: `src/server/repo.ts`, `src/server/mock/repo.ts`, `src/server/services/{home,stories,chapters,comments,library,author,admin}.ts`, `src/lib/story-query.ts`, `tests/unit/services/*.test.ts`

**Interfaces:**
- Consumes: kiểu ở `@/lib/api/types`, `norm`, `mockDb`.
- Produces (mọi hàm `async`, `viewerId: string | null`):
  - `getRepo(): Repo` (giai đoạn này trả `mockRepo`; trạng thái ghi giữ trong bộ nhớ của tiến trình)
  - `PRESETS: Record<ListKey, { title: string; query: StoryQuery }>` với `ListKey = 'all'|'hot'|'rank'|'done'|'updated'|'dich'|'comic'|'audio'|'btv'|'novelNew'|'comicNew'|'audioNew'` và tiêu đề: Khám phá, Truyện hot, Bảng xếp hạng, Truyện hoàn thành, Mới cập nhật, Truyện dịch, Truyện tranh, Truyện audio, BTV đề cử, Tiểu thuyết mới, Truyện tranh mới, Truyện audio mới
  - `getHomeFeed(viewerId): Promise<HomeFeed & { continueReading: { story: StorySummary; readChapter: number }[] }>`
  - `queryStories(q: StoryQuery): Promise<Paginated<StorySummary>>`
  - `getStory(slug, viewerId): Promise<StoryDetail | null>`, `getRelated(slug): Promise<StorySummary[]>`
  - `listChapters(slug, { q?, sort?, page?, pageSize? }): Promise<Paginated<ChapterListItem> | null>`
  - `getChapter(slug, n): Promise<Chapter | null>`, `getChapterAudio(slug, n): Promise<ChapterAudio | null>`
  - `listComments(slug, { chapter?, sort?, page? })`, `addComment(slug, viewerId, input)`, `toggleLike(commentId, viewerId, on)`
  - `getLibrary(viewerId, tab)`, `setFollow(slug, viewerId, on)`, `saveProgress(slug, viewerId, { mode, n, positionSec?, force? })`
  - `getAuthorDashboard(viewerId)`, `listAuthorChapters(storyId, viewerId)`, `createStory`, `updateStory`, `createChapter`, `updateChapter`, `publishChapter`, `setChapterAudio`, `removeChapterAudio`
  - `getAdminOverview()`, `listUsers(q)`, `updateUser(id, patch)`, `listDuplicates()`
  - Lỗi nghiệp vụ ném `AppError(code: string, status: number, message: string)` khai báo trong `src/server/http.ts`.

- [ ] **Step 1: Viết test** (mỗi service một file; các assertion chính):

```ts
it('lọc hoàn thành', async () => { const r = await queryStories({ status: 'completed' }); expect(r.items.every(s => s.status === 'completed')).toBe(true) })
it('xem nhiều xếp giảm dần', async () => { const r = await queryStories({ sort: 'views' }); expect(r.items[0].slug).toBe('mua-ha-nam-ay') })
it('audio = truyện có audio', async () => { const r = await queryStories({ type: 'audio', pageSize: 50 }); expect(r.items.every(s => s.hasAudio)).toBe(true) })
it('tìm không dấu khớp tên và tác giả', async () => { expect((await queryStories({ q: 'KIEM tam' })).items[0].slug).toBe('kiem-tam-van-dao'); expect((await queryStories({ q: 'thanh phong' })).total).toBeGreaterThan(0) })
it('nhiều thể loại là AND', async () => { const r = await queryStories({ genres: ['tien-hiep','hanh-dong'] }); expect(r.items.every(s => ['tien-hiep','hanh-dong'].every(g => s.genres.some(x => x.slug === g)))).toBe(true) })
it('phân trang 20 và hasMore', async () => { const r = await queryStories({}); expect(r.items).toHaveLength(20); expect(r.total).toBe(72); expect(r.hasMore).toBe(true) })
it('danh sách chương 50/trang, tìm theo số đầu', async () => { const r = await listChapters('kiem-tam-van-dao', { q: '31' }); expect(r!.items.every(c => String(c.n).startsWith('31'))).toBe(true) })
it('chương mới nhất 5 cái, mới trước', async () => { const s = await getStory('kiem-tam-van-dao', null); expect(s!.latestChapters.map(c => c.n)).toEqual([500,499,498,497,496]) })
it('khách không có viewer', async () => { expect((await getStory('kiem-tam-van-dao', null))!.viewer).toBeNull() })
it('chương ngoài phạm vi trả null', async () => { expect(await getChapter('kiem-tam-van-dao', 0)).toBeNull(); expect(await getChapter('kiem-tam-van-dao', 501)).toBeNull() })
it('liên quan: cùng tác giả trước, tối đa 10', async () => { const r = await getRelated('kiem-tam-van-dao'); expect(r.length).toBeLessThanOrEqual(10) })
it('tiến độ không lùi trừ khi force', async () => { await saveProgress('kiem-tam-van-dao','u1',{mode:'read',n:300}); await saveProgress('kiem-tam-van-dao','u1',{mode:'read',n:10}); expect((await getStory('kiem-tam-van-dao','u1'))!.viewer!.readChapter).toBe(300) })
it('tủ truyện đang đọc xếp theo lần đọc gần nhất', async () => { const r = await getLibrary('u1','reading'); expect(r.map(x => x.lastReadAt)).toEqual([...r.map(x => x.lastReadAt)].sort().reverse()) })
it('sửa truyện người khác bị cấm', async () => { await expect(updateStory('hai-tac-id','u-khac',{ title:'x' })).rejects.toMatchObject({ code:'FORBIDDEN' }) })
it('trùng số chương', async () => { await expect(createChapter('kiem-tam-id','u1',{ n: 1, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject({ code: 'CONFLICT' }) })
```

- [ ] **Step 2:** `pnpm test tests/unit/services`. Expected: FAIL.
- [ ] **Step 3:** Viết `Repo` (chỉ các thao tác dữ liệu thô: tìm truyện, chương, bình luận, ghi follow/tiến độ…) và `mockRepo`; logic lọc/sắp xếp/phân trang/kiểm quyền nằm trong service để backend dùng lại. `hasAudio` = có chương có audio; truyện trong bản mẫu có `audio: true` thì 1/3 số chương có audio.
- [ ] **Step 4:** `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(server): repo dữ liệu giả và service theo hợp đồng API`.

### Task 5: Route `/api/v1` và đọc tham số

**Files:**
- Create: `src/server/http.ts`, `src/lib/story-query.ts` (thêm hàm), `src/app/api/v1/**/route.ts` cho mọi endpoint có cột FE = "Có" ở tài liệu API, `src/lib/api/client.ts`, `tests/unit/api/*.test.ts`

**Interfaces:**
- Consumes: service ở Task 4, `getViewer()` ở Task 6 (Task 5 dùng tạm `null` rồi Task 6 thay).
- Produces:
  - `parseStoryQuery(sp: URLSearchParams, mode: 'strict' | 'lenient'): StoryQuery` (strict ném `AppError VALIDATION_ERROR` kèm `fields`; lenient bỏ giá trị sai, dùng cho trang), `toSearchParams(q: StoryQuery): URLSearchParams` (bỏ giá trị mặc định)
  - `json(data, init?)`, `errorResponse(e: unknown): Response` (AppError → đúng status/code; lỗi lạ → 500 `INTERNAL`, không lộ stack), `withRoute(handler)`
  - `apiFetch<T>(path: string, init?): Promise<T>` ném `ApiClientError { status, code, message }`

- [ ] **Step 1: Viết test**

```ts
it('lenient bỏ giá trị rác', () => { expect(parseStoryQuery(new URLSearchParams('page=-1&pageSize=1000&sort=abc'), 'lenient')).toEqual({}) })
it('strict báo lỗi theo trường', () => { expect(() => parseStoryQuery(new URLSearchParams('sort=abc'), 'strict')).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' })) })
it('min > max bị bỏ ở lenient', () => { expect(parseStoryQuery(new URLSearchParams('minChapters=500&maxChapters=50'), 'lenient')).toEqual({}) })
it('round-trip', () => { const q = { type: 'comic', genres: ['tien-hiep'], sort: 'views' } as const; expect(parseStoryQuery(toSearchParams(q), 'strict')).toEqual(q) })
it('GET /stories 400 khi sort sai', async () => { const r = await GET(new Request('http://x/api/v1/stories?sort=abc')); expect(r.status).toBe(400); expect((await r.json()).error.code).toBe('VALIDATION_ERROR') })
it('GET chương không tồn tại 404', async () => { const r = await getChapterRoute(new Request('http://x'), { params: Promise.resolve({ slug: 'kiem-tam-van-dao', n: '9999' }) }); expect(r.status).toBe(404) })
it('PUT follow khi là khách 401', async () => { const r = await putFollow(new Request('http://x', { method: 'PUT' }), { params: Promise.resolve({ slug: 'kiem-tam-van-dao' }) }); expect(r.status).toBe(401) })
```

- [ ] **Step 2:** `pnpm test tests/unit/api`. Expected: FAIL.
- [ ] **Step 3:** Viết route theo đúng bảng endpoint; body kiểm bằng zod (bình luận 1–2000 ký tự, `StoryInput.genres` 1–4 phần tử). `/uploads/presign` kiểm theo `validateUpload` (Task 15) và trả `uploadUrl` giả `"/api/v1/mock-upload/{key}"`.
- [ ] **Step 4:** `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): route /api/v1 trên dữ liệu giả`.

### Task 6: Phiên đăng nhập giả, Đăng nhập, Đăng ký, Quên mật khẩu

**Files:**
- Create: `src/server/session.ts`, `src/app/(site)/dang-nhap/page.tsx`, `dang-ky/page.tsx`, `quen-mat-khau/page.tsx`, `src/app/(site)/auth-actions.ts`, `tests/unit/session.test.ts`, `tests/e2e/auth.spec.ts`

**Interfaces:**
- Produces:
  - `getViewer(): Promise<Me | null>` đọc cookie `mock_role` (`reader` | `author` | `admin`; không có cookie = khách). Người dùng giả: Minh An, `minhan@example.com`, id `u1` (vai trò theo cookie).
  - `safeNext(next: string | null): string` chỉ nhận đường dẫn nội bộ bắt đầu bằng một dấu `/`, còn lại trả `/`.
  - `requireViewer(next: string, role?: Role): Promise<Me>` chuyển hướng tới `/dang-nhap?next=…` khi là khách, tới `/` khi thiếu quyền.
  - Server Action `signIn(formData)` (đặt cookie `reader`, chuyển tới `next` nếu là đường dẫn nội bộ bắt đầu bằng `/`, ngược lại `/`), `signOut()`, `setMockRole(role)` (chỉ khi `NEXT_PUBLIC_MOCK=1`).

- [ ] **Step 1: Viết test**

```ts
it('next ngoài trang bị bỏ', () => { expect(safeNext('https://evil.com')).toBe('/'); expect(safeNext('//evil.com')).toBe('/'); expect(safeNext('/tu-truyen')).toBe('/tu-truyen') })
// e2e
test('khách vào tủ truyện thì sang đăng nhập rồi quay lại', async ({ page }) => {
  await page.goto('/tu-truyen'); await expect(page).toHaveURL(/\/dang-nhap\?next=%2Ftu-truyen/)
  await page.getByLabel('Email').fill('a@b.c'); await page.getByLabel('Mật khẩu').fill('x'); await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL('/tu-truyen') })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng 3 màn theo spec 6.11 (logo, "Tiếp tục với Google" chỉ hiển thị, đường kẻ "hoặc", Email, Mật khẩu, link Quên mật khẩu / Đăng ký). Thay `null` tạm ở Task 5 bằng `getViewer()`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `feat(auth): phiên giả, đăng nhập, đăng ký, quên mật khẩu`.

### Task 7: Khung trang và thành phần dùng chung

**Files:**
- Create: `src/app/(site)/layout.tsx`, `src/components/shell/{Header,BottomNav,Footer,MegaMenu}.tsx`, `src/components/story/{Cover,StoryCard,StoryListItem,StoryGridItem,Rail,HeroCarousel,SectionHeader,GenreTags}.tsx`, `src/components/common/{Segmented,Chip,BottomSheet}.tsx`, `tests/unit/components/shell.test.tsx`

**Interfaces:**
- Consumes: `useTheme`, `getViewer`, `PRESETS`.
- Produces:
  - `<Header variant="main" | "sub" title?: string viewer={Me|null} />`: app main = lời chào; app sub = nút "‹ {title}"; web luôn là logo + menu.
  - `<BottomNav active: 'home'|'comic'|'audio'|'library'|'me' />`; `activeNavKey(pathname: string, sp: URLSearchParams): NavKey | null` (`/kham-pha?type=comic` → `comic`; `/truyen/...` → `null`).
  - `<Rail>` = app: băng ngang thấy 2,3 thẻ, tự trượt 6 giây, dừng 8 giây sau khi người dùng vuốt, tắt khi `prefers-reduced-motion`; web: lưới 6 cột. Prop `variant?: 'default' | 'comments'` (comments: app thấy khoảng 1,15 thẻ, web 5 cột).
  - `<HeroCarousel stories />` tự chuyển 4,5 giây, vuốt được, web có nút trái/phải.
  - `<StoryCard story meta? extra? href />`, `<StoryListItem story metaKind: SortKey />`, `<StoryGridItem story />`, `<GenreTags genres max />` (thừa thì `+N`).
  - `<BottomSheet open onOpenChange title?>` (dưới 768px là sheet từ đáy; từ 768px là popover/dialog), dựng trên shadcn.

- [ ] **Step 1: Viết test**

```ts
it.each([['/', '', 'home'], ['/kham-pha', 'type=comic', 'comic'], ['/kham-pha', 'type=audio', 'audio'], ['/kham-pha', '', null], ['/tu-truyen', '', 'library'], ['/toi', '', 'me'], ['/truyen/x', '', null]])
  ('activeNavKey(%s?%s) = %s', (p, q, k) => { expect(activeNavKey(p, new URLSearchParams(q))).toBe(k) })
it('GenreTags hiện +N', () => { render(<GenreTags genres={[g1,g2,g3,g4,g5]} max={3} />); expect(screen.getByText('+2')).toBeInTheDocument() })
it('lời chào khách', () => { render(<Header variant="main" viewer={null} />); expect(screen.getByText('Xin chào!')).toBeInTheDocument() })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.2. Logo "Truyện Ơi": chép `docs/brand/*.svg` sang `public/brand/`, `docs/brand/favicon.svg` thành `src/app/icon.svg`; header web dùng icon SVG + chữ `truyện ơi` dạng text HTML (Be Vietnam Pro 800, "ơi" màu `#4f46e5`, nền tối `#a5b4fc`) để chữ nét ở mọi cỡ. Menu dưới chỉ hiện ở `/`, `/kham-pha`, `/tu-truyen`, `/toi`. Footer chỉ hiện từ 768px.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ui): khung trang, menu, thẻ truyện, băng trượt`.

### Task 8: Trang chủ

**Files:**
- Create: `src/app/(site)/page.tsx`, `src/components/home/{QuickLinks,GenreSheet,RecentComments}.tsx`, `tests/e2e/home.spec.ts`

**Interfaces:**
- Consumes: `getHomeFeed`, `Rail`, `HeroCarousel`, `StoryCard`, `PRESETS`.

- [ ] **Step 1: Viết test e2e**

```ts
test('app: đủ phần theo thứ tự', async ({ page }) => {
  await page.goto('/')
  const heads = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(heads).toEqual(['Đang đọc','BTV đề cử','Mới cập nhật','Bình luận mới','Tiểu thuyết mới','Truyện tranh mới','Truyện audio mới']) })
test('app có 4 ô lối tắt, web không có', async ({ page }, info) => {
  await page.goto('/'); const qk = page.getByRole('link', { name: 'Xếp hạng' })
  info.project.name === 'app' ? await expect(qk).toBeVisible() : await expect(qk).toBeHidden() })
test('truyện ở Truyện audio mới mở chế độ nghe', async ({ page }) => {
  await page.goto('/'); await page.getByTestId('sec-newAudio').getByRole('link').first().click()
  await expect(page).toHaveURL(/mode=listen/) })
```

- [ ] **Step 2:** `pnpm e2e tests/e2e/home.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.3. File test đặt cookie `mock_role=reader` trong `beforeEach`; thêm 1 test khách (xóa cookie) kiểm không có tiêu đề "Đang đọc".
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `feat(home): trang chủ`.

### Task 9: Khám phá

**Files:**
- Create: `src/app/(site)/kham-pha/page.tsx`, `src/components/explore/{ExploreView,FilterPanel,ActiveChips,ListMenuSheet}.tsx`, `tests/unit/components/explore.test.tsx`, `tests/e2e/explore.spec.ts`

**Interfaces:**
- Consumes: `parseStoryQuery(…, 'lenient')`, `toSearchParams`, `PRESETS`, `queryStories` (trang đầu, server), `apiFetch('/api/v1/stories?…')` (trang sau), `/api/v1/authors`.
- Produces: `activeFilterCount(q: StoryQuery): number` (mỗi trường khác mặc định tính 1, mỗi thể loại tính 1, `sort: 'updated'` và `page` không tính). URL `/kham-pha?list={ListKey}&{StoryQuery}&view=list|grid`. Đổi bộ lọc thì `router.replace` (không thêm lịch sử), về trang 1.

- [ ] **Step 1: Viết test**

```ts
it('đếm bộ lọc đang bật', () => { expect(activeFilterCount({ type: 'comic', genres: ['a','b'], sort: 'views' })).toBe(3) }) // sort mặc định 'updated' không tính
test('cuộn tải thêm 20 rồi hết', async ({ page }) => {
  await page.goto('/kham-pha'); await expect(page.getByTestId('story-row')).toHaveCount(20)
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 20000)
  await expect(page.getByText('Đã hiện hết 72 truyện')).toBeVisible() })
test('lưới 24 mỗi lần', async ({ page }) => { await page.goto('/kham-pha?view=grid'); await expect(page.getByTestId('story-cell')).toHaveCount(24) })
test('URL rác không làm sập', async ({ page }) => { const r = await page.goto('/kham-pha?page=-1&sort=abc&minChapters=500&maxChapters=50'); expect(r?.status()).toBe(200) })
test('tìm không dấu', async ({ page }) => { await page.goto('/kham-pha'); await page.getByPlaceholder('Tìm theo từ khóa…').fill('kiem tam'); await expect(page.getByTestId('story-row').first()).toContainText('Kiếm Tâm Vấn Đạo') })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.4. App: bấm tiêu đề mở `ListMenuSheet` (danh sách + thể loại); bộ lọc là `BottomSheet` có nút "Xem N truyện". Web: khung lọc mở dưới thanh trên, 3 cột.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(explore): màn danh sách, bộ lọc trên URL, cuộn tải thêm`.

### Task 10: Trang truyện và Bình luận

**Files:**
- Create: `src/app/(site)/truyen/[slug]/page.tsx`, `src/app/(site)/truyen/[slug]/binh-luan/page.tsx`, `src/components/story-page/{StoryHeader,StoryActionBar,InfoTab,ChapterTab,Pager,ReadMore}.tsx`, `src/components/comments/{CommentList,CommentComposer}.tsx`, `tests/unit/components/story-page.test.tsx`, `tests/e2e/story.spec.ts`

**Interfaces:**
- Consumes: `getStory`, `getRelated`, `listChapters`, `listComments`, `/api/v1/me/follows/{slug}`, `/api/v1/stories/{slug}/chapters`, `/api/v1/stories/{slug}/comments`.
- Produces:
  - `primaryAction(mode: ReadMode, story: StoryDetail): { label: string; href: string }`: mode chỉ có hiệu lực khi `hasAudio` và `type === 'text'`. Nhãn: `Đọc từ đầu`, `Đọc tiếp chương {n}`, `Nghe từ đầu`, `Nghe tiếp chương {n}`. `href` đọc = `/truyen/{slug}/chuong/{n}`, nghe = `/truyen/{slug}/nghe/{n}`.
  - Query `?mode=listen` bật chế độ Nghe; `?tab=chapters` mở tab Chương.

- [ ] **Step 1: Viết test**

```ts
it('nhãn nút chính', () => {
  expect(primaryAction('read', s({ viewer: null })).label).toBe('Đọc từ đầu')
  expect(primaryAction('read', s({ readChapter: 312 })).label).toBe('Đọc tiếp chương 312')
  expect(primaryAction('listen', s({ listenChapter: 305 })).label).toBe('Nghe tiếp chương 305')
  expect(primaryAction('listen', s({ type: 'comic' })).label).toBe('Đọc từ đầu') })
test('app: thanh dưới có nút theo dõi và nút đọc', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao')
  await expect(page.getByRole('button', { name: /Theo dõi|Bỏ theo dõi/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Đọc tiếp chương|Đọc từ đầu/ })).toBeVisible() })
test('web: nút tai nghe đổi chữ', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao')
  await page.getByRole('button', { name: 'Chế độ nghe' }).click(); await expect(page.getByRole('link', { name: /^Nghe/ })).toBeVisible() })
test('tab chương: tìm, phân trang, đổi thứ tự', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao?tab=chapters')
  await expect(page.getByText('Chương mới nhất')).toBeVisible()
  await page.getByRole('button', { name: 'Mới nhất' }).click(); await expect(page.getByTestId('chapter-row').first()).toContainText('Chương 500') })
test('khách bấm theo dõi thì sang đăng nhập', async ({ page }) => {
  await page.context().clearCookies(); await page.goto('/truyen/kiem-tam-van-dao')
  await page.getByRole('button', { name: /Theo dõi/ }).first().click(); await expect(page).toHaveURL(/dang-nhap/) })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.5 và 6.6. Theo dõi cập nhật lạc quan (đổi ngay, lỗi thì trả lại và báo). Trang truyện không có menu dưới đáy.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): trang truyện, tab chương, bình luận`.

### Task 11: Khung trình đọc và Đọc truyện chữ

**Files:**
- Create: `src/app/(reader)/layout.tsx`, `src/app/(reader)/truyen/[slug]/chuong/[n]/page.tsx`, `src/components/reader/{ReaderShell,ToolRail,BottomTools,TocPanel,TextSettingsPanel,TextReader}.tsx`, `src/components/reader/{useDoubleTap,useChapterChain,readerSettings}.ts`, `tests/unit/reader.test.ts`, `tests/e2e/reader-text.spec.ts`

**Interfaces:**
- Consumes: `getChapter`, `listChapters`, `apiFetch('/api/v1/stories/{slug}/chapters/{n}')`, `/api/v1/me/progress/{slug}`.
- Produces (dùng lại ở Task 12):
  - `isDoubleTap(prevTs: number, ts: number): boolean` (khoảng cách dưới 350ms)
  - `useChapterChain(slug, first: Chapter, total: number): { chapters: Chapter[]; currentN: number; atEnd: boolean; sentinelRef }`; tải chương kế khi còn cách đáy 600px; `atEnd` khi đã nối tới `total`.
  - `TextSettings = { fontSize: number; font: 'serif'|'sans'; lineHeight: 1.5|1.8|2.1; bg: 'white'|'paper'|'green'|'gray'|'black'; width: 'sm'|'md'|'lg'|'full' }`, mặc định `{18,'serif',1.8,'paper','md'}`; `clampFontSize(n)` trong khoảng 14–28; khóa lưu `truyen-reader-text`.
  - `<ReaderShell title progressText tools={ToolItem[]} panels>`: app = thanh trên/dưới ẩn mặc định, chạm 2 lần để hiện, gợi ý "Chạm 2 lần để mở menu" lần đầu (khóa `truyen-reader-hint`); web = thanh trên tĩnh + `ToolRail` (nút tròn giữa mép phải, mở ra 4 nút icon và nút Đóng, có `aria-label`/tooltip).
  - `ToolItem = { key: string; label: string; icon: ReactNode; onSelect(): void }`

- [ ] **Step 1: Viết test**

```ts
it('chạm 2 lần', () => { expect(isDoubleTap(1000, 1300)).toBe(true); expect(isDoubleTap(1000, 1400)).toBe(false) })
it('cỡ chữ 14–28', () => { expect(clampFontSize(10)).toBe(14); expect(clampFontSize(40)).toBe(28) })
test('app: chạm 2 lần hiện thanh công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await expect(page.getByText('Chạm 2 lần để mở menu')).toBeVisible()
  await page.getByTestId('reader-body').dblclick(); await expect(page.getByText('Chương 312/500 · 62%')).toBeVisible() })
test('app: cuộn nối chương', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await page.getByTestId('reader-body').evaluate(el => el.scrollTo(0, el.scrollHeight))
  await expect(page.getByRole('heading', { name: /Chương 313/ })).toBeVisible() })
test('app: chương cuối ngừng nối', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/500')
  await page.getByTestId('reader-body').evaluate(el => el.scrollTo(0, el.scrollHeight))
  await expect(page.getByText('Bạn đã đọc tới chương mới nhất')).toBeVisible() })
test('web: nút công cụ và khung đọc toàn màn', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao/chuong/500')
  await expect(page.getByRole('button', { name: 'Chương sau' })).toBeDisabled()
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click(); await page.getByRole('button', { name: 'Chữ và màu' }).click()
  await page.getByRole('button', { name: 'Toàn màn' }).click(); await expect(page.getByTestId('reader-article')).toHaveCSS('max-width', 'none') })
test.each(['0', 'abc', '99999'])('chương %s là 404', async ({ page }, n) => { const r = await page.goto(`/truyen/kiem-tam-van-dao/chuong/${n}`); expect(r?.status()).toBe(404) })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.7. `n` không phải số nguyên dương hoặc vượt `chapterCount` → `notFound()`. Đã đăng nhập thì gửi tiến độ khi chương đang xem đổi (chống dồn: tối đa 1 lần/2 giây); khách thì lưu `truyen-progress-{slug}` trên máy. Web căn khung chữ đúng giữa (`scrollbar-gutter: stable both-edges`), đoạn văn `text-align: justify`.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(reader): khung trình đọc, đọc truyện chữ`.

### Task 12: Đọc truyện tranh

**Files:**
- Create: `src/components/reader/{ComicReader,ComicSettingsPanel}.tsx`, `tests/e2e/reader-comic.spec.ts`
- Modify: `src/app/(reader)/truyen/[slug]/chuong/[n]/page.tsx` (chọn `TextReader` hoặc `ComicReader` theo `chapter.kind`)

**Interfaces:**
- Consumes: `ReaderShell`, `useChapterChain`, `useDoubleTap`, `ToolItem` (Task 11).
- Produces: `ComicSettings = { gap: boolean; quality: 'auto'|'save'; bg: 'black'|'gray'|'white'; width: 'sm'|'md'|'lg' }`, mặc định `{false,'auto','black','md'}`, khóa `truyen-reader-comic`. Công cụ: Mục lục, Cài đặt đọc, Bình luận.

- [ ] **Step 1: Viết test e2e**

```ts
test('ảnh tải khi cuộn tới', async ({ page }) => { await page.goto('/truyen/hai-tac-bien-suong/chuong/60'); await expect(page.locator('[data-testid=comic-page] img').first()).toHaveAttribute('loading', 'lazy') })
test('app: chạm 2 lần, thanh dưới có 3 công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/hai-tac-bien-suong/chuong/60'); await page.getByTestId('reader-body').dblclick()
  for (const n of ['Mục lục', 'Cài đặt đọc', 'Bình luận']) await expect(page.getByRole('button', { name: n })).toBeVisible() })
test('lật trang bị khóa (P1)', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click(); await page.getByRole('button', { name: 'Cài đặt đọc' }).click()
  await expect(page.getByRole('button', { name: /Lật trang/ })).toBeDisabled() })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.9. Ảnh có `loading="lazy"`, `width`/`height` để giữ chỗ; khi tới gần cuối chương thì gắn `<link rel="prefetch">` cho ảnh chương sau.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(reader): đọc truyện tranh`.

### Task 13: Nghe audio

**Files:**
- Create: `src/app/(reader)/truyen/[slug]/nghe/[n]/page.tsx`, `src/components/listen/{AudioPlayer,useSleepTimer}.tsx`, `tests/unit/listen.test.ts`, `tests/e2e/listen.spec.ts`

**Interfaces:**
- Consumes: `getChapterAudio`, `listChapters`, `/api/v1/me/progress/{slug}` với `mode: 'listen'`.
- Produces: `RATES = [1, 1.25, 1.5, 2, 0.75]`, `nextRate(r)`; `TIMERS = ['off', 15, 30, 60, 'chapter']` (nhãn `Tắt`, `15'`, `30'`, `60'`, `Hết chương`), `nextTimer(t)`; `afterEnded(n: number, total: number, timer): { action: 'next'; n: number } | { action: 'stop' }`.

- [ ] **Step 1: Viết test**

```ts
it('vòng tốc độ', () => { expect(nextRate(2)).toBe(0.75); expect(nextRate(0.75)).toBe(1) })
it('hết chương thì sang chương sau', () => { expect(afterEnded(305, 500, 'off')).toEqual({ action: 'next', n: 306 }) })
it('chương cuối thì dừng', () => { expect(afterEnded(500, 500, 'off')).toEqual({ action: 'stop' }) })
it('hẹn giờ hết chương thì dừng', () => { expect(afterEnded(305, 500, 'chapter')).toEqual({ action: 'stop' }) })
test('màn nghe đủ nút', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/305')
  for (const n of ['Chương trước','Lùi 15 giây','Phát','Tới 15 giây','Chương sau']) await expect(page.getByRole('button', { name: n })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Tua audio' })).toBeVisible() })
test('chương không có audio là 404', async ({ page }) => { const r = await page.goto('/truyen/hai-tac-bien-suong/nghe/1'); expect(r?.status()).toBe(404) })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.8 bằng thẻ `<audio preload="metadata">`; tự sang chương sau bằng `router.replace` và tự phát. Lưu vị trí nghe mỗi 10 giây và khi tạm dừng. Rời trang thì dừng.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(listen): màn nghe audio`.

### Task 14: Tủ truyện, Tôi, Thông báo, các trạng thái trang

**Files:**
- Create: `src/app/(site)/tu-truyen/page.tsx`, `toi/page.tsx`, `thong-bao/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `loading.tsx` cho `/`, `/kham-pha`, `/truyen/[slug]`, `src/components/common/{EmptyState,Skeleton}.tsx`, `tests/e2e/pages.spec.ts`

**Interfaces:**
- Consumes: `getLibrary`, `requireViewer`, `useTheme`, `setMockRole`.
- Produces: `<LibraryList items: LibraryItem[] tab: 'reading' | 'following' />` trong `src/components/library/LibraryList.tsx`; danh sách trống hiện "Chưa đọc truyện nào." / "Chưa theo dõi truyện nào.".

- [ ] **Step 1: Viết test e2e**

```ts
test('tủ truyện 2 tab có số, dòng không có nút', async ({ page }) => {
  await page.goto('/tu-truyen'); await expect(page.getByRole('tab', { name: /Đang đọc \(\d+\)/ })).toBeVisible()
  await expect(page.getByTestId('library-row').first().getByRole('button')).toHaveCount(0) })
test('đổi màu nhấn ở Tôi', async ({ page }) => { await page.goto('/toi'); await page.getByRole('button', { name: 'Xanh ngọc' }).click(); await expect(page.locator('html')).toHaveAttribute('data-accent', 'emerald') })
test('404 tiếng Việt', async ({ page }) => { const r = await page.goto('/truyen/khong-co-truyen-nay'); expect(r?.status()).toBe(404); await expect(page.getByText('Không tìm thấy trang')).toBeVisible() })
// tests/unit/components/library.test.tsx
it('tủ truyện trống', () => { render(<LibraryList items={[]} tab="following" />); expect(screen.getByText('Chưa theo dõi truyện nào.')).toBeInTheDocument() })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.10, 6.11, 6.14. Màn Tôi có khối "Đổi vai trò (chỉ bản dữ liệu giả)" khi `NEXT_PUBLIC_MOCK=1` để chủ dự án xem được khu tác giả và quản trị. Thông báo dùng dữ liệu giả, ghi nhãn P1.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pages): tủ truyện, tôi, thông báo, 404, lỗi, đang tải`.

### Task 15: Khu tác giả

**Files:**
- Create: `src/app/(site)/tac-gia/page.tsx`, `tac-gia/truyen/moi/page.tsx`, `tac-gia/truyen/[id]/page.tsx`, `tac-gia/truyen/[id]/sua/page.tsx`, `tac-gia/truyen/[id]/chuong/moi/page.tsx`, `tac-gia/chuong/[chapterId]/sua/page.tsx`, `src/components/author/{AuthorDashboard,StoryForm,ChapterForm,ChapterPreview,PageUploader,AudioField,QuotaBars}.tsx`, `src/lib/upload.ts`, `tests/unit/upload.test.ts`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Consumes: service tác giả (Task 4), route tác giả và `/uploads/presign` (Task 5), `requireViewer(next, 'author')`.
- Produces: `LIMITS = { cover: 2 * 1024 ** 2, page: 1024 ** 2, audio: 30 * 1024 ** 2 }`; `validateUpload(kind: UploadKind, contentType: string, sizeBytes: number, remainingQuotaBytes: number): { ok: true } | { ok: false; code: 'VALIDATION_ERROR' | 'QUOTA_EXCEEDED'; message: string }`. Hạn mức mặc định tác giả mới: ảnh 2 GB, audio 1 GB.

- [ ] **Step 1: Viết test**

```ts
it('audio 31MB bị từ chối', () => { expect(validateUpload('audio', 'audio/mpeg', 31 * 1024 ** 2, 1024 ** 3)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' }) })
it('vượt hạn mức', () => { expect(validateUpload('audio', 'audio/mpeg', 10 * 1024 ** 2, 5 * 1024 ** 2)).toMatchObject({ ok: false, code: 'QUOTA_EXCEEDED' }) })
it('ảnh trang phải là webp', () => { expect(validateUpload('page', 'image/png', 1000, 1e9).ok).toBe(false) })
test('đăng chương: soạn, xem trước, nút đăng', async ({ page }) => {
  await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi'); await page.getByLabel('Tên chương').fill('Gió nổi')
  await page.getByRole('button', { name: 'Xem trước' }).first().click(); await expect(page.getByText('Chương chưa được đăng')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible() })
test('thể loại tối đa 4', async ({ page }) => {
  await page.goto('/tac-gia/truyen/moi'); const chips = page.getByTestId('genre-chip')
  for (let i = 0; i < 5; i++) await chips.nth(i).click()
  await expect(page.locator('[data-testid=genre-chip][aria-pressed=true]')).toHaveCount(4) })
test('khung dung lượng có Ảnh và Audio', async ({ page }) => { await page.goto('/tac-gia'); await expect(page.getByText('Ảnh')).toBeVisible(); await expect(page.getByText('Audio')).toBeVisible() })
```

- [ ] **Step 2:** Chạy test (đặt cookie `mock_role=author`). Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.12. Bước chuyển WebP/MP3 trên trình duyệt chỉ dựng giao diện và gọi `validateUpload`; nén thật để giai đoạn backend (ghi `shortcut:` trong code). Sau khi presign thành công thì "tải lên" bằng `fetch(uploadUrl, { method: 'PUT' })` tới route giả.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(author): khu tác giả`.

### Task 16: Quản trị

**Files:**
- Create: `src/app/(site)/quan-tri/page.tsx`, `src/components/admin/{StorageUsage,UsersTable,DuplicatesTable}.tsx`, `tests/unit/admin.test.ts`, `tests/e2e/admin.spec.ts`

**Interfaces:**
- Consumes: `getAdminOverview`, `listUsers`, `listDuplicates`, `PATCH /admin/users/{id}`, `requireViewer(next, 'admin')`.
- Produces: `usageLevel(used: number, limit: number): 'ok' | 'warn'` (warn từ 90%).

- [ ] **Step 1: Viết test**

```ts
it('cảnh báo từ 90%', () => { expect(usageLevel(89, 100)).toBe('ok'); expect(usageLevel(90, 100)).toBe('warn') })
test('reader vào quản trị bị đưa về trang chủ', async ({ page }) => { await page.goto('/quan-tri'); await expect(page).toHaveURL('/') })
test('admin thấy 3 thanh dung lượng', async ({ page }) => { /* cookie admin */ await page.goto('/quan-tri'); await expect(page.getByText(/Cloudflare R2/)).toBeVisible(); await expect(page.getByText(/Database \(Neon\)/)).toBeVisible() })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Dựng theo spec 6.13. Bảng cuộn ngang trên app.
- [ ] **Step 4:** Chạy test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(admin): trang quản trị`.

### Task 17: SEO, kiểm tra cuối, bàn giao để duyệt

**Files:**
- Create: `src/app/sitemap.ts`, `src/app/robots.ts`, `tests/e2e/seo.spec.ts`
- Modify: `generateMetadata` ở trang chủ, Khám phá, trang truyện, trình đọc; `README.md`

**Interfaces:**
- Consumes: `SITE_URL`, `queryStories`, `getStory`.

- [ ] **Step 1: Viết test e2e**

```ts
test('trang truyện có title và canonical', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao'); await expect(page).toHaveTitle(/Kiếm Tâm Vấn Đạo/)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:3000/truyen/kiem-tam-van-dao') })
test('sitemap có truyện', async ({ request }) => { const t = await (await request.get('/sitemap.xml')).text(); expect(t).toContain('/truyen/kiem-tam-van-dao') })
test('trang cá nhân không cho index', async ({ page }) => { await page.goto('/tu-truyen'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/) })
```

- [ ] **Step 2:** Chạy test. Expected: FAIL.
- [ ] **Step 3:** Viết metadata (canonical lấy từ `SITE_URL`), sitemap (trang chủ, Khám phá, mọi trang truyện), robots (chặn `/api`, `/tac-gia`, `/quan-tri`, `/toi`, `/tu-truyen`). README: cách chạy (`pnpm i`, `node scripts/gen-mock-audio.mjs`, `pnpm dev`), cách đổi vai trò giả, danh sách đường dẫn để duyệt.
- [ ] **Step 4:** Chạy toàn bộ: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`. Expected: tất cả PASS.
- [ ] **Step 5:** So từng màn với bản mẫu ở 390px và 1280px, sáng và tối, 3 màu nhấn; ghi khác biệt còn lại vào README mục "Chênh lệch với bản mẫu".
- [ ] **Step 6:** Commit `feat(seo): metadata, sitemap, robots; docs: hướng dẫn duyệt`.
- [ ] **Step 7 (chủ dự án làm):** tạo repo GitHub và project Vercel (gói Hobby, biến `MOCK=1`, `NEXT_PUBLIC_MOCK=1`, `SITE_URL=https://<tên>.vercel.app`) để xem trên điện thoại thật. Builder không tự tạo tài khoản.
