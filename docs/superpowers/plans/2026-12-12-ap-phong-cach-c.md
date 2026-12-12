# Áp phong cách C "Mềm & Tươi" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa phong cách C (token màu, bóng, bo góc, chữ, chuyển động, thành phần dùng chung, các màn, phần tử Lucian) vào app Next.js, giống bản demo đã duyệt.

**Architecture:** Mọi giá trị nằm trong `src/app/globals.css` (biến theme + `@theme`). Primitive shadcn và `components/common/*` đổi một lần, các màn chỉ thay lớp viết tay bằng lớp token. Phần tử Lucian giữ CSS thường scope `.uNNN`, đặt cạnh component dùng nó.

**Tech Stack:** Next.js 16.5 (App Router), Tailwind v4 (`@theme`, `@utility`), shadcn/Radix, `@phosphor-icons/react`, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-truyen-phong-cach-c-design.md` (mục 6–9). Bản nhìn chuẩn: `docs/prototype/phong-cach-c.html`. Container và khoảng cách (spec mục 6.1, 6.2) đã xong ở commit `051aa6e`.

## Global Constraints

- Màu chỉ từ CSS variables; mỗi token khai báo ở `:root` và `[data-theme="dark"]`. Mã hex chỉ được ở `globals.css`, `src/components/reader/readerSettings.ts` và file CSS Lucian.
- Không còn `rounded-[…]`, `text-[Npx]` trong `src` (guard test ở Task 2 giữ luật này).
- Bo góc: sm 8 · md 12 · lg 14 · xl 16 · 2xl 20 · 3xl 24 px.
- Cỡ chữ chỉ thuộc thang 11 · 12 · 13 · 14 · 16 · 18 · 20 · 24 · 28 px.
- Khoảng cách giữa khối chỉ 4 · 8 · 12 · 16 · 24 · 32 · 48 px; mọi màn nằm trong `container-page`, không khối nào tự đặt lề trang.
- Vùng chạm ≥ 44px trên màn cảm ứng (test `tests/unit/touch-targets.test.ts`); nút icon có `aria-label`; không bỏ focus.
- Icon chỉ `@phosphor-icons/react`. Comment trong code tiếng Anh, chữ giao diện tiếng Việt.
- Test e2e là hợp đồng: đỏ thì sửa component. Không đổi nền đọc trình đọc.
- Phần tử Lucian: lấy mã bằng `node ~/.claude/skills/lucian-uxui/scripts/lucian-uxui.mjs get <id>`, port theo `~/.claude/skills/lucian-uxui/references/porting.md`, giữ dòng giấy phép MIT ở đầu file.
- Mỗi task một commit (Conventional Commits, tiêu đề tiếng Việt, thân ghi lý do và phần cố ý chưa làm), push `develop` sau mỗi task. Chỉ `git add` file của task; `src/app/favicon.ico` và `src/app/icon.svg` thuộc phiên khác.
- Kiểm tra cuối mỗi task: `pnpm lint && pnpm typecheck && pnpm test`; cuối Task 4, 6, 10 thêm `pnpm build && pnpm e2e`.

## Review Focus

1. Chế độ tối: bóng tắt, nên thẻ và ô nhập phải có viền `--bd` để không chìm vào nền. Kiểm bằng ảnh chụp tối ở Task 2 và Task 10.
2. Màn 375px: toast Lucian rộng cố định 340px phải vừa màn, không tạo cuộn ngang (e2e ở Task 7).
3. Giảm chuyển động: toast vẫn hiện và tự đóng, khung xương không quét sáng (unit test ở Task 7, Task 8).
4. Đổi sáng/tối hoặc màu nhấn khi toast đang mở: toast đổi màu theo, vì chỉ dùng token (kiểm tay ở Task 7).
5. Thể loại mới thêm trong DB ngoài 13 slug: vẫn ra một tông ổn định (unit test ở Task 1).

---

### Task 1: Token nền móng và tông thể loại

**Files:**
- Modify: `src/app/globals.css`
- Create: `src/lib/genre-tone.ts`
- Test: `tests/unit/genre-tone.test.ts`
- Modify: `src/components/story/GenreTags.tsx`
- Modify: `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (spec C mục 7)

