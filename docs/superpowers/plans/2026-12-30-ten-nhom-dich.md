# Tên tác giả cá nhân hoặc nhóm: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người đăng chọn được tên tác giả là cá nhân hay nhóm cho từng truyện, có tên mặc định theo tài khoản, được cảnh báo khi tạo truyện trùng tên; chức năng gộp truyện bị gỡ.

**Architecture:** Chữ "Nhóm " nằm ngay trong tên tác giả lưu ở `stories.author_name`, nên web, app và tìm kiếm không phải đổi. Hai hàm thuần trong `packages/api` ghép và tách chữ đó. Tên mặc định nằm ở cột mới `user.author_name`. Cảnh báo trùng tên là một endpoint đọc riêng, form gọi trước khi tạo.

**Tech Stack:** Next.js 16 App Router, React 19, zod, Drizzle/Postgres, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-ten-nhom-dich-design.md`

Đường dẫn dưới đây tính từ `apps/web/`, trừ khi bắt đầu bằng `docs/`, `packages/` hoặc `README.md`. Lệnh `pnpm` chạy ở gốc repo.

## Global Constraints

- `/api/v1` chỉ thêm. Ngoại lệ duy nhất: gỡ `POST /admin/stories/{id}/merge` (app di động chưa bao giờ gọi).
- Một migration, chỉ thêm `user.author_name text` cho phép trống. Không gói mới. Không sửa `apps/mobile`, `contracts/` và kiểu `Me`.
- Repo giả và Postgres trả cùng kết quả.
- Tên tác giả 2–50 ký tự, không tính chữ "Nhóm" được thêm. Thông báo lỗi: `Tên tác giả dài 2–50 ký tự`, tên trường lỗi: `author`.
- Dùng `Segmented`, `Input`, `Label`, `Button` có sẵn. Màu lấy từ token, vùng chạm ≥ 44px trên màn cảm ứng, giữ `focus-visible`. Comment trong code viết tiếng Anh.
- `src/server/mock/repo.ts` đang 485 dòng: không để vượt 500.
- Mỗi task một commit, tiêu đề tiếng Việt, thân ghi lý do và điều cố ý chưa làm.

## Review Focus

- Người chọn Nhóm mà gõ sẵn "Nhóm Mây Trắng" hay "nhóm Mây Trắng": hiện một chữ "Nhóm" (Task 2).
- Sửa một truyện cũ mà không đụng ô tác giả: tên giữ nguyên từng chữ, kể cả truyện của người khác do admin sửa (Task 2, Task 3).
- Tên toàn chữ Hán hay chữ Hàn: hai tác giả khác nhau không bị coi là một người (Task 2).
- Mất mạng lúc kiểm tra trùng: vẫn tạo được truyện (Task 4).
- Truyện trùng của người khác đang chờ duyệt: không lộ ra trong cảnh báo (Task 4).

---

### Task 1: Bỏ gộp truyện

**Files:**
- Delete: `src/app/api/v1/admin/stories/[id]/merge/route.ts`
- Modify: `src/components/admin/DuplicatesTable.tsx`, `src/server/services/admin.ts`, `src/server/repo.ts`, `src/server/db/repo/stories.ts`, `src/server/mock/repo.ts`, `src/server/db/repo/account.ts:24` (comment nhắc "merges")
- Test: `tests/unit/components/admin.test.tsx`, `tests/unit/services/admin.test.ts`, `tests/unit/api/{role,mod}-routes.test.ts`, `tests/db/repo-pg.test.ts`, `tests/db/uploads.test.ts`, `tests/db/committed/{account,story-lock}.test.ts`, `tests/e2e/admin.spec.ts`
- Docs: `README.md:126`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (dòng 34, 247, 306), `2026-12-10-truyen-api-design.md:284`, `2026-12-11-truyen-backend-design.md` (dòng 86, 160, 165, 199, 237)

**Interfaces:**
- Produces: `DuplicatesTable({ items }: { items: DuplicateCandidate[] })` chỉ để xem. `lockStory(tx: Db, storyId: string)` nhận một mã truyện. `Repo.mergeStory` và service `mergeStory` không còn.

- [ ] **Step 1: Viết test thất bại** trong `tests/unit/components/admin.test.tsx`, thay ba test gộp, xóa, lỗi của `DuplicatesTable` (và hàm `within_dialog` nếu không còn ai dùng)

```tsx
it('truyện trùng tên: chỉ để xem, có tên tác giả hai bên, không có nút', () => {
  const other = { ...dup, duplicateOf: { ...dup.duplicateOf, author: { id: 'a-nhom-may', name: 'Nhóm Mây' } } }
  render(<DuplicatesTable items={[other]} />)
  const row = screen.getByTestId('admin-duplicate')
  expect(row).toHaveTextContent(dup.story.author.name)
  expect(row).toHaveTextContent('Nhóm Mây')
  expect(within(row).queryAllByRole('button')).toHaveLength(0)
})
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test components/admin.test`
Expected: FAIL, dòng còn hai nút và thiếu "Nhóm Mây".

- [ ] **Step 3: Sửa bảng**

Cột: Truyện (link), Tác giả, Người đăng, Trùng với (dạng `Tên truyện · Tên tác giả`, là link tới truyện gốc cùng lớp CSS với link cột đầu). Bỏ `'use client'`, hộp thoại và state. Dưới tiêu đề thêm dòng: `Chỉ để biết: các truyện này được phép cùng tồn tại. Cần xóa thì vào Quản lý truyện.` ("Quản lý truyện" là link tới `/quan-tri/truyen`.)

- [ ] **Step 4: Gỡ `mergeStory`** ở route, service, `Repo`, hai repo; `lockStory` còn một tham số và bỏ câu comment về khóa nhiều truyện. Dọn import thừa.

- [ ] **Step 5: Sửa test còn lại**

- Xóa test chỉ kiểm gộp: ba test ở `repo-pg`, một ở `story-lock` (kèm dòng dọn `nguon-gop-dua`), một ở `committed/account`, "gộp truyện cộng lượt đọc" ở `services/admin`, "cookie admin gộp được" ở `role-routes`, "gộp truyện trùng hỏi xác nhận" ở `admin.spec.ts`.
- Giữ phần xóa, chỉ bỏ dòng gọi gộp: `services/admin` ("gộp và xóa truyện chỉ dành cho admin", "mod duyệt được truyện"), `mod-routes:72`, `uploads` ("xóa truyện hoặc gộp truyện").
- Thêm vào `admin.spec.ts`: ở `/quan-tri`, `getByTestId('admin-duplicate').first()` hiện và không có nút nào. Đây là đổi hợp đồng e2e do chủ dự án bỏ tính năng; ghi rõ trong thân commit.

- [ ] **Step 6: Kiểm**

Run: `git grep -n -i "mergeStory\|/merge'" -- apps packages`
Expected: không còn dòng nào.
Run: `pnpm lint && pnpm typecheck && pnpm --filter @truyenoi/web test admin && pnpm --filter @truyenoi/web test api/ && pnpm test:db`
Expected: PASS (`test:db` cần Docker).

- [ ] **Step 7: Sửa tài liệu và commit**

Dòng 34 spec nền tảng thành: "Mỗi truyện do một tài khoản đăng. Nhiều truyện trùng tên hoặc trùng nội dung được phép cùng tồn tại; hệ thống chỉ cảnh báo (đổi 2026-12-30)." Các chỗ khác: bỏ phần gộp và ghi "(gỡ 2026-12-30)".

```bash
git commit -m "refactor(admin): bỏ gộp truyện, bảng truyện trùng chỉ để xem"
```

---

### Task 2: Tên tác giả trong hợp đồng, kho dữ liệu và service

**Files:**
- Create: `packages/api/src/author-name.ts`, `packages/api/tests/author-name.test.ts`, `drizzle/0026_*.sql` (do lệnh sinh ra)
- Modify: `packages/api/src/{types,schemas,text}.ts`, `src/server/db/schema.ts`, `src/server/repo.ts`, `src/server/db/repo/{users,stories}.ts`, `src/server/mock/{profile,users,state,repo}.ts`, `src/server/services/{author,profile}.ts`
- Test: `packages/api/tests/text.test.ts`, `tests/unit/services/author.test.ts`, `tests/unit/services/profile.test.ts`, `tests/db/parity.test.ts`
- Docs: `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (dòng 122, 136, 253, 254)

