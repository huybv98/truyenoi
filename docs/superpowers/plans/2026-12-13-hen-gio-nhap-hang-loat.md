# Hẹn giờ đăng chương và nhập hàng loạt — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tác giả hẹn giờ đăng chương nháp (chương tự lên site ở lượt đọc đầu tiên sau giờ hẹn, cron ngày làm lưới an toàn); truyện tranh nhập ảnh trang từ một tệp zip; truyện chữ nhập nhiều chương nháp từ các tệp `.txt` / `.docx`.

**Architecture:** `chapters.status` thêm `scheduled` và cột `scheduled_at`. Repo có `scheduleChapter` và `publishDueChapters` (transaction, `for update skip locked`). Service `publishDue()` trong `shared.ts` gọi `publishDueChapters` tối đa một lần mỗi 60 giây mỗi tiến trình, chạy từ `findStoryRow` và `queryStories` (mọi lượt đọc truyện công khai đi qua một trong hai); `cron/cleanup` gọi thêm một lượt. Hai endpoint thêm: `POST|DELETE /author/chapters/{id}/schedule`. Zip giải nén trên trình duyệt bằng `fflate` (import động), rồi đi qua đường `add()` có sẵn của `PageUploader`. Nhập nhiều chương là trang mới `/tac-gia/truyen/[id]/nhap`, cắt tệp bằng `splitChapters` trong `chapterFile.ts`, tạo nháp lần lượt bằng `POST /author/stories/{id}/chapters` có sẵn.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Drizzle + Postgres, Tailwind v4, shadcn, Vitest (jsdom, và `test:db` trên Postgres), Playwright (`app` 390px, `web` 1280px), thư viện mới `fflate`.

**Spec:** `docs/superpowers/specs/2026-12-13-hen-gio-nhap-hang-loat-design.md`

## Quyết định của builder (spec để ngỏ hoặc chưa nói)