**Interfaces:**
- Produces: `genreTone(slug: string): 1 | 2 | 3 | 4 | 5 | 6` và `GENRE_TONE_CLASS: Record<1|2|3|4|5|6, string>` (giá trị `'bg-g1 text-g1-fg'` … `'bg-g6 text-g6-fg'`).
- Produces (lớp Tailwind): `bg-g1…g6`, `text-g1-fg…g6-fg`, `shadow-1`, `shadow-2`, `shadow-3`, `shadow-btn`, `ease-soft`, `ease-spring`, `text-2xs` (11px), `text-body` (13px), `text-3xl` (28px), thang `rounded-*` mới.
- Produces (biến CSS): `--sh-1`, `--sh-2`, `--sh-3`, `--sh-btn`, `--ease-soft`, `--ease-spring`, toàn bộ `--ux-*` theo spec 6.9.

- [ ] **Step 1: Viết test thất bại** `tests/unit/genre-tone.test.ts`

```ts
import { genreTone } from '@/lib/genre-tone'
import { slugify } from '@/lib/text'

const FIXED: [string, number][] = [['Tiên hiệp', 1], ['Huyền huyễn', 6], ['Kiếm hiệp', 5], ['Ngôn tình', 2], ['Đô thị', 5], ['Học đường', 4],
  ['Hành động', 3], ['Phiêu lưu', 4], ['Kỳ ảo', 6], ['Kinh dị', 3], ['Trinh thám', 6], ['Hài hước', 4], ['Đời thường', 1]]

it.each(FIXED)('%s ra tông %i', (name, tone) => expect(genreTone(slugify(name))).toBe(tone))
it('slug lạ ra tông 1–6 và luôn như nhau', () => {
  const t = genreTone('vo-hiep-moi')
  expect(t).toBeGreaterThanOrEqual(1); expect(t).toBeLessThanOrEqual(6)
  expect(genreTone('vo-hiep-moi')).toBe(t)
})
```

- [ ] **Step 2: Chạy** `pnpm vitest run tests/unit/genre-tone.test.ts` — Expected: FAIL, không tìm thấy module.
- [ ] **Step 3: Viết `src/lib/genre-tone.ts`**: bảng cố định 13 slug ở trên; slug khác dùng tổng mã ký tự của slug, chia dư 6, cộng 1.
- [ ] **Step 4: Chạy lại test** — Expected: PASS.
- [ ] **Step 5: Sửa `globals.css`** theo spec 6.3–6.6, 6.9:
  - Màu: `--bg`, `--sf`, `--sf2`, `--bd` theo bảng 6.3 (sáng và tối). Biến shadcn: `--card`, `--popover` → `var(--sf)`; `--secondary`, `--muted` → `var(--sf2)`; `--sidebar` → `var(--sf)`.
  - `--g{1..6}-bg`, `--g{1..6}-fg` sáng/tối; trong `@theme inline`: `--color-g{n}: var(--g{n}-bg)`, `--color-g{n}-fg: var(--g{n}-fg)`.
  - `--sh-1/2/3` sáng/tối theo bảng 6.3; `--sh-btn: 0 6px 14px -6px color-mix(in oklch, var(--acb) 70%, transparent)` (tối: `none`); `@theme inline`: `--shadow-1: var(--sh-1)` … `--shadow-btn: var(--sh-btn)`.
  - Bo góc: thay các `--radius-*` dạng `calc` bằng giá trị cố định ở Global Constraints. Xóa `--radius-4xl` nếu `grep rounded-4xl src` rỗng.
  - Chữ: `--text-2xs: 0.6875rem`, `--text-body: 0.8125rem`, `--text-3xl: 1.75rem`, mỗi cái kèm `--line-height` hợp lý.
  - Chuyển động: `--ease-soft: cubic-bezier(.2,.8,.2,1)`, `--ease-spring: cubic-bezier(.34,1.45,.64,1)` trong `@theme`.
  - Lucian: khối `--ux-*` map theo spec 6.9 (cả `--ux-mint: var(--g1-fg)`, `--ux-shadow`, `--ux-shadow-strong` sáng `rgb(30 34 90 / .14)`/`.3`, tối `rgb(0 0 0 / .45)`/`.72`), rồi luật nền `.ux` lấy bằng lệnh `tokens` của skill, cộng `.ux{font-family:inherit}`.
