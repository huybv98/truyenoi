# Lật trang, zoom và đọc phải sang trái cho truyện tranh — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trình đọc tranh có thêm kiểu đọc Lật trang (mỗi lần một ảnh vừa màn hình, chạm/vuốt/phím để chuyển, thanh trượt chọn trang, nối chương trước/sau), hướng đọc Phải → trái, và zoom (chụm hai ngón, chạm đúp, Ctrl + con lăn) chỉ trong kiểu Lật trang. Cuộn dọc giữ nguyên.

**Architecture:** `ComicSettings` thêm `mode: 'scroll' | 'page'` và `direction: 'ltr' | 'rtl'` (cùng object, để đồng bộ tài khoản sau này dùng lại). `ComicReader` khi `mode === 'page'` trả về `ComicPager` (file mới) thay cho danh sách cuộn; `ComicPager` tự dựng `ReaderShell` để giữ số trang trong state của mình. Cử chỉ (chạm, vuốt, chụm, kéo, chạm đúp, Ctrl + con lăn) nằm trong hook `usePageGestures` (Pointer Events + CSS transform, không thư viện). `ReaderShell` nhận thêm `footer` (thanh trượt) và cho `children` là hàm nhận `toggleBars`: khi đó vỏ không tự bắt chạm đúp (trang lật tự xử lý chạm).

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4 + `tw-animate-css`, shadcn `Slider` (Radix), Vitest (jsdom), Playwright (`app` 390px, `web` 1280px).

**Spec:** `docs/superpowers/specs/2026-12-13-doc-tranh-lat-trang-design.md`

## Quyết định của builder (spec để ngỏ hoặc chưa nói)

1. **Chia file:** `src/components/reader/ComicPager.tsx` (giao diện, phím, sang chương), `src/components/reader/usePageGestures.ts` (cử chỉ và phép tính zoom thuần `zoomAt`, `clampPan`). Không file nào quá 500 dòng.
2. **Cài đặt:** mặc định `mode: 'scroll'`, `direction: 'ltr'`; `parseComicSettings` đọc từng trường, giá trị lạ về mặc định. Bảng cài đặt: "Kiểu đọc" bỏ "Sắp có"; "Hướng đọc" (Trái → phải / Phải → trái) chỉ hiện khi Lật trang; "Khoảng cách" và "Khung ảnh" ẩn khi Lật trang (không có tác dụng ở kiểu này).
3. **Sang chương:** qua trang cuối → `router.push` sang chương sau (như nút "Chương sau" trên web, trang đọc mount lại theo `key`); lùi khỏi trang đầu → chương trước, mở ở trang cuối. Dấu "mở ở trang cuối" là một biến module trong `ComicPager.tsx` (đặt ngay trước `router.push`), không ghi lên URL: App Router đổi URL sau khi render cây mới nên hash chưa đọc được lúc khởi tạo state; tải lại trang thì mở trang 1 là chấp nhận được. Chương cuối cùng: lật tiếp hiện "Bạn đã đọc tới chương mới nhất" (`role="status"`).
4. **Đổi sang Lật trang giữa chừng trên app** (đã cuộn nối sang chương khác): mở chương đang hiện trên màn, chuỗi chương nối tiếp tắt khi ở Lật trang. Tiến độ đọc vẫn gửi số chương như cuộn dọc (`useReadProgress`).
5. **Hiệu ứng:** trượt ngắn 150ms + mờ dần (`motion-safe:animate-in … slide-in-from-left/right`) từ phía trang mới đi vào; `prefers-reduced-motion` thì không có hiệu ứng (tiền tố `motion-safe:`).
6. **Chạm:** chia ba theo chiều ngang: một phần ba trái/phải lật trang, giữa bật/tắt thanh công cụ. Từ Task 3 (có chạm đúp phóng to), chạm đơn chờ 250ms để phân biệt với chạm đúp. Chạm hai bên vẫn lật khi đang phóng (chỉ vuốt bị khóa, theo spec).
7. **Vuốt:** ngang ≥ 50px và lớn hơn quãng dọc; kéo chuột trên web cũng tính.
8. **Phím:** nghe trên `window`. ← → theo hướng đọc (RTL: ← là trang sau), PageDown/Space trang sau, PageUp/Shift+Space trang trước. Bỏ qua khi có Ctrl/Alt/Meta, khi sự kiện đã `preventDefault` (thanh trượt Radix), khi focus trong ô nhập, thanh trượt hay hộp thoại; Space bỏ qua trên nút và liên kết.
9. **Zoom:** 1–4×; chạm đúp phóng 2× tại điểm chạm, chạm đúp lần nữa về 1×; Ctrl + con lăn (cả chụm trên touchpad) phóng tại con trỏ, nghe bằng listener `passive: false` để chặn zoom trình duyệt; kéo khi đang phóng thì dời ảnh, giới hạn trong khung. `touch-action: none` chỉ đặt trên khung lật trang, nên Cuộn dọc vẫn zoom được bằng trình duyệt.
10. **Tải trước:** 2 trang kế tiếp bằng `<img hidden>` (không dùng `rel=preload` để tránh cảnh báo "preloaded but not used" khi người đọc dừng lâu); chương sau dùng lại `prefetchOnce` khi tới trang áp chót, gắn `<link rel=prefetch as=image>` 3 ảnh đầu như cuộn dọc. Ở Lật trang `useNextPrefetch` của danh sách cuộn nhận `quality: 'save'` để tắt và gắn lại observer khi quay về Cuộn dọc.
11. **Thanh trượt và số trang:** app: thanh trượt nằm trong thanh dưới nổi, trên hàng công cụ; dòng tiến độ là "Trang i / N · Chương c/t". Web: thanh dưới cố định cuối màn (chữ tiến độ + thanh trượt). Thanh trượt theo hướng đọc (`dir="rtl"`), ẩn khi chương chỉ có 1 trang.
12. **Gợi ý lần đầu (app):** ở Lật trang hiện "Chạm hai bên để lật trang, chạm giữa để mở menu", lưu khóa riêng `truyen-reader-hint-page` (người đã thấy gợi ý chạm đúp của cuộn dọc vẫn được thấy gợi ý mới).
13. **Trình đọc màn hình:** nút "Trang trước"/"Trang sau" `sr-only`, hiện ra khi được focus, cao 44px; vùng `aria-live="polite"` đọc "Trang i / N".
14. **TOC nhảy về đúng chương đang đọc:** Lật trang về trang 1 (đếm lại `key`).
15. Tải lại trang ở Lật trang: một khung hình đầu vẫn là danh sách cuộn trước khi đọc được cài đặt đã lưu (như các cài đặt tranh khác hiện nay). Chấp nhận.