**Interfaces:**
- Produces:

```ts
// packages/api/src/types.ts
export interface StoryAuthor { kind: 'person' | 'group'; name: string } // name without the leading "Nhóm"
// StoryInput and ProfileInput gain:  author?: StoryAuthor   and   author?: StoryAuthor | null (null clears the default)

// packages/api/src/author-name.ts
export const AUTHOR_NAME_MAX = 50
export function authorLabel(a: StoryAuthor): string            // what readers see and what is stored
export function parseAuthorLabel(label: string): StoryAuthor   // for the forms
export function authorNameError(a: StoryAuthor): string | null

// src/server/repo.ts
// UserRow gains authorName: string | null; StoryPatch gains author?: AuthorRef
updateProfile(userId: string, p: { name?: string; avatarKey?: string | null; authorName?: string | null }): Promise<void>

// src/server/services/profile.ts
export async function getSavedAuthor(viewer: Me | null): Promise<StoryAuthor | null> // the account's default, null when not set
```

- [ ] **Step 1: Viết test thất bại** `packages/api/tests/author-name.test.ts`

```ts
const group = (name: string) => ({ kind: 'group' as const, name })
const person = (name: string) => ({ kind: 'person' as const, name })
it('nhóm thêm chữ Nhóm, cá nhân giữ nguyên', () => {
  expect(authorLabel(group('Mây Trắng'))).toBe('Nhóm Mây Trắng')
  expect(authorLabel(person('Hạ Vy'))).toBe('Hạ Vy')
})
it('gõ sẵn chữ nhóm thì không lặp, kể cả chữ thường và Unicode tách dấu', () => {
  for (const n of ['Nhóm Mây Trắng', 'nhóm  Mây Trắng', 'Nhóm Mây Trắng'.normalize('NFD')]) expect(authorLabel(group(n))).toBe('Nhóm Mây Trắng')
})
it('bỏ khoảng trắng thừa, xuống dòng và ký tự NUL', () => { expect(authorLabel(person('  Hạ\n Vy\0 '))).toBe('Hạ Vy') })
it('tách rồi ghép lại ra đúng tên cũ', () => {
  expect(parseAuthorLabel('Nhóm Mây Trắng')).toEqual(group('Mây Trắng'))
  expect(parseAuthorLabel('Hạ Vy')).toEqual(person('Hạ Vy'))
  // Too short to be a group name of its own, so the form can still save it unchanged.
  expect(parseAuthorLabel('Nhóm A')).toEqual(person('Nhóm A'))
  for (const l of ['Nhóm Mây Trắng', 'Hạ Vy', 'Nhóm A', 'Nhóm']) expect(authorLabel(parseAuthorLabel(l))).toBe(l)
})
it('dài 2–50 ký tự, không tính chữ Nhóm', () => {
  for (const a of [person(''), person('a'), person('x'.repeat(51)), group('Nhóm A'), group('x'.repeat(51))]) expect(authorNameError(a)).toBe('Tên tác giả dài 2–50 ký tự')
  for (const a of [person('ab'), group('x'.repeat(50)), group('Nhóm ab')]) expect(authorNameError(a)).toBeNull()
})
```