- [ ] **Step 6: `GenreTags`** dùng `GENRE_TONE_CLASS[genreTone(g.slug)]`, `rounded-full`, chữ 12/600 (spec 6.7).
- [ ] **Step 7: Sửa spec nền tảng** theo spec C mục 7 (6.1 bảng màu và luật màu nhấn, 6.3 banner có thẻ tên, 6.14 trạng thái đã có thiết kế).
- [ ] **Step 8: Kiểm** `pnpm lint && pnpm typecheck && pnpm test` — Expected: xanh.
- [ ] **Step 9: Commit** `feat(theme): token phong cách C và màu theo thể loại`

### Task 2: Thành phần dùng chung và guard style

**Files:**
- Test: `tests/unit/style-guard.test.ts`
- Modify: `src/components/ui/{button,input,textarea,tabs,sheet,dialog,popover,tooltip,slider}.tsx`
- Modify: `src/components/common/{Chip,Segmented,Skeleton,EmptyState,BottomSheet}.tsx`
- Modify: `src/components/story/{Cover,StoryCard,StoryGridItem,StoryListItem}.tsx`
- Modify: mọi file trong `src` còn `text-[Npx]` hoặc `rounded-[` (thay máy móc theo bảng ở Step 4)

**Interfaces:**
- Consumes: lớp token của Task 1.
- Produces: `Button` size `default` (44px, web 40px, coarse 44), `sm` (web 36px), `xs` (web 28px), `lg` (48px), `icon` (44/36/44). `TabsList` có `variant="segmented"`. Hằng `BTN = 'min-h-11 md:min-h-8 …'` ở các file gọi bị xóa vì Button đã tự đủ 44px.

- [ ] **Step 1: Viết test thất bại** `tests/unit/style-guard.test.ts`: duyệt `src/**/*.{ts,tsx}`, báo lỗi nếu có `/rounded-\[/`, `/text-\[\d+(\.\d+)?px\]/`, hoặc `/#[0-9a-fA-F]{6}\b/` (trừ `src/components/reader/readerSettings.ts`). Kỳ vọng danh sách lỗi `toEqual([])`.
- [ ] **Step 2: Chạy** `pnpm vitest run tests/unit/style-guard.test.ts` — Expected: FAIL, khoảng 110 vị trí.
- [ ] **Step 3: Chỉnh primitive** theo spec 6.7 (giá trị lấy từ spec, nhìn đối chiếu demo):
  - `button.tsx`: chữ 700, `rounded-lg`; `default` nền `--acb` + `shadow-btn`; `secondary` nền `bg-acs text-ac`; `outline` nền `bg-sf` viền `border-bd`; bấm co `active:scale-[.97]` theo `ease-spring` (tắt khi `motion-reduce`). Kích cỡ như Interfaces, mỗi cỡ nhỏ có `md:pointer-coarse:` 44px.
  - `input.tsx`, `textarea.tsx`: cao 44 (`md:h-10 md:pointer-coarse:h-11`), `bg-sf shadow-1`, tối `border-bd`, focus viền 2px `--ac`.
  - `tabs.tsx`: thêm biến thể `segmented`: rãnh `bg-sf2 rounded-lg p-1`, trigger đang chọn `bg-sf rounded-md shadow-1 font-bold`, cao 44 (`md:` 36 + coarse 44).
  - `sheet`, `dialog`, `popover`: nền `bg-sf`, `shadow-3`; sheet đáy `rounded-t-3xl`, dialog `rounded-3xl`, popover `rounded-2xl`; tối thêm `border-bd`.
  - `Chip`: chưa chọn `bg-sf shadow-1 text-mu`, đã chọn `bg-acs text-ac` (bỏ `bg-acb text-white`).
  - `Segmented`: như trigger `segmented` của tabs.
  - `Skeleton`: `bg-sf2` (quét sáng để Task 8).
  - `EmptyState`: icon trên ô 56px `rounded-2xl bg-acs text-ac`, tiêu đề 16/700, mô tả `text-mu`.
  - `Cover`: `rounded-xl shadow-2 bg-sf2`, hover web nâng 2px (`motion-reduce` tắt). `StoryCard`/`StoryGridItem`: tên `text-body font-bold`, dòng phụ `text-xs text-mu`.