## Global Constraints

- Không đổi API. Không thêm dependency.
- Chữ giao diện tiếng Việt; comment code tiếng Anh, chỉ giải thích lý do.
- Icon chỉ `@phosphor-icons/react`; màu chỉ từ token theme (gợi ý và thông báo nổi dùng lại kiểu `bg-black/70 text-white` có sẵn của gợi ý chạm đúp); vùng chạm ≥ 44px; nút icon có `aria-label`; không bỏ focus-visible.
- Cuộn dọc và test e2e của nó giữ nguyên. Test đổi theo spec: `reader-comic.spec.ts` "lật trang bị khóa (P1)" và unit "Lật trang bị khóa" (spec bỏ "Sắp có"); `reader.test.ts` "falls back per field" thêm hai trường mặc định vào kết quả mong đợi.
- Mỗi task một commit, Conventional Commits, tiêu đề tiếng Việt như ghi trong task, thân ghi lý do và phần cố ý chưa làm; không `--no-verify`.

## Review Focus

1. Cuộn dọc không đổi: `ReaderShell` chỉ khác hành vi khi `children` là hàm; `useChapterChain` chỉ tắt khi Lật trang.
2. Phím không nhân đôi: mũi tên trên thanh trượt Radix (đã `preventDefault`) không lật thêm trang; phím trong hộp thoại cài đặt không lật trang.
3. Hướng RTL đảo cả chạm, vuốt, mũi tên và thanh trượt, nhưng không đảo PageUp/PageDown/Space.
4. Zoom: đổi trang về 1×; khi > 1× vuốt không lật trang; phép tính giữ điểm dưới ngón tay/con trỏ đứng yên (`zoomAt`) và không cho kéo ảnh ra ngoài khung (`clampPan`) → unit test.

---

### Task 1: Kiểu đọc và hướng đọc trong cài đặt truyện tranh

**Files:**
- Modify: `src/components/reader/readerSettings.ts`
- Test: `tests/unit/reader.test.ts`

**Interfaces:** `ComicSettings.mode: 'scroll' | 'page'`, `ComicSettings.direction: 'ltr' | 'rtl'`.

- [ ] Step 1: Test thất bại: mặc định `scroll`/`ltr`; đọc được `page`/`rtl`; giá trị lạ (`"mode":"x"`, `"direction":1`) về mặc định; test "falls back per field" thêm hai trường mặc định.
- [ ] Step 2: `pnpm vitest run tests/unit/reader.test.ts` → đỏ.
- [ ] Step 3: Cài đặt. Step 4: chạy lại → xanh.
- [ ] Step 5: Commit `feat(reader): thêm kiểu đọc và hướng đọc vào cài đặt truyện tranh`.