Trong `text.test.ts`:

```ts
it('authorRefOf: tên không có chữ Latin vẫn có mã riêng', () => {
  expect(authorRefOf('Hạ Vy').id).toBe('a-ha-vy')
  expect(authorRefOf('墨香').id).not.toBe(authorRefOf('天蚕').id)
})
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/api test`
Expected: FAIL, không tìm thấy `../src/author-name`; hai mã đều là `a-`.

- [ ] **Step 3: Viết `author-name.ts`, kiểu và schema**

`authorLabel` làm sạch (NFC, bỏ `\0`, gom khoảng trắng, trim) trước, rồi mới bỏ chữ "nhóm" đứng đầu và ghép lại. `authorRefOf` dùng `slugify(name) || norm(name)`. Schema dùng chung `storyAuthorSchema` (`name` tối đa 200 ký tự ở tầng schema; giới hạn 50 do service báo bằng tiếng Việt), thêm vào `storyInputSchema` và `profileInputSchema`.

Run: `pnpm --filter @truyenoi/api test`
Expected: PASS.

- [ ] **Step 4: Viết test service thất bại**

`tests/unit/services/author.test.ts` (dùng `U1`, `KHAC` có sẵn; `input` là một `StoryInput` truyện chữ hợp lệ, không có `author`, khai báo đầu tệp):