- [ ] **Step 4: Thay máy móc** các giá trị còn lại: `text-[10px]`, `text-[11px]` → `text-2xs`; `text-[11.5px]` → `text-xs`; `text-[12.5px]`, `text-[13px]` → `text-body`; `text-[14px]` → `text-sm`; `text-[15px]` → `text-base`; `text-[17px]` → `text-lg`; `text-[22px]` → `text-xl`; `rounded-[10px]` → `rounded-lg` (bìa → `rounded-xl`); `rounded-[4px]`, `rounded-[5px]` → `rounded-sm`; `rounded-[2px]` (tooltip) → `rounded-xs`. Xóa các hằng `BTN` và lớp `min-h-11 md:min-h-8 md:pointer-coarse:min-h-11` truyền vào `Button`.
- [ ] **Step 5: Chạy** `pnpm test` — Expected: guard PASS. Nếu test cũ kiểm `className` chứa `min-h-11` (`admin.test.tsx:107`, `explore-view.test.tsx:147`, `shell.test.tsx:143,146`) đỏ vì lớp chuyển vào Button, đổi assertion sang kiểm lớp `h-11` hoặc `size-11` mà Button giờ sinh ra. Đây là test đơn vị về chi tiết lớp, không phải test e2e.
- [ ] **Step 6: Chụp màn** trang chủ, khám phá, trang truyện ở 390px và 1280px, sáng và tối; so với demo. Không có khối nổi nào chìm vào nền ở chế độ tối.
- [ ] **Step 7: Kiểm** `pnpm lint && pnpm typecheck && pnpm test`.
- [ ] **Step 8: Commit** `style(ui): thành phần dùng chung theo phong cách C`

### Task 3: Khung chung, trang chủ, khám phá

**Files:** `src/components/shell/{Header,BottomNav,Footer,MegaMenu}.tsx`, `src/components/story/{HeroCarousel,SectionHeader,Rail}.tsx`, `src/components/home/{QuickLinks,RecentComments,GenreSheet}.tsx`, `src/app/(site)/page.tsx`, `src/components/explore/{ExploreView,ActiveChips,ListMenuSheet}.tsx`

**Interfaces:** Consumes Task 1–2. Produces nothing new.

- [ ] **Step 1:** Header nền `bg-sf`, mục đang chọn `bg-acs text-ac rounded-full`; nút icon header hover `bg-sf2`. BottomNav nền `bg-sf`, mục đang chọn icon `weight="fill"` màu `text-ac`. Footer nền `bg-sf2`. MegaMenu như popover (`bg-sf rounded-2xl shadow-3`).
- [ ] **Step 2:** Banner `rounded-3xl shadow-3`, thêm thẻ nổi góc dưới trái `bg-sf rounded-2xl shadow-1` ghi "thể loại · N chương" và tên truyện (spec 6.8). Tiêu đề phần 18/800 (web 20). Ô lối tắt: icon trong ô 44px `rounded-xl bg-acs text-ac`. Thẻ bình luận mới: `bg-sf rounded-2xl shadow-3` (tối `border-bd`).
- [ ] **Step 3:** Khám phá: ô tìm `bg-sf shadow-1 rounded-lg`; dạng danh sách mỗi dòng là thẻ `bg-sf rounded-2xl p-3 shadow-3`, bìa 96px `rounded-md`.
- [ ] **Step 4:** Chạy `pnpm e2e tests/e2e/home.spec.ts tests/e2e/explore.spec.ts tests/e2e/layout.spec.ts` (cần `pnpm build` trước) — Expected: xanh. Chụp so với demo.
- [ ] **Step 5: Commit** `style(home): khung chung, trang chủ, khám phá theo phong cách C`