1. **Ô chọn giờ:** `Checkbox` "Hẹn giờ đăng" (nhãn bọc cao 44px) và `Input type="datetime-local"` nhãn "Giờ đăng (giờ Việt Nam)". Giá trị ô luôn đọc là giờ Việt Nam (`+07:00`, không có giờ mùa hè) bất kể múi giờ máy; `min`/`max` đặt theo giờ Việt Nam. Không dùng `Popover`: ô gốc của trình duyệt đã có bàn phím ngày giờ trên điện thoại.
2. **Luật giờ hẹn dùng chung** ở `src/lib/schedule.ts` cho form và service: không đọc được → "Giờ hẹn không hợp lệ"; sớm hơn hiện tại + 5 phút → "Chọn giờ sau hiện tại ít nhất 5 phút"; xa hơn 90 ngày → "Chỉ hẹn trong vòng 90 ngày". Lỗi trả ở `fields.at`.
3. **Ba nút, ba trạng thái cuối:** trong form chương chưa đăng, "Lưu nháp" luôn để chương ở nháp (chương đang hẹn thì gọi `DELETE …/schedule` sau khi lưu nội dung); nút chính là "Hẹn đăng" khi bật hẹn giờ (lưu rồi `POST …/schedule`, quay về trang quản lý truyện), "Đăng chương" khi tắt (chương đang hẹn cũng đăng ngay được). Đổi giờ: mở Sửa, chọn giờ khác, bấm "Hẹn đăng".
4. **Hủy hẹn** ở dòng chương trong trang quản lý truyện (nút "Hủy hẹn"), ngoài cách bỏ chọn trong form.
5. **`DELETE …/schedule`:** chương nháp trả về nguyên trạng (gọi lại không lỗi); chương đã đăng → 409 "Chương đã đăng" (trường hợp chương vừa tự đăng ngay trước khi bấm hủy). `POST …/schedule` cho chương đã đăng → 409 tương tự.
6. **Giờ của chương tự đăng:** `published_at` và `updated_at` của chương = giờ hẹn; `updated_at` của truyện = `greatest(updated_at hiện tại, giờ hẹn)` để không lùi; thông báo người theo dõi có `created_at` = giờ hẹn. Truyện chưa duyệt không gửi thông báo (luật có sẵn của `notifyNewChapter`).
7. **Mốc 60 giây** là biến module trong `shared.ts` (mỗi bundle một mốc, tối đa vài lượt mỗi phút, không sao). Đồng hồ lùi (`now < mốc`) thì chạy luôn. Lỗi trong `publishDueChapters` được ghi `console.error` và không làm hỏng trang đang đọc.
8. **Danh sách chương tác giả:** chương chưa đăng (nháp và hẹn) đứng trước, rồi `n` giảm dần. Bộ lọc `status` của `GET /author/stories/{id}/chapters` thêm giá trị `scheduled` (thêm, không phá). Số "nháp" trên trang quản lý vẫn chỉ đếm nháp.
9. **Đăng ngay chương đang hẹn:** `publishChapter` xóa `scheduled_at` và gửi thông báo khi trạng thái trước không phải `published` (trước đây là `=== 'draft'`).
10. **Zip:** `unzipSync` của `fflate` (không cần Worker, test chạy được trong jsdom). Zip 200MB toàn ảnh đã nén có thể đứng trình duyệt vài giây; ghi `shortcut:` trong code. Lỗi: "Tệp zip lớn hơn 200MB", "Tệp zip không có ảnh nào", "Không đọc được tệp zip này". Sắp theo cả đường dẫn bằng `Intl.Collator('vi', { numeric: true })`. Nút "Nhập từ zip" đặt trong khung kéo thả của `PageUploader`.
11. **Nhập nhiều chương:** trang `/tac-gia/truyen/[id]/nhap`, nút "Nhập nhiều chương" ở trang quản lý truyện (chỉ truyện chữ; truyện tranh mở đường dẫn thì 404). Mỗi tệp tối đa 20MB (một tệp có thể chứa cả bộ). Cắt chương:
    - dòng tiêu đề nhận như `parseChapterText` (`Chương N`, `Chương N: Tên`, gạch ngang, đậm);
    - đoạn trước tiêu đề đầu tiên (lời tựa) và tệp không có tiêu đề nào thành một dòng không số, tên là tên tệp bỏ đuôi; số gán nối tiếp sau số lớn nhất trong chương có sẵn và mọi số đọc được từ các tệp (để không lấy mất số của một chương thật); dòng lời tựa có ghi chú "Phần trước chương đầu tiên" và mặc định bỏ chọn;
    - tiêu đề không có tên → tên "Chương N".
    - Cảnh báo: "Trùng chương đã có", "Trùng số trong tệp", "Không có nội dung". Dòng có cảnh báo mặc định bỏ chọn; vẫn chọn lại được (máy chủ trả 409 thì dòng hiện lỗi).
    - Tạo lần lượt, thanh tiến độ (`Progress` của shadcn), dòng thành công ghi "Đã tạo" và khóa lại, dòng lỗi giữ lỗi và vẫn được chọn để bấm lại. Quá 500 dòng chọn → nút tắt, báo "Tối đa 500 chương mỗi lần".
    - Số chương có sẵn: trang server đọc hết danh sách chương tác giả theo trang 100 (`shortcut:` truyện vài nghìn chương tốn vài chục truy vấn mỗi lần mở trang nhập).

## Global Constraints

- `/api/v1` chỉ thêm: `AuthorChapter.status` thêm `scheduled`, thêm `scheduledAt: string | null`; hai endpoint `POST|DELETE /author/chapters/{id}/schedule`; bộ lọc `status=scheduled`. Endpoint công khai không đổi (chỉ thấy `published`).
- Thêm đúng một dependency: `fflate`, chỉ `import('fflate')` động bên trong hàm đọc zip.
- Chữ giao diện tiếng Việt; comment code tiếng Anh, chỉ giải thích lý do.
- Icon chỉ `@phosphor-icons/react`; màu chỉ từ token theme; vùng chạm ≥ 44px trên cảm ứng; nút icon có `aria-label`; không bỏ focus-visible.
- File `.ts`/`.tsx` quá khoảng 500 dòng thì tách (mock `repo.ts` đang 443 dòng: phần mới phải gọn).
- Test e2e là hợp đồng: chỉ đổi test kế hoạch ghi rõ. `cron-cleanup.test.ts` phải spy thêm `publishDueChapters` (route mới gọi nó; không spy thì test chạm Postgres thật).
- Thêm shadcn `progress` bằng `pnpm dlx shadcn@latest add progress`; kiểm `package.json` không bị thêm gói lạ.
- Mỗi task một commit, Conventional Commits, tiêu đề tiếng Việt như ghi trong task, thân ghi lý do và phần cố ý chưa làm; không `--no-verify`.