```ts
it('tạo truyện: ghi tên nhóm; không gửi thì dùng tên mặc định, rồi tới tên hiển thị', async () => {
  expect((await createStory(U1, { ...input, author: { kind: 'group', name: 'Mây Trắng' } })).author).toEqual({ id: 'a-nhom-may-trang', name: 'Nhóm Mây Trắng' })
  expect((await createStory(U1, input)).author.name).toBe('Minh An')
  await updateProfile(U1, { author: { kind: 'group', name: 'Gió Bắc' } })
  expect((await createStory(U1, input)).author.name).toBe('Nhóm Gió Bắc')
})
it('sửa truyện: không gửi author thì giữ nguyên; gửi thì đổi và tìm được theo tên mới', async () => {
  const s = await createStory(U1, { ...input, author: { kind: 'group', name: 'Mây Trắng' } })
  expect((await updateStory(s.id, U1, { description: 'mới' })).author.name).toBe('Nhóm Mây Trắng')
  expect((await getAuthorStory(s.id, U1)).author).toEqual({ kind: 'group', name: 'Mây Trắng' })
  expect((await updateStory(s.id, U1, { author: { kind: 'person', name: 'Hạ Vy' } })).author).toEqual({ id: 'a-ha-vy', name: 'Hạ Vy' })
  const [row] = await getRepo().findStoriesByIds([s.id])
  expect(row.author.name).toBe('Hạ Vy')
})
it('tên tác giả sai độ dài: lỗi ở trường author, không ghi gì', ...) // createStory và updateStory với name 'a': 400, fields { author: 'Tên tác giả dài 2–50 ký tự' }
it('đổi tên mặc định không đổi truyện đã tạo', ...)                  // tạo, updateProfile, findStoryById: tên cũ
```

`tests/unit/services/profile.test.ts`:

```ts
it('tên tác giả mặc định: đặt, giữ khi chỉ đổi tên hiển thị, gỡ bằng null, sai độ dài thì 400', ...)
// getSavedAuthor: null → { kind: 'group', name: 'Gió Bắc' } → vẫn vậy sau updateProfile({ name }) → null
```

`tests/db/parity.test.ts`: đổi `author` của `kiem-tam-id` thành `{ id: 'a-nhom-thu', name: 'Nhóm Thử' }` bằng `updateStory` trên cả hai repo, rồi so `queryStories({ author: 'Nhóm Thử' })` và `searchAuthors('nhom thu', 10)`; khôi phục trạng thái theo cách các test ghi khác trong tệp đang làm.

