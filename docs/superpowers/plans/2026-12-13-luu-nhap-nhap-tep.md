# Đăng chương: Lưu nháp, xem trước song song, nhập tệp, sao lưu trên máy — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang đăng / sửa chương có nút Lưu nháp thật, xem trước song song trên web, nhập nội dung từ `.txt` / `.docx`, và tự sao lưu chữ trên máy để đóng tab hay mất mạng không mất chữ.

**Architecture:** Mọi thay đổi ở client, không đổi `/api/v1`. `ChapterForm` gọi lại các endpoint có sẵn (POST / PATCH / audio / publish); Lưu nháp là luồng đăng bỏ bước publish. Đọc tệp nằm trong module thuần `chapterFile.ts` (mammoth import động cho `.docx`); sao lưu nằm trong hook `useDraftBackup.ts` dùng `localStorage`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, shadcn, Vitest + Testing Library (jsdom), Playwright (project `app` 390px, `web` 1280px), thư viện mới `mammoth`.

**Spec:** `docs/superpowers/specs/2026-12-13-luu-nhap-nhap-tep-design.md`

## Global Constraints

- Không đổi `/api/v1`; chỉ dùng `POST /author/stories/{id}/chapters`, `PATCH /author/chapters/{id}`, `PUT|DELETE /author/chapters/{id}/audio`, `POST /author/chapters/{id}/publish`.
- Thêm đúng một dependency: `mammoth`, chỉ `import('mammoth')` động khi tệp là `.docx`.
- Chữ giao diện tiếng Việt; comment trong code tiếng Anh, chỉ giải thích lý do.
- Icon chỉ `@phosphor-icons/react`; màu chỉ từ token theme (sáng và tối); vùng chạm ≥ 44px trên màn cảm ứng; nút icon có `aria-label`.
- File `.ts`/`.tsx` quá khoảng 500 dòng thì tách.
- Thanh nút dưới trên 390px vừa một hàng: Hủy, Lưu nháp, Đăng chương.
- Test e2e là hợp đồng: chỉ đổi test nào kế hoạch ghi rõ (thiết kế đã đổi hợp đồng đó); test đỏ khác thì sửa component.
- Mỗi task một commit riêng, Conventional Commits, tiêu đề tiếng Việt như ghi trong task, không `--no-verify`.
- Lệnh kiểm cuối: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`.

## Review Focus

1. `localStorage` ném lỗi (Safari riêng tư, đầy bộ nhớ, bị tắt): form vẫn soạn, lưu, đăng bình thường, chỉ mất phần sao lưu. → test ở Task 4.
2. `.txt` có BOM và xuống dòng CRLF (Notepad trên Windows): BOM bị bỏ, CRLF tách đoạn như LF, dòng tiêu đề vẫn nhận ra. → test ở Task 3.
3. Dòng tiêu đề chỉ có số ("CHƯƠNG 12", "Chương 12 – Gió nổi" với gạch dài): nhận số; không có tên thì không điền tên. → test ở Task 3.
4. `.docx` có đoạn rỗng và xuống dòng mềm (Shift+Enter) trong một đoạn: đoạn rỗng bị bỏ, xuống dòng mềm thành đoạn mới, không sinh `****` rỗng. → test ở Task 3.
5. Sau Lưu nháp thành công rồi tải lại trang: không hiện dải "Có bản chưa lưu" (bản sao lưu đã xóa, hoặc trùng dữ liệu server). → test ở Task 4.

---

### Task 1: Nút Lưu nháp

**Files:**
- Modify: `src/components/author/ChapterForm.tsx` (hàm `submit`, thanh nút dưới dòng 157-165)
- Test: `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`, `tests/e2e/app-fit.spec.ts`

**Interfaces:**
- Produces: trong `ChapterForm`, `async function save(publish: boolean): Promise<void>` thay cho `submit()`; nút "Đăng chương" gọi `save(true)`, nút "Lưu nháp" gọi `save(false)`. Task 4 gọi hàm xóa sao lưu ngay trong nhánh thành công của `save`.

- [ ] **Step 1: Viết test unit thất bại** trong `describe('ChapterForm lưu nháp')` (dùng `base` như describe "nút đăng", mock `next/navigation` phải trả thêm `replace` — đổi mock cấp module thành `useRouter: () => router` với `const router = { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }` hoisted, reset trong `beforeEach`):

```tsx
it('chương mới: tạo nháp, không gọi publish, chuyển sang trang sửa', async () => {
  h.apiFetch.mockResolvedValue({ id: 's:7' })
  render(<ChapterForm {...base} />)
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tac-gia/chuong/s:7/sua'))
  expect(h.apiFetch.mock.calls.map((c) => c[0])).toEqual(['/api/v1/author/stories/s/chapters'])
  // The toast needs ToastProvider (absent here); the publish button must not claim "Đã đăng".
  expect(screen.getByRole('status')).not.toHaveTextContent('Đã đăng')
})
it('nháp có sẵn: PATCH rồi làm mới, không publish', async () => {
  h.apiFetch.mockResolvedValue({ id: 'c1' })
  render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
  await waitFor(() => expect(router.refresh).toHaveBeenCalled())
  expect(h.apiFetch.mock.calls.map((c) => [c[0], c[2].method])).toEqual([['/api/v1/author/chapters/c1', 'PATCH']])
})
it('chương đã đăng: không có nút Lưu nháp', () => {
  render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'published', audio: null }} />)
  expect(screen.queryByRole('button', { name: 'Lưu nháp' })).toBeNull()
})
it('thiếu tên chương: không gọi API, lỗi hiện ở ô', () => {
  render(<ChapterForm {...base} initial={{ n: 1, title: '', paragraphs: ['a'] }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
  expect(screen.getByText('Nhập tên chương')).toBeInTheDocument()
  expect(h.apiFetch).not.toHaveBeenCalled()
})
```

- [ ] **Step 2: Chạy, thấy đỏ**

Run: `pnpm vitest run tests/unit/components/author.test.tsx`
Expected: 4 test mới FAIL (nút "Lưu nháp" đang `disabled` / không gọi gì); các test cũ vẫn PASS.

- [ ] **Step 3: Cài đặt**
  - `save(publish)`: giữ nguyên kiểm và POST / PATCH / audio của `submit`; chỉ gọi publish khi `publish && (!editing || draft)`.
  - Nhánh `publish === false` thành công: `toast('Đã lưu nháp')`; chương mới (`!p.chapter`) thì `router.replace(`/tac-gia/chuong/${id}/sua`)` (id thô, như link "Sửa" ở trang quản lý truyện); chương nháp có sẵn thì `router.refresh()`; rồi `setBusy(false)`. Không `setDone`.
  - Nhánh lỗi giữ như cũ cho cả hai.
  - Thanh dưới: bỏ comment "the draft button is not built yet" và nhãn "Sắp có"; nút `Lưu nháp` (`variant="outline"`, `disabled={busy}`) hiện ở mọi cỡ, chỉ khi `!published`. Nút "Xem trước" giữ nguyên ở task này.

- [ ] **Step 4: Chạy, thấy xanh**

Run: `pnpm vitest run tests/unit/components/author.test.tsx`
Expected: PASS hết.

- [ ] **Step 5: Viết e2e thất bại**
  - `tests/e2e/author.spec.ts`, describe "luồng đăng và sửa chương": đổi `num` sang khoảng cách `* 6` và kiểu slot `0 | 2 | 4` (comment giữ ý cũ, sửa "*4" thành "*6"). Test mới `'lưu nháp chương mới: ở lại form sửa, nhãn Nháp ở trang quản lý'` dùng slot 4: điền Số chương `n`, Tên "Nháp thử", Nội dung "Một.\n\nHai."; bấm "Lưu nháp"; thấy chữ "Đã lưu nháp" (toast); `expect(page).toHaveURL(/\/tac-gia\/chuong\/[^/]+\/sua$/)`; `getByLabel('Tên chương')` có giá trị "Nháp thử"; không có request `/publish` nào (ghi bằng `page.on('request')`); mở `/tac-gia/truyen/kiem-tam-id` thấy `author-chapter` chứa `Chương ${n}: Nháp thử` và chữ "Nháp".
  - `tests/e2e/app-fit.spec.ts` "form đăng chương: các nút cuối nằm một hàng": thêm nút `Lưu nháp` vào mảng `mids`.

- [ ] **Step 6: Chạy e2e**

Run: `pnpm exec playwright test tests/e2e/author.spec.ts tests/e2e/app-fit.spec.ts`
Expected: PASS (nếu chạy trước Step 3 thì test lưu nháp đỏ). Trên `app`, nếu ba nút không vừa một hàng thì sửa thanh nút (ví dụ `size` nhỏ hơn trên `max-md`, vẫn ≥ 44px), không sửa test.

- [ ] **Step 7: Commit**

```bash
git add src/components/author/ChapterForm.tsx tests/unit/components/author.test.tsx tests/e2e/author.spec.ts tests/e2e/app-fit.spec.ts
git commit -m "feat(author): nút lưu nháp khi đăng và sửa chương"
```

---

### Task 2: Xem trước song song trên web

**Files:**
- Modify: `src/components/author/ChapterForm.tsx` (khối `mode === 'preview' ? … : …`, header với `Segmented`, nút "Xem trước" ở thanh dưới)
- Test: `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Consumes: `save` từ Task 1 (không đổi).
- Produces: phần soạn nằm trong phần tử `data-testid="chapter-edit"`, phần xem trước trong `data-testid="chapter-preview"`; Task 3 và 4 đặt nút nhập tệp và dải sao lưu vào phần soạn.

- [ ] **Step 1: Viết test thất bại**
  - Unit: `it('soạn và xem trước cùng có trong trang; gõ tên thì bản xem trước đổi theo')`: render chương chữ, `fireEvent.change(getByLabelText('Tên chương'), { target: { value: 'Gió nổi' } })`, `expect(within(getByTestId('chapter-preview')).getByText('Chương 1: Gió nổi')).toBeInTheDocument()` mà không bấm "Xem trước".
  - Unit test có sẵn `'ChapterForm hiện trang bằng pageUrls và vẫn gửi khóa'`: ảnh "Trang 1" nay có ở cả hai bên, nên đổi thành `within(screen.getByTestId('chapter-edit')).getByAltText('Trang 1')` (hợp đồng giữ nguyên: ô tải ảnh hiện URL đã lưu).
  - E2E `'đăng chương: soạn, xem trước, nút đăng'` (hợp đồng đổi theo thiết kế): trên `app` giữ bước bấm "Xem trước" (tab) rồi thấy "Chương chưa được đăng"; trên `web` không bấm gì, `expect(page.getByText('Chương chưa được đăng')).toBeVisible()` và `expect(page.getByRole('button', { name: 'Xem trước' })).toHaveCount(0)`; cả hai thấy nút "Đăng chương".
  - E2E mới `'web: soạn bên trái, xem trước bên phải, không cuộn ngang'` (chỉ `web`): `chapter-edit` có `boundingBox().x` nhỏ hơn của `chapter-preview`, hai hộp không chồng nhau theo chiều ngang, và `document.documentElement.scrollWidth <= innerWidth`.

- [ ] **Step 2: Chạy, thấy đỏ**

Run: `pnpm vitest run tests/unit/components/author.test.tsx` và `pnpm exec playwright test tests/e2e/author.spec.ts`
Expected: unit mới FAIL (không có `chapter-preview` khi đang Soạn); e2e web FAIL (nút "Xem trước" còn, bản xem trước chưa hiện).

- [ ] **Step 3: Cài đặt**
  - Luôn render cả hai khối; từ `md` hai cột (`md:grid md:grid-cols-2 md:gap-6`, cột xem trước `md:sticky md:top-…` hoặc cuộn riêng, builder chọn). Dưới `md` khối không chọn bị ẩn bằng `max-md:hidden` theo `mode`.
  - `Segmented` Soạn / Xem trước: `md:hidden`. Bỏ hẳn nút "Xem trước" ở thanh dưới (nó chỉ hiện từ `md`, nay đã có cột xem trước).
  - Lỗi vẫn `setMode('edit')` để trên điện thoại quay về tab Soạn.

- [ ] **Step 4: Chạy, thấy xanh**

Run: `pnpm vitest run tests/unit/components/author.test.tsx` rồi `pnpm exec playwright test tests/e2e/author.spec.ts tests/e2e/app-fit.spec.ts tests/e2e/layout.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/author/ChapterForm.tsx tests/unit/components/author.test.tsx tests/e2e/author.spec.ts
git commit -m "feat(author): xem trước chương song song với ô soạn trên web"
```

---

### Task 3: Nhập nội dung từ tệp .txt / .docx

**Files:**
- Create: `src/components/author/chapterFile.ts`
- Create: `tests/fixtures/chuong-12.docx` (nhị phân, tạo bằng script ở Step 1)
- Modify: `src/components/author/ChapterForm.tsx` (nút nhập tệp trên ô Nội dung), `package.json`, `pnpm-lock.yaml`
- Test: `tests/unit/components/chapterFile.test.ts`, `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Produces (trong `chapterFile.ts`):
  - `export const CHAPTER_FILE_MAX = 5 * 1024 * 1024`
  - `export interface ParsedChapter { n: number | null; title: string | null; text: string }` — `text` là các đoạn nối bằng `'\n\n'`, cùng định dạng ô Nội dung.
  - `export function parseChapterText(raw: string): ParsedChapter` — bỏ BOM, tách đoạn theo `\r?\n`, bỏ đoạn rỗng và khoảng trắng đầu cuối, nhận dòng đầu là tiêu đề chương nếu khớp `^chương\s+(\d+)\s*(?:[:.\-–—]\s*(.*))?$` (không phân biệt hoa thường, Unicode) rồi bỏ dòng đó.
  - `export function htmlToText(html: string): string` — mỗi `<p>` / `<h1-6>` / `<li>` một đoạn, `<br>` thành đoạn mới, `<strong>`/`<b>` → `**…**`, `<em>`/`<i>` → `*…*`, bỏ thẻ khác, giải mã thực thể HTML, không sinh dấu nhấn rỗng (`****`, `**`). Dùng `DOMParser` (có trong trình duyệt và jsdom).
  - `export async function readChapterFile(file: File): Promise<ParsedChapter>` — ném `Error` với đúng các câu: `'Chỉ nhận tệp .txt hoặc .docx'` (đuôi khác, không phân biệt hoa thường), `'Tệp lớn hơn 5MB'`, `'Tệp .txt phải lưu dạng UTF-8'` (giải mã bằng `TextDecoder('utf-8')` ra `�`), `'Không đọc được tệp này'` (mammoth lỗi), `'Tệp không có nội dung'` (`text` rỗng). `.docx`: `const mammoth = await import('mammoth')`, `convertToHtml({ arrayBuffer })`, rồi `parseChapterText(htmlToText(html))`.

- [ ] **Step 1: Cài thư viện và tạo fixture**

Run: `pnpm add mammoth`. Kiểm `mammoth` có kiểu TypeScript đi kèm (`node_modules/mammoth/lib/index.d.ts`); không có thì thêm khai báo module tối thiểu trong `src/types/mammoth.d.ts` cho `convertToHtml`.

Tạo `tests/fixtures/chuong-12.docx` bằng `python` (zipfile) gồm `[Content_Types].xml`, `_rels/.rels`, `word/document.xml`. Thân tài liệu có 5 đoạn: "Chương 12: Gió nổi" · "Đoạn **một** có chữ đậm" (chữ "một" trong run `<w:b/>`) · đoạn rỗng · "Đoạn *hai* nghiêng" (chữ "hai" trong run `<w:i/>`) · "Dòng ba" + `<w:br/>` + "dòng bốn". Script để ở scratchpad, không commit.

- [ ] **Step 2: Viết test unit thất bại** `tests/unit/components/chapterFile.test.ts`:

```ts
it('txt có BOM và CRLF: bỏ BOM, tách đoạn, nhận tiêu đề', () => {
  expect(parseChapterText('﻿Chương 12: Gió nổi\r\n\r\nMột.\r\nHai.')).toEqual({ n: 12, title: 'Gió nổi', text: 'Một.\n\nHai.' })
})
it.each([
  ['CHƯƠNG 12', 12, null], ['Chương 12 – Gió nổi', 12, 'Gió nổi'], ['chương 3. Mở đầu', 3, 'Mở đầu'], ['Chương mở đầu', null, null],
])('dòng đầu %s', (line, n, title) => {
  const r = parseChapterText(`${line}\nNội dung`)
  expect([r.n, r.title]).toEqual([n, title])
  expect(r.text).toBe(n === null ? `${line}\n\nNội dung` : 'Nội dung')
})
it('dòng cảnh "* * *" giữ nguyên', () => { expect(parseChapterText('A\n* * *\nB').text).toBe('A\n\n* * *\n\nB') })
it('htmlToText: đậm, nghiêng, br, đoạn rỗng, thực thể', () => {
  expect(htmlToText('<p>Đoạn <strong>một</strong></p><p></p><p><em>hai</em> &amp; ba<br />bốn</p><p><strong></strong></p>'))
    .toBe('Đoạn **một**\n\n*hai* & ba\n\nbốn')
})
it('docx thật: đọc đủ đoạn, giữ đậm nghiêng, tiêu đề tách ra', async () => {
  const buf = readFileSync('tests/fixtures/chuong-12.docx')
  const r = await readChapterFile(new File([buf], 'chuong-12.docx'))
  expect(r).toEqual({ n: 12, title: 'Gió nổi', text: 'Đoạn **một** có chữ đậm\n\nĐoạn *hai* nghiêng\n\nDòng ba\n\ndòng bốn' })
})
it.each([
  [new File(['x'], 'a.doc'), 'Chỉ nhận tệp .txt hoặc .docx'],
  [new File([new Uint8Array(CHAPTER_FILE_MAX + 1)], 'a.txt'), 'Tệp lớn hơn 5MB'],
  [new File([new Uint8Array([0x43, 0x68, 0xff, 0x6e])], 'a.txt'), 'Tệp .txt phải lưu dạng UTF-8'],
  [new File(['khong phai zip'], 'a.docx'), 'Không đọc được tệp này'],
  [new File(['  \n\n '], 'a.TXT'), 'Tệp không có nội dung'],
])('tệp lỗi %#', async (f, msg) => { await expect(readChapterFile(f)).rejects.toThrow(msg) })
```

Nếu `File.arrayBuffer` / `text` thiếu trong jsdom, đọc bằng `new Response(file).arrayBuffer()` trong `readChapterFile`, không vá môi trường test.

- [ ] **Step 3: Chạy, thấy đỏ**

Run: `pnpm vitest run tests/unit/components/chapterFile.test.ts`
Expected: FAIL, không tìm thấy module `@/components/author/chapterFile`.

- [ ] **Step 4: Cài đặt `chapterFile.ts`** theo Interfaces. Chạy lại Step 3. Expected: PASS.

- [ ] **Step 5: Test unit thất bại cho nút trong form** (`author.test.tsx`, `describe('ChapterForm nhập tệp')`, mock `@/components/author/chapterFile` cho `readChapterFile`):
  - `'chương mới: điền số, tên trống thì điền tên, thay nội dung'`: `initial={{ n: 5, title: '', paragraphs: [] }}`, `readChapterFile` trả `{ n: 12, title: 'Gió nổi', text: 'A\n\nB' }`; chọn tệp ở `getByLabelText('Chọn tệp chương')`; chờ ô Số chương `'12'`, Tên `'Gió nổi'`, Nội dung `'A\n\nB'`; `window.confirm` không bị gọi (ô Nội dung đang trống).
  - `'sửa chương có sẵn: không đổi số, tên có sẵn giữ nguyên, hỏi trước khi thay'`: `chapter={{ id: 'c1', status: 'published', audio: null }}`, `initial={{ n: 3, title: 'Cũ', paragraphs: ['x'] }}`; `vi.spyOn(window, 'confirm').mockReturnValue(true)`; sau khi chọn tệp: Số chương `'3'`, Tên `'Cũ'`, Nội dung `'A\n\nB'`, `confirm` được gọi với `'Thay nội dung hiện tại bằng nội dung tệp?'`.
  - `'bấm Hủy ở hộp hỏi: không đổi gì'`: `confirm` trả `false` → Nội dung giữ `'x'`.
  - `'tệp lỗi: báo dưới nút, form giữ nguyên'`: `readChapterFile` ném `new Error('Tệp lớn hơn 5MB')` → `getByText('Tệp lớn hơn 5MB')`, Nội dung không đổi.
  - `'truyện tranh không có nút nhập tệp'`.

- [ ] **Step 6: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/components/author.test.tsx`. Expected: 5 test mới FAIL (không có `Chọn tệp chương`).

- [ ] **Step 7: Cài đặt nút trong `ChapterForm`** (chỉ `p.type === 'text'`), trong `chapter-edit`, ngay trên ô Nội dung: nút `variant="outline"` có icon Phosphor `FileArrowUp` và chữ "Nhập từ tệp", mở `<input type="file" hidden aria-label="Chọn tệp chương" accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document">`; chữ phụ "TXT hoặc DOCX, tối đa 5MB"; lỗi trong `<p role="alert">` dưới nút. Luật điền: Nội dung đang có chữ thì hỏi `window.confirm('Thay nội dung hiện tại bằng nội dung tệp?')`; Tên chỉ điền khi đang trống và tệp có tên; Số chỉ điền khi `!p.chapter` và tệp có số. Xóa `value` của input sau mỗi lần chọn để chọn lại cùng tệp vẫn chạy.

- [ ] **Step 8: Chạy, thấy xanh** — `pnpm vitest run tests/unit/components/author.test.tsx tests/unit/components/chapterFile.test.ts`. Expected: PASS.

- [ ] **Step 9: E2E** `tests/e2e/author.spec.ts`, describe "luồng đăng và sửa chương", test mới `'nhập tệp docx rồi lưu nháp, mở lại thấy đủ'` dùng slot mới — đổi khoảng cách `num` thành `* 8`, slot `0 | 2 | 4 | 6`, test này slot 6. Vào trang chương mới, `setInputFiles` bằng `tests/fixtures/chuong-12.docx`, rồi ghi đè Số chương bằng `n` (số 12 của tệp có thể đã tồn tại); bản xem trước (trên `app` sau khi bấm tab "Xem trước") có chữ "Gió nổi"; bấm "Lưu nháp"; ở trang sửa, Nội dung có `'Đoạn **một** có chữ đậm'`. Chạy `pnpm exec playwright test tests/e2e/author.spec.ts`, Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add package.json pnpm-lock.yaml src/components/author/chapterFile.ts src/components/author/ChapterForm.tsx tests/fixtures/chuong-12.docx tests/unit/components/chapterFile.test.ts tests/unit/components/author.test.tsx tests/e2e/author.spec.ts
git commit -m "feat(author): nhập nội dung chương từ tệp txt hoặc docx"
```
(Thêm `src/types/mammoth.d.ts` nếu Step 1 phải tạo.) Thân commit ghi: chưa nhận `.doc`/`.odt`/`.pdf`, chưa nhập nhiều chương một tệp.

---

### Task 4: Sao lưu trên máy và cảnh báo rời trang

**Files:**
- Create: `src/components/author/useDraftBackup.ts`
- Modify: `src/components/author/ChapterForm.tsx`
- Test: `tests/unit/components/draftBackup.test.tsx`, `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Consumes: `save` (Task 1), khối `chapter-edit` (Task 2).
- Produces (trong `useDraftBackup.ts`):
  - `export interface DraftFields { n: string; title: string; text: string }`
  - `export interface SavedDraft extends DraftFields { savedAt: string }` — ISO.
  - `export const backupKey = (storyId: string, chapterId?: string): string` → `truyenoi:ban-sao:${chapterId ?? `${storyId}:moi`}`
  - `export const sameDraft = (a: DraftFields, b: DraftFields): boolean` — so `n` sau `trim`, `title` sau `trim`, `text` sau khi tách đoạn như `splitParagraphs` rồi nối `'\n\n'`.
  - `export function useDraftBackup(key: string | null, current: DraftFields, base: DraftFields): { pending: SavedDraft | null; restore: () => DraftFields; discard: () => void; clear: () => void; dirty: boolean }`
    - `key === null` (truyện tranh): không đọc, không ghi, `pending` luôn `null`, `dirty` luôn `false`.
    - Lúc mount: đọc khóa; có bản hợp lệ và `!sameDraft(bản, base)` → `pending` = bản đó; bản trùng `base` hoặc hỏng JSON → xóa khóa.
    - Khi `pending !== null`: không ghi (tạm dừng). Khi `pending === null` và `!sameDraft(current, base)`: ghi `{...current, savedAt}` sau 1000 ms kể từ lần đổi cuối; `sameDraft(current, base)` thì xóa khóa.
    - `restore()` trả các trường của `pending` và đặt `pending = null`; `discard()` xóa khóa và đặt `pending = null`; `clear()` xóa khóa và hủy lần ghi đang chờ.
    - `dirty = !sameDraft(current, base)`; khi `dirty` thì gắn `beforeunload` gọi `e.preventDefault()`.
    - Mọi lệnh `localStorage` bọc `try/catch`: lỗi thì bỏ qua, không ném.
- `ChapterForm`: `key = p.type === 'text' ? backupKey(p.storyId, p.chapter?.id) : null`, `base` lấy từ `p.initial` (n chuỗi, paragraphs nối `'\n\n'`) — vì trang sửa được `router.refresh()` sau Lưu nháp, `base` theo props mới.

- [ ] **Step 1: Viết test unit thất bại** `tests/unit/components/draftBackup.test.tsx` (`renderHook`, `vi.useFakeTimers()`, xóa `localStorage` trong `beforeEach`):
  - `'gõ thì ghi sau 1 giây, chưa tới 1 giây thì chưa ghi'`: rerender với `current` khác `base`; `advanceTimersByTime(999)` → chưa có khóa; thêm 1 → có khóa với đúng `n`, `title`, `text`.
  - `'mở lại có bản khác dữ liệu server: pending, chưa ghi đè khi gõ tiếp'`: đặt sẵn khóa; hook có `pending.title === 'Bản cũ'`; rerender với `current` khác; qua 2000 ms khóa vẫn là "Bản cũ".
  - `'restore trả bản cũ; discard xóa khóa'`.
  - `'bản trùng dữ liệu server (khác xuống dòng) bị xóa, không pending'`: khóa có `text: 'A\nB'`, `base.text: 'A\n\nB'` → `pending === null`, khóa bị xóa (Review Focus 5).
  - `'localStorage ném lỗi: không ném ra ngoài'`: `vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })` và tương tự `getItem`; render và gõ không ném, `pending === null` (Review Focus 1).
  - `'dirty thì chặn beforeunload'`: dispatch `new Event('beforeunload', { cancelable: true })` → `defaultPrevented` true khi dirty, false khi không.
  - `'key null: không đụng localStorage'`.

- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/components/draftBackup.test.tsx`. Expected: FAIL, thiếu module.

- [ ] **Step 3: Cài đặt `useDraftBackup.ts`**; chạy lại Step 2. Expected: PASS. (`splitParagraphs` đang là const riêng trong `ChapterForm.tsx`: chuyển sang export từ `chapterFile.ts` và để `ChapterForm` import lại, không chép hai nơi.)

- [ ] **Step 4: Test form thất bại** (`author.test.tsx`, `describe('ChapterForm sao lưu')`):
  - `'có bản chưa lưu: hiện dải báo, Khôi phục điền lại form'`: đặt `localStorage['truyenoi:ban-sao:s:moi']` = `{ n: '9', title: 'Bản cũ', text: 'X', savedAt: '2026-12-13T05:30:00.000Z' }`; render chương mới; `getByText(/Có bản chưa lưu lúc/)`; bấm "Khôi phục" → Tên `'Bản cũ'`, Nội dung `'X'`, dải báo biến mất.
  - `'Bỏ: xóa bản sao lưu, form giữ dữ liệu server'`.
  - `'lưu nháp thành công thì xóa bản sao lưu'`: gõ tên, `advanceTimersByTime(1000)`, có khóa; bấm "Lưu nháp" (apiFetch trả `{ id: 's:7' }`) → khóa bị xóa.
  - Định dạng giờ trong dải: `Có bản chưa lưu lúc HH:mm, ngày dd/mm.` theo giờ máy (`Intl`/`toLocaleTimeString('vi-VN')` không bảo đảm cùng dạng; tự ghép `HH:mm` và `dd/mm` có số 0 đầu).

- [ ] **Step 5: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/components/author.test.tsx`. Expected: 3 test mới FAIL.

- [ ] **Step 6: Cài đặt trong `ChapterForm`**: gọi hook; dải báo (`data-testid="draft-backup"`, nền `bg-acs`, chữ `text-ac`, hai nút `size="sm"` vẫn ≥ 44px trên cảm ứng) ở đầu khối `chapter-edit`; "Khôi phục" đặt `setN`/`setTitle`/`setText` từ `restore()`; trong `save` gọi `clear()` ngay khi API thành công (cả nháp và đăng), trước `router.*`.

- [ ] **Step 7: Chạy, thấy xanh** — `pnpm vitest run tests/unit/components/author.test.tsx tests/unit/components/draftBackup.test.tsx`. Expected: PASS.

- [ ] **Step 8: E2E** `tests/e2e/author.spec.ts`, describe "khu tác giả", test `'tải lại trang: khôi phục chữ chưa lưu'`: vào trang chương mới của `kiem-tam-id`, gõ Tên "Chưa lưu", Nội dung "Đoạn chưa lưu"; chờ khóa `truyenoi:ban-sao:kiem-tam-id:moi` có trong `localStorage` (`expect.poll`); `page.reload()` (Playwright tự đóng hộp `beforeunload`); thấy "Có bản chưa lưu"; bấm "Khôi phục"; Tên có giá trị "Chưa lưu". Cuối test xóa khóa. Chạy `pnpm exec playwright test tests/e2e/author.spec.ts`, Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/components/author/useDraftBackup.ts src/components/author/chapterFile.ts src/components/author/ChapterForm.tsx tests/unit/components/draftBackup.test.tsx tests/unit/components/author.test.tsx tests/e2e/author.spec.ts
git commit -m "feat(author): tự sao lưu chương đang soạn trên máy"
```
Thân commit ghi: truyện tranh và audio không sao lưu (tệp chưa gắn bị cron dọn); không đồng bộ giữa máy.

---

## Kiểm cuối

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e` — tất cả PASS.
- [ ] Docker đang chạy: `pnpm test:db` PASS; `pnpm db:seed && MOCK=0 pnpm e2e` PASS (luồng lưu nháp và nhập tệp tạo chương nháp thật trong DB dev).
- [ ] Chụp `/tac-gia/truyen/kiem-tam-id/chuong/moi` ở 390px và 1280px, sáng và tối: ba nút một hàng trên 390px, hai cột trên 1280px, dải sao lưu đọc được ở cả hai theme.
- [ ] Cập nhật README nếu có mục mô tả form đăng chương; spec nền `2026-12-09-truyen-platform-design.md` mục 6.12: "Lưu nháp (P1)" thành đã có, thêm "Nhập từ tệp (.txt, .docx)" và "web: soạn và xem trước song song". Commit riêng: `docs: cập nhật spec form đăng chương sau khi có lưu nháp và nhập tệp`.