## Review Focus

1. Hai request cùng gọi `publishDueChapters`: mỗi chương đăng một lần, mỗi người theo dõi một thông báo → `tests/db/committed/schedule.test.ts` (Task 2).
2. Hủy hẹn chạy đua với tự đăng: `scheduleChapter` chỉ đổi hàng đang `draft`/`scheduled` (điều kiện trong `where`), không kéo chương đã đăng về nháp → test repo Task 1.
3. Thứ tự khóa: `publishDueChapters` khóa chương trước, rồi khóa truyện theo `story_id` tăng dần (cùng thứ tự với `publishChapter`), tránh deadlock giữa hai lượt.
4. Giờ Việt Nam độc lập múi giờ máy: `fromVnInput('2026-12-14T08:00')` luôn là `2026-12-14T01:00:00.000Z` → test Task 1 (`schedule.test.ts` chạy với `TZ` bất kỳ).
5. Zip có `__MACOSX/._a.jpg`, `.DS_Store`, thư mục, tệp `.txt`: chỉ ảnh thật được lấy, thứ tự `2.jpg` trước `10.jpg` → test Task 4.

---

### Task 1: API hẹn giờ và hủy hẹn đăng chương

**Files:**
- Create: `src/lib/schedule.ts`, `src/app/api/v1/author/chapters/[chapterId]/schedule/route.ts`, `drizzle/0011_chapter_schedule.sql` (+ `drizzle/meta/*`)
- Modify: `src/server/db/schema.ts`, `src/server/repo.ts`, `src/server/db/repo/map.ts`, `src/server/db/repo/chapters.ts`, `src/server/mock/repo.ts`, `src/server/services/author.ts`, `src/lib/api/types.ts`, `src/lib/api/schemas.ts`, `src/app/api/v1/author/stories/[id]/chapters/route.ts`
- Test: `tests/unit/schedule.test.ts`, `tests/unit/services/schedule.test.ts`, `tests/unit/api/role-routes.test.ts`

**Interfaces:**
- `src/lib/schedule.ts`: `SCHEDULE_MIN_MS`, `SCHEDULE_MAX_MS`, `fromVnInput(v): string | null`, `toVnInput(iso): string` (`YYYY-MM-DDTHH:mm` giờ VN), `vnShort(iso): string` (`HH:mm dd/MM` giờ VN), `scheduleError(at: string, now: number): string | null`.
- `ChapterRow.status: 'draft' | 'published' | 'scheduled'`, `ChapterRow.scheduledAt: string | null`; `AuthorChapter` thêm `scheduledAt`.
- `Repo.scheduleChapter(id, at: string | null, now): Promise<ChapterRow>` — chỉ đổi hàng `draft`/`scheduled`; `at` → `scheduled`, `null` → `draft`.
- Service: `scheduleChapter(chapterId, viewer, at)`, `unscheduleChapter(chapterId, viewer)`.
- `scheduleInputSchema = z.object({ at: z.string() })` trong `schemas.ts` (service kiểm giá trị để có câu tiếng Việt ở `fields.at`).