- [ ] **Step 5: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test services/author.test services/profile.test`
Expected: FAIL, tên tác giả vẫn là "Minh An"; `getSavedAuthor` chưa có.

- [ ] **Step 6: Cột, repo, service**

- `schema.ts`: `authorName: text()` trên `user`, comment nói đây là tên mặc định đã ghép chữ "Nhóm". Chạy `pnpm --filter @truyenoi/web db:generate`; tệp SQL chỉ được có một dòng `ALTER TABLE "user" ADD COLUMN "author_name" text;`.
- Postgres `updateStory`: `author` đổi thành `authorId`, `authorName`, `authorNorm: norm(name)`. Repo giả giữ tên mặc định trong `State.authorNames: Map<string, string>`, giống `avatars`.
- `createStory`: `input.author ?? (await getSavedAuthor(viewer)) ?? { kind: 'person', name: user.name }`, rồi `authorRefOf(authorLabel(...))`. `validateStory` thêm lỗi `author` khi có gửi. `getAuthorStory` trả thêm `author: parseAuthorLabel(s.author.name)`.
- `updateProfile` lưu `authorLabel(author)` hoặc `null`; kiểm tra trước khi ghi bất cứ gì. Phản hồi vẫn là `Me` như cũ.

- [ ] **Step 7: Kiểm**

Run: `pnpm typecheck && pnpm --filter @truyenoi/web test services && pnpm --filter @truyenoi/web test contracts && pnpm test:db`
Expected: PASS. `contracts.test` xanh mà không sửa mẫu nào.

- [ ] **Step 8: Cập nhật spec API và commit**

```bash
git commit -m "feat(author): tên tác giả cá nhân hoặc nhóm, tên mặc định theo tài khoản"
```

---

### Task 3: Ô tác giả ở form truyện và hồ sơ

**Files:**
- Create: `src/components/author/AuthorField.tsx`
- Modify: `src/components/author/StoryForm.tsx`, `src/components/me/ProfileForm.tsx`, `src/app/(site)/tac-gia/truyen/moi/page.tsx`, `src/app/(site)/toi/ho-so/page.tsx`, `src/lib/info-pages.ts:33`
- Test: `tests/unit/components/author.test.tsx`, `tests/unit/components/profile-form.test.tsx` (mới), `tests/e2e/author.spec.ts`
- Docs: spec nền tảng, mục Tôi (6.11), 6.12 "Tạo / sửa truyện" và 7.H

**Interfaces:**
- Consumes: `StoryAuthor`, `authorLabel`, `parseAuthorLabel`, `authorNameError`, `AUTHOR_NAME_MAX`, `getSavedAuthor` từ Task 2.
- Produces:

```tsx
AuthorField({ id, label, value, onChange, error, hint }: { id: string; label: string; value: StoryAuthor; onChange: (a: StoryAuthor) => void; error?: string; hint?: string })
// StoryForm gains author?: StoryAuthor (prefill for a new story). ProfileForm gains author?: StoryAuthor | null (undefined: the account cannot post, no field).
```

- [ ] **Step 1: Viết test thất bại**

```tsx
// author.test.tsx, StoryForm
it('tạo truyện: điền sẵn tên mặc định, đổi sang nhóm thì gửi kind group', async () => {
  render(<StoryForm genres={genres} imageRemaining={1e9} author={{ kind: 'person', name: 'Minh An' }} />)
  expect(screen.getByLabelText('Tên tác giả')).toHaveValue('Minh An')
  fireEvent.click(screen.getByRole('button', { name: 'Nhóm' }))
  fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'Mây Trắng' } })
  expect(screen.getByText('Người đọc thấy: Nhóm Mây Trắng')).toBeInTheDocument()
  // điền tên truyện, chọn thể loại, bấm Tạo truyện
  expect(body).toMatchObject({ author: { kind: 'group', name: 'Mây Trắng' } })
})
it('tên tác giả quá ngắn: báo lỗi ở ô, không gửi', ...)
it('sửa truyện: hiện tác giả của truyện, không phải của tài khoản', ...) // initial.author group: nút Nhóm có aria-pressed true

// profile-form.test.tsx
it('không có quyền đăng truyện thì không có ô tác giả', ...)            // author undefined
it('để trống thì gửi author: null; có tên thì gửi kind và name', ...)
```

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test components/author.test components/profile-form`
Expected: FAIL, không tìm thấy "Tên tác giả".

- [ ] **Step 3: Viết `AuthorField` và gắn vào hai form**