### Task 4: Trang truyện, bình luận, tủ truyện, tôi, đăng nhập

**Files:** `src/components/story-page/{StoryHeader,StoryView,InfoTab,ChapterTab,StoryActionBar,Pager}.tsx`, `src/components/comments/{CommentList,CommentComposer}.tsx`, `src/components/library/{LibraryTabs,LibraryList}.tsx`, `src/app/(site)/toi/page.tsx`, `src/components/me/{ThemePanel,RoleSwitcher}.tsx`, `src/components/auth/{AuthShell,AuthForm,ForgotForm}.tsx`

- [ ] **Step 1:** Trang truyện: tên truyện 20/800 (web 28); 3 ô số liệu là thẻ; nút chính `size="lg"`, Theo dõi `secondary`; tab Thông tin/Chương dùng `TabsList variant="segmented"`; danh sách chương trong một thẻ, dòng ngăn `border-bd`; thanh đáy app `bg-sf`.
- [ ] **Step 2:** Bình luận: ô viết dính đáy `bg-sf`, ô nhập `rounded-lg`. Tủ truyện: tab `segmented`, mỗi dòng là thẻ có thanh tiến độ (`bg-sf2`, phần đã đi `bg-ac`, cao 4px). Tôi: khung Giao diện là thẻ, danh sách mục trong một thẻ ngăn bằng viền.
- [ ] **Step 3:** Đăng nhập, đăng ký, quên mật khẩu: thẻ `bg-sf rounded-3xl shadow-3 p-6` giữa màn trên `bg-bg`; nút Google `outline`, nút gửi `size="lg"`.
- [ ] **Step 4:** `pnpm build && pnpm e2e` — Expected: xanh toàn bộ (tab vẫn là role `tab`, chỉ đổi kiểu).
- [ ] **Step 5: Commit** `style(story): trang truyện, bình luận, tủ truyện, tôi, đăng nhập theo phong cách C`

### Task 5: Trình đọc chữ, trình đọc tranh, nghe

**Files:** `src/components/reader/{BottomTools,ToolRail,ReaderShell,TocPanel,TextSettingsPanel,ComicSettingsPanel,ChapterEndNav}.tsx`, `src/components/listen/{AudioPlayer,ListenToc}.tsx`, `src/components/ui/slider.tsx`

- [ ] **Step 1:** Nền đọc giữ nguyên (`readerSettings.ts` không đổi). App: thanh dưới thành thanh nổi cách mép 16px, `rounded-2xl shadow-3`, nền theo màu khối của nền đọc đang chọn (giữ cách tô hiện có, chỉ đổi hình). Web: nút tròn ở mép phải giữ; khung nổi (mục lục, cài đặt) `rounded-2xl`. Không thêm chuyển động trang trí.
- [ ] **Step 2:** Nghe: bìa lớn `rounded-2xl shadow-2`; nút phát tròn `bg-acb text-white shadow-btn`; thanh tua rãnh `bg-sf2`, núm `bg-ac`; tốc độ và hẹn giờ là `Chip`.
- [ ] **Step 3:** `pnpm vitest run tests/unit/reader-panel.test.tsx tests/unit/reader-panels.test.tsx tests/unit/listen-player.test.tsx` — Expected: PASS.
- [ ] **Step 4: Commit** `style(reader): trình đọc và màn nghe theo phong cách C`

### Task 6: Khu tác giả, quản trị

**Files:** `src/components/author/*.tsx`, `src/app/(site)/tac-gia/**/page.tsx`, `src/components/admin/*.tsx`, `src/app/(site)/quan-tri/page.tsx`

- [ ] **Step 1:** Ô số liệu và khung là thẻ (`bg-sf rounded-2xl shadow-3`, tối `border-bd`); tiêu đề màn 20/800 (web 24). Bảng nằm trong thẻ, hàng tiêu đề `bg-sf2`. Thanh dung lượng cao 6px, sang `bg-destructive` khi > 90% (giữ logic hiện có). Vùng kéo thả ảnh: viền nét đứt, `rounded-2xl`.
- [ ] **Step 2:** `pnpm build && pnpm e2e` — Expected: xanh toàn bộ.
- [ ] **Step 3: Commit** `style(author): khu tác giả và quản trị theo phong cách C`