- [ ] Step 1: Test thất bại: `tests/unit/schedule.test.ts` (đổi giờ VN hai chiều, `vnShort`, ba câu lỗi và biên 5 phút / 90 ngày); `tests/unit/services/schedule.test.ts` (hẹn được, trả `scheduled` + `scheduledAt`, danh sách tác giả có chương hẹn đứng đầu; giờ quá sớm / quá xa / sai → 400 `fields.at`; chương đã đăng → 409; người khác → 403; hủy hẹn → `draft`, hủy chương nháp không lỗi; chương hẹn không đọc được công khai; `publishChapter` chương đang hẹn → `published`, `scheduledAt` null; repo `scheduleChapter` lên chương đã đăng không đổi gì); `role-routes.test.ts` (POST body thiếu `at` → 400, DELETE trả chương nháp).
- [ ] Step 2: `pnpm vitest run tests/unit/schedule.test.ts tests/unit/services/schedule.test.ts tests/unit/api/role-routes.test.ts` → đỏ.
- [ ] Step 3: Schema (`status` enum + check thêm `scheduled`, `scheduledAt`, index `(status, scheduled_at)`), `pnpm db:generate --name chapter_schedule`, `pnpm db:migrate`; repo pg + mock; service; route; types/schemas; danh sách tác giả sắp chương chưa đăng trước.
- [ ] Step 4: Test xanh, rồi `pnpm test:db -- tests/unit/services/schedule.test.ts tests/db/parity.test.ts`.
- [ ] Step 5: Commit `feat(api): hẹn giờ và hủy hẹn đăng chương`.

### Task 2: Tự đăng chương tới giờ hẹn

**Files:**
- Modify: `src/server/repo.ts`, `src/server/db/repo/chapters.ts`, `src/server/mock/repo.ts`, `src/server/services/shared.ts`, `src/server/services/stories.ts`, `src/app/api/cron/cleanup/route.ts`
- Test: `tests/unit/services/schedule.test.ts`, `tests/db/committed/schedule.test.ts`, `tests/unit/api/cron-cleanup.test.ts`

**Interfaces:**
- `Repo.publishDueChapters(now): Promise<number>` — mọi chương `scheduled` có `scheduled_at <= now`; cập nhật như mục Quyết định 6.
- `publishDue(): Promise<void>` trong `shared.ts`, gọi đầu `findStoryRow` và `queryStories`.

- [ ] Step 1: Test thất bại: service (giờ giả `vi.useFakeTimers({ toFake: ['Date'] })`: sau giờ hẹn, `getStory` thấy `chapterCount`, `latestChapters[0].publishedAt` = giờ hẹn; `queryStories` cũng kích hoạt; hai lượt đọc trong 60 giây chỉ gọi repo một lần); committed (5 lượt `publishDueChapters` song song trên hai chương: tổng trả về 2, mỗi người theo dõi đúng 1 thông báo mỗi chương, `chapter_count` đúng; truyện `pending` không có thông báo); cron (gọi `publishDueChapters` với `now`).
- [ ] Step 2: Chạy → đỏ.
- [ ] Step 3: Cài đặt.
- [ ] Step 4: `pnpm vitest run tests/unit/services tests/unit/api/cron-cleanup.test.ts`, `pnpm test:db`.
- [ ] Step 5: Commit `feat(chapters): tự đăng chương hẹn giờ khi có lượt đọc và trong cron`.

### Task 3: Hẹn giờ trong form chương và trang quản lý truyện

**Files:**
- Create: `src/components/author/CancelSchedule.tsx`
- Modify: `src/components/author/ChapterForm.tsx`, `src/app/(site)/tac-gia/truyen/[id]/page.tsx`
- Test: `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

- [ ] Step 1: Unit thất bại (`describe('ChapterForm hẹn giờ')`): bật "Hẹn giờ đăng" → nút chính "Hẹn đăng"; giờ quá sớm → lỗi ở ô, không gọi API; chương mới → POST chương rồi POST `/schedule` với `at` ISO, về trang quản lý; chương đang hẹn → ô bật sẵn đúng giờ VN, "Lưu nháp" gọi PATCH rồi DELETE `/schedule`; bỏ chọn rồi "Đăng chương" → gọi `/publish`; chương đã đăng không có ô hẹn.
- [ ] Step 2: E2E thất bại (describe "luồng đăng và sửa chương"; `num` đổi khoảng cách `* 8` → `* 12`, slot `0 | 2 | 4 | 6 | 8 | 10`, comment sửa theo): `'hẹn giờ chương nháp rồi hủy hẹn'` slot 8: tạo nháp qua API, mở Sửa, bật hẹn, chọn 08:00 ngày sau 30 ngày (giờ VN), "Hẹn đăng" → trang quản lý, dòng có "Hẹn đăng lúc 08:00 dd/MM"; bấm "Hủy hẹn" → dòng có "Nháp".
- [ ] Step 3: Cài đặt. Step 4: unit + `pnpm exec playwright test tests/e2e/author.spec.ts tests/e2e/app-fit.spec.ts` xanh.
- [ ] Step 5: Commit `feat(author): hẹn giờ đăng chương trong form và trang quản lý`.

### Task 4: Nhập ảnh trang từ zip

**Files:**
- Create: `src/components/author/zipPages.ts`
- Modify: `src/components/author/PageUploader.tsx`, `package.json`, `pnpm-lock.yaml`
- Test: `tests/unit/components/zipPages.test.ts`, `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