- `Segmented` nhãn "Loại tác giả" với `Cá nhân` / `Nhóm`; `Input` nhãn "Tên tác giả" (`maxLength` 60, để dán "Nhóm …" không bị cắt); dòng "Người đọc thấy: …" chỉ hiện khi chọn Nhóm và tên hợp lệ. Lỗi nối với ô bằng `aria-describedby`.
- Form truyện: đặt ngay dưới "Tên truyện", nhãn khối "Tác giả". Trang `moi` truyền `(await getSavedAuthor(viewer)) ?? parseAuthorLabel(viewer.name)`. Trang sửa đã có `initial.author`.
- Hồ sơ: nhãn khối "Tên tác giả mặc định", gợi ý "Tự điền khi bạn tạo truyện mới. Để trống thì dùng tên hiển thị. Truyện đã tạo không đổi theo." Trang `ho-so` chỉ truyền `author` khi vai trò là `author` hoặc `admin`. Nút "Gỡ ảnh" không gửi `author`.
- `info-pages.ts:33` thêm câu: "Khi tạo truyện, bạn chọn đăng dưới tên cá nhân hay tên nhóm."
- Test cũ "StoryForm nhãn 18+" (tạo truyện) thêm prop `author`, vì ô tác giả giờ bắt buộc.

- [ ] **Step 4: Chạy, phải xanh**

Run: cùng lệnh Step 2. Expected: PASS.

- [ ] **Step 5: E2E** trong `tests/e2e/author.spec.ts`

`tạo truyện dưới tên nhóm`: vai `author`, tạo qua form với tên `Truyện Nhóm ${info.project.name} ${Date.now()}`, chọn Nhóm, tên "Mây Thử". Mở `/truyen/{slug}`, thấy link "Nhóm Mây Thử". Mở lại trang sửa: nút Nhóm đang chọn, ô tên là "Mây Thử". Luôn xóa truyện ở cuối, theo cách `moderation.spec.ts` dọn.

Run: `pnpm e2e author.spec.ts layout.spec.ts`
Expected: PASS ở mọi project.

- [ ] **Step 6: Sửa spec nền tảng và commit**

```bash
git commit -m "feat(author): chọn cá nhân hoặc nhóm khi tạo truyện, tên mặc định ở hồ sơ"
```

---

### Task 4: Cảnh báo trùng tên khi tạo truyện

**Files:**
- Create: `src/app/api/v1/author/same-title/route.ts`
- Modify: `src/server/repo.ts`, `src/server/db/repo/stories.ts`, `src/server/mock/repo.ts`, `src/server/services/author.ts`, `src/components/author/StoryForm.tsx`
- Test: `tests/unit/services/author.test.ts`, `tests/unit/api/role-routes.test.ts`, `tests/unit/components/author.test.tsx`, `tests/db/parity.test.ts`, `tests/e2e/author.spec.ts`
- Docs: `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (bảng `/author`), spec nền tảng 6.12

**Interfaces:**
- Produces:

```ts
// Repo: same normalized title and type, oldest first, only what the viewer may see (same rule as findStoryBySlug).
sameTitleStories(o: { titleNorm: string; type: StoryType; viewer: StoryViewer; limit: number }): Promise<StoryRow[]>
// src/server/services/author.ts
export async function findSameTitle(viewer: Me | null, q: { title: string; type: StoryType }): Promise<StorySummary[]> // at most 5
// GET /api/v1/author/same-title?title=&type=text|comic → StorySummary[]
```

- [ ] **Step 1: Viết test service thất bại**

```ts
it('trùng tên: không phân biệt dấu, hoa thường, khoảng trắng; cùng loại; tối đa 5', async () => {
  const slugs = async (title: string, type: 'text' | 'comic') => (await findSameTitle(U1, { title, type })).map((s) => s.slug)
  expect((await slugs('  mua HA  nam ay ', 'text'))[0]).toBe('mua-ha-nam-ay')
  expect(await slugs('mua ha nam ay', 'text')).toHaveLength(2)
  expect(await slugs('mua ha nam ay', 'comic')).toEqual([])
  expect(await slugs('Mùa Hạ', 'text')).toEqual([]) // whole title, not a part of it
  expect(await slugs('   ', 'text')).toEqual([])
  for (let i = 0; i < 6; i++) await createStory(U1, { ...input, title: 'Sáu Bản' })
  expect(await slugs('Sáu Bản', 'text')).toHaveLength(5)
})
it('truyện chờ duyệt chỉ chủ truyện thấy', async () => {
  await createStory(U1, { ...input, title: 'Bí Mật Chưa Duyệt' })
  expect(await findSameTitle(U1, { title: 'Bí Mật Chưa Duyệt', type: 'text' })).toHaveLength(1)
  expect(await findSameTitle(KHAC, { title: 'Bí Mật Chưa Duyệt', type: 'text' })).toEqual([])
})
```

Trong `role-routes.test.ts`: cookie `reader` nhận 403, `author` nhận 200, `type=audio` nhận 400. Trong `parity.test.ts`: `sameTitleStories` của hai repo trả cùng slug cho `'mua ha nam ay'`.

- [ ] **Step 2: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test services/author.test role-routes`
Expected: FAIL, `findSameTitle` chưa có.