### Task 7: Toast (Lucian #435)

**Files:**
- Create: `src/components/common/Toast.tsx`, `src/components/common/toast.css`
- Modify: `src/app/layout.tsx` (bọc `ToastProvider` trong `ThemeProvider`)
- Modify: `src/components/story-page/use-follow.ts`, `src/components/comments/{CommentComposer,CommentList}.tsx`, `src/components/author/{StoryForm,ChapterForm}.tsx`
- Test: `tests/unit/components/toast.test.tsx`; thêm một test vào `tests/e2e/story.spec.ts`

**Interfaces:**
- Produces: `ToastProvider({ children }: { children: ReactNode })`, `useToast(): (message: string) => void`.

- [ ] **Step 1: Viết test thất bại** `toast.test.tsx` (fake timers):
  - gọi `toast('Đã theo dõi truyện')` → `getByRole('status')` có chữ đó;
  - sau 4500ms toast biến mất;
  - gọi 4 lần → chỉ còn 3 toast trong DOM;
  - bấm nút `Đóng` → toast biến mất;
  - `matchMedia('(prefers-reduced-motion: reduce)')` trả `matches: true` → toast vẫn hiện và vẫn tự đóng.
- [ ] **Step 2: Chạy** — Expected: FAIL.
- [ ] **Step 3: Port #435** theo porting.md: CSS vào `toast.css` nguyên giá trị, scope `.u435`; script thành hook/effect có cleanup. Bỏ nút "Save" và nút Hoàn tác (không nơi nào cần, ghi trong thân commit). Vùng toast: app ở đáy phía trên BottomNav, web góc dưới phải; bề rộng `min(340px, 100vw - 32px)`. Chữ: "Đóng", vùng `aria-label="Thông báo"`.
- [ ] **Step 4: Chạy test** — Expected: PASS.
- [ ] **Step 5: Gắn toast** (chữ không được trùng chữ đang có trên trang mà e2e tìm; `grep` `tests/e2e` trước): theo dõi "Đã theo dõi truyện" / bỏ "Đã bỏ theo dõi truyện"; đăng bình luận "Đã đăng bình luận"; báo cáo "Đã gửi báo cáo"; lưu truyện "Đã lưu truyện"; đăng/cập nhật chương "Đã đăng chương" / "Đã cập nhật chương"; lỗi API ở các chỗ trên "Không thực hiện được. Thử lại sau." Dòng `role="status"` hiện có giữ nguyên.
- [ ] **Step 6: E2E** trong `story.spec.ts`: ở project `app` (390px), người đọc bấm Theo dõi → thấy toast "Đã theo dõi truyện", và `document.documentElement.scrollWidth <= 390`.
- [ ] **Step 7:** Kiểm tay: đổi sáng/tối và màu nhấn khi toast đang mở.
- [ ] **Step 8: Commit** `feat(ui): toast thông báo theo Lucian #435`

### Task 8: Khung xương (#439) và tìm không có kết quả (#092)

**Files:**
- Modify: `src/components/common/Skeleton.tsx`; Create: `src/components/common/skeleton.css`
- Modify: `src/app/(site)/truyen/[slug]/loading.tsx`, `src/components/explore/ExploreView.tsx`
- Create: `src/components/explore/EmptySearch.tsx`, `src/components/explore/empty-search.css`
- Test: `tests/unit/components/explore-view.test.tsx` (thêm case)

**Interfaces:**
- Consumes: `activeFilters(q: StoryQuery, genres: Genre[]): ActiveFilter[]` (`ActiveChips.tsx`), `toSearchParams(q: StoryQuery): URLSearchParams` (`src/lib/story-query.ts`), `apiFetch`.
- Produces: `StoryCardSkeleton`, `StoryRowSkeleton`, `CommentSkeleton` từ `common/Skeleton.tsx`; `EmptySearch({ query, genres, onChange }: { query: StoryQuery; genres: Genre[]; onChange: (q: StoryQuery) => void })`.