- [ ] Step 1: `pnpm add fflate`. Unit thất bại: zip dựng bằng `zipSync` có `10.png`, `2.jpg`, `__MACOSX/._2.jpg`, `.DS_Store`, `a/`, `ghi-chu.txt` → hai `File` `2.jpg`, `10.png` đúng MIME; zip không ảnh / hỏng / > 200MB → ba câu lỗi. Form: chọn zip ở "Chọn tệp zip" → ảnh đi qua `compressImage` + `uploadFile` theo thứ tự.
- [ ] Step 2: E2E `'nhập zip ảnh trang: bỏ tệp rác, sắp theo tên'` trên `hai-tac-id`: zip dựng trong test (PNG 200×300 tên `2.png`, 300×200 tên `10.png`, kèm rác) → hai `page-item`, ảnh đầu dọc.
- [ ] Step 3: Cài đặt; chạy unit + e2e.
- [ ] Step 4: Commit `feat(author): nhập ảnh trang truyện tranh từ tệp zip`.

### Task 5: Nhập nhiều chương từ tệp

**Files:**
- Create: `src/components/author/BulkImport.tsx`, `src/app/(site)/tac-gia/truyen/[id]/nhap/page.tsx`, `src/components/ui/progress.tsx` (shadcn)
- Modify: `src/components/author/chapterFile.ts`, `src/app/(site)/tac-gia/truyen/[id]/page.tsx`
- Test: `tests/unit/components/chapterFile.test.ts`, `tests/unit/components/bulkImport.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:** `chapterFile.ts`: `BULK_FILE_MAX = 20MB`, `fileText(file, max): Promise<string>` (đọc `.txt`/`.docx` ra chữ, các lỗi như `readChapterFile`, câu cỡ tệp theo `max`), `splitChapters(raw): ParsedChapter[]`; `readChapterFile` dùng lại `fileText`.

- [ ] Step 1: Unit thất bại: `splitChapters` (nhiều tiêu đề, lời giới thiệu thành dòng không số, không tiêu đề → một chương, tiêu đề không tên); `BulkImport` (bảng xem trước, cảnh báo trùng có sẵn / trùng trong tệp / rỗng bỏ chọn, bỏ chọn tay, "Tạo N chương nháp" gọi POST lần lượt đúng thân, dòng lỗi giữ lỗi rồi bấm lại chỉ gửi dòng lỗi, quá 500 dòng chọn thì nút tắt).
- [ ] Step 2: E2E `'nhập nhiều chương: xem trước, bỏ dòng trùng, tạo nháp'` slot 10 trên `kiem-tam-id`.
- [ ] Step 3: Cài đặt; chạy unit + e2e.
- [ ] Step 4: Commit `feat(author): nhập nhiều chương nháp từ tệp txt hoặc docx`.

### Task 6: Cập nhật spec

- [ ] `2026-12-10-truyen-api-design.md`: `AuthorChapter` (status, `scheduledAt`), bảng 4.3 (bộ lọc `scheduled`, hai endpoint mới), ghi chú backend về tự đăng.
- [ ] `2026-12-09-truyen-platform-design.md` 6.12: nhãn Hẹn đăng và Hủy hẹn, ô Hẹn giờ đăng, Nhập từ zip, trang Nhập nhiều chương.
- [ ] Commit `docs: cập nhật spec API và khu tác giả sau hẹn giờ và nhập hàng loạt`.

## Kiểm cuối

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:db`, `pnpm build`, `pnpm e2e`.
- [ ] `pnpm db:seed` rồi e2e với `MOCK=0`.