- [ ] **Step 3: Viết repo, service, route**

Postgres dùng lại `visibleTo(viewer)` và `eq(stories.titleNorm, titleNorm)`; repo giả dùng lại `canSee`. Service gọi `requireAuthor` trước, tên rỗng sau `norm` thì trả `[]`. Route theo mẫu `authors/route.ts`.

Run: cùng lệnh Step 2, rồi `pnpm test:db`. Expected: PASS.

- [ ] **Step 4: Viết test form thất bại** trong `author.test.tsx` (`apiFetch` giả trả theo đường dẫn)

```tsx
it('trùng tên: hiện cảnh báo, chưa tạo; bấm Vẫn tạo mới tạo', ...)
// lần 1: chỉ gọi same-title; role alert có "Đã có truyện cùng tên", "Nhóm Mây", link /truyen/x có target _blank; ô đã nhập còn nguyên
// lần 2, nút "Vẫn tạo": POST /api/v1/author/stories đúng một lần
it('đổi tên hoặc loại truyện sau cảnh báo: cảnh báo biến mất và kiểm lại', ...)
it('không trùng thì tạo ngay trong một lần bấm', ...)
it('kiểm tra lỗi mạng thì vẫn tạo', ...)       // same-title reject, POST vẫn được gọi
it('sửa truyện thì không kiểm trùng', ...)      // storyId có: chỉ một lời gọi PATCH
```

- [ ] **Step 5: Chạy, phải đỏ**

Run: `pnpm --filter @truyenoi/web test components/author.test`
Expected: FAIL, form tạo ngay ở lần bấm đầu.

- [ ] **Step 6: Sửa `StoryForm.submit`**

Giữ `warned: { key: string; stories: StorySummary[] } | null` với `key = type + '|' + norm(title)`. Cảnh báo chỉ hiện khi `key` khớp giá trị đang nhập, nên đổi tên là nó tự mất. Khung `role="alert"` đặt ngay trên hàng nút. Chữ: `Đã có truyện cùng tên. Bạn vẫn tạo được nếu đây là bản khác.`, mỗi dòng là link `Tên truyện · Tên tác giả` (`target="_blank" rel="noopener"`). Các test tạo truyện cũ cho `same-title` trả `[]`.

Run: cùng lệnh Step 5. Expected: PASS.

- [ ] **Step 7: E2E** `trùng tên: cảnh báo trước khi tạo`

Vai `author`, `/tac-gia/truyen/moi`, tên "mua ha nam ay", một thể loại, bấm Tạo truyện: thấy cảnh báo có link "Mùa Hạ Năm Ấy", URL chưa đổi, nút là "Vẫn tạo". Không bấm tiếp, để không để lại truyện.

- [ ] **Step 8: Kiểm toàn bộ và commit**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e && pnpm test:db`
Expected: PASS hết. Bước nào không chạy được thì ghi rõ khi báo.

```bash
git commit -m "feat(author): cảnh báo khi tạo truyện trùng tên"
```

**Khi phát hành:** chạy `pnpm db:migrate` trên production trước, xong mới deploy (README, mục "Mỗi lần phát hành").