### Task 2: Trình đọc lật trang

**Files:**
- Create: `src/components/reader/ComicPager.tsx`, `src/components/reader/usePageGestures.ts`
- Modify: `src/components/reader/ComicReader.tsx`, `src/components/reader/ComicSettingsPanel.tsx`, `src/components/reader/ReaderShell.tsx`
- Test: `tests/unit/reader-pager.test.tsx` (mới), `tests/unit/reader-panels.test.tsx`, `tests/e2e/reader-comic.spec.ts`

**Interfaces:** `pageStep(key, shift, rtl): -1 | 0 | 1` (export từ `ComicPager.tsx`); `usePageGestures(ref, { onTap(fraction), onSwipe(dx) })`; `ReaderShell` thêm `footer?: ReactNode`, `children: ReactNode | ((toggleBars: () => void) => ReactNode)`.

- [ ] Step 1: Unit thất bại: `pageStep` (LTR, RTL, PageUp/PageDown/Space/Shift+Space, phím khác → 0); `ComicPager` (ArrowRight sang "Trang 2 / N"; RTL thì ArrowLeft sang trang sau; trang cuối + trang sau gọi `router.push` chương sau; trang đầu + trang trước gọi `router.push` chương trước và lần mount kế tiếp của chương đó mở ở trang cuối; chương cuối hiện "Bạn đã đọc tới chương mới nhất"; phím trong ô nhập không lật); `ComicSettingsPanel` (Lật trang bấm được và gửi `{ mode: 'page' }`; ở Lật trang có "Hướng đọc", không có "Khoảng cách").
- [ ] Step 2: E2E thất bại (thay test "lật trang bị khóa (P1)"):
  - web `'lật trang: phím, hướng phải sang trái, nhớ sau khi tải lại'`: bật Lật trang trong Cài đặt đọc, "Trang 1 / N"; ArrowRight, PageDown → "Trang 3 / N"; chọn Phải → trái; ArrowLeft → "Trang 4 / N"; tải lại → vẫn lật trang.
  - app `'app: chạm hai bên lật trang, vuốt, chạm giữa mở menu'`: cài đặt `mode: 'page'` sẵn trong localStorage; chạm phải → trang 2, chạm trái → trang 1, kéo sang trái → trang 2, chạm giữa → thấy nút "Mục lục".
  - `'lật trang: qua trang cuối sang chương sau, lùi về trang cuối chương trước, tải trước chương sau'`: số trang lấy từ API; tới trang áp chót có 3 `link[rel=prefetch][as=image]` là 3 ảnh đầu chương 61; lật tiếp → URL `/chuong/61`, "Trang 1 / M"; ArrowLeft → URL `/chuong/60`, "Trang N / N".
- [ ] Step 3: Cài đặt. Step 4: unit + `pnpm exec playwright test tests/e2e/reader-comic.spec.ts` xanh.
- [ ] Step 5: Commit `feat(reader): đọc truyện tranh kiểu lật trang`.

### Task 3: Zoom trong kiểu lật trang

**Files:**
- Modify: `src/components/reader/usePageGestures.ts`, `src/components/reader/ComicPager.tsx`
- Test: `tests/unit/reader-pager.test.tsx`, `tests/e2e/reader-comic.spec.ts`

**Interfaces:** `zoomAt(z, scale, px, py, w, h): Zoom`, `clampPan(z, w, h): Zoom`, `type Zoom = { s: number; x: number; y: number }`; hook trả `{ zoom, reset }`.

- [ ] Step 1: Unit thất bại: `zoomAt` giữ điểm neo đứng yên, kẹp 1–4×, về 1× thì về gốc; `clampPan` không để lộ ngoài khung.
- [ ] Step 2: E2E thất bại `'lật trang: chạm đúp phóng 2×, đang phóng vuốt không lật, đổi trang về 1×, Ctrl + con lăn phóng'`.
- [ ] Step 3: Cài đặt (chạm đơn trễ 250ms, chụm hai ngón, kéo, Ctrl + con lăn). Step 4: unit + e2e reader-comic xanh.
- [ ] Step 5: Commit `feat(reader): phóng to ảnh khi đọc lật trang`.

### Task 4: Cập nhật spec

- [ ] `2026-12-09-truyen-platform-design.md` 6.9: bỏ "Lật trang để P1", mô tả Kiểu đọc, Hướng đọc, cách lật trang và zoom.
- [ ] Commit `docs: cập nhật spec trình đọc tranh sau lật trang và zoom`.

## Kiểm cuối

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:db`, `pnpm build`, `pnpm e2e`.
- [ ] `pnpm db:seed` rồi e2e với `MOCK=0`.