- [ ] **Step 1: Viết test thất bại**: ExploreView khi kết quả rỗng với 2 bộ lọc đang bật gọi `/api/v1/stories?…&pageSize=1` đúng 2 lần, hiện 2 nút gợi ý dạng "Bỏ <nhãn bộ lọc> · <total> truyện"; bấm một nút thì gọi `onChange` với `clear(q)`. Kết quả không rỗng thì không gọi đếm.
- [ ] **Step 2: Chạy** — Expected: FAIL.
- [ ] **Step 3:** `get 092`, port vào `EmptySearch` với số đếm thật (spec 6.9). Câu "Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện." giữ nguyên làm tiêu đề.
- [ ] **Step 4:** `get 439`, lấy phần quét sáng của "bone" vào `skeleton.css` (scope `.u439`); `Skeleton` dùng nó, `motion-reduce` tắt quét. Ba khung xương theo hình thẻ truyện, dòng truyện, thẻ bình luận; dùng ở `loading.tsx` trang truyện và khi Khám phá tải thêm.
- [ ] **Step 5: Chạy** `pnpm test` — Expected: PASS.
- [ ] **Step 6: Commit** `feat(explore): khung xương và gợi ý bỏ bộ lọc khi không có kết quả`

### Task 9: Lỗi (#090) và 404 (#089)

**Files:** `src/app/error.tsx`, `src/app/not-found.tsx`, Create: `src/components/common/{ErrorWidget,NotFoundSuggest}.tsx` và CSS đi kèm. Test: `tests/unit/components/error-page.test.tsx` (giữ xanh), thêm `tests/unit/components/not-found.test.tsx`.

**Interfaces:**
- Produces: `NotFoundSuggest()` (client): đọc `usePathname()`, lấy đoạn cuối làm từ khóa, gọi `/api/v1/stories?q=<từ khóa>&pageSize=3`, hiện tối đa 3 link `/truyen/<slug>`.

- [ ] **Step 1: Viết test thất bại** `not-found.test.tsx`: pathname `/truyen/kiem-tam-van-dao-x` → fetch có `q=kiem tam van dao x` (dấu `-` thành khoảng trắng), hiện link tới truyện trả về; API lỗi → vẫn hiện "Không tìm thấy trang" và link về trang chủ.
- [ ] **Step 2: Chạy** — Expected: FAIL.
- [ ] **Step 3:** `get 089`, `get 090`; port. 404 giữ chữ "Không tìm thấy trang" (e2e `pages.spec.ts:24`). Trang lỗi giữ nút "Thử lại" gọi `retry()`.
- [ ] **Step 4: Chạy** `pnpm test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): trang lỗi và 404 có gợi ý theo Lucian #090, #089`

### Task 10: Nút đăng chương (#438) và kiểm tra cuối

**Files:** `src/components/author/ChapterForm.tsx`, Create: `src/components/author/PublishButton.tsx`, `src/components/author/publish-button.css`. Test: `tests/unit/components/author.test.tsx` (thêm case). Modify: spec C mục 10.

**Interfaces:**
- Produces: `PublishButton({ label, busy, done, onClick }: { label: string; busy: boolean; done: boolean; onClick: () => void })`, giữ `type="button"`, `aria-busy` khi bận.

- [ ] **Step 1: Viết test thất bại**: bấm "Đăng chương" → nút có `aria-busy="true"` trong lúc gửi; gửi xong → vùng `role="status"` báo "Đã đăng"; lỗi → không còn bận, lỗi hiện như cũ.
- [ ] **Step 2: Chạy** — Expected: FAIL.
- [ ] **Step 3:** `get 438`, port; trạng thái lấy từ `busy` của ChapterForm, không tự hẹn giờ giả.
- [ ] **Step 4: Chạy** `pnpm test` — Expected: PASS.
- [ ] **Step 5: Kiểm cuối:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e` xanh. Chụp 375px và 1280px, sáng/tối, 3 màu nhấn, bật giảm chuyển động; so với demo. Spec C mục 10 ghi demo là nguồn tham chiếu hình ảnh.
- [ ] **Step 6: Commit** `feat(author): nút đăng chương theo Lucian #438`
