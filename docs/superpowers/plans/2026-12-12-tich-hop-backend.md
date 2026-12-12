# Tích hợp backend vào giao diện: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giao diện chạy được với backend thật (`MOCK=0`): đăng nhập, đăng ký, quên và đặt lại mật khẩu, đăng xuất bằng Better Auth; ảnh và audio nén trên trình duyệt rồi tải thật lên kho S3; ảnh đã lưu xem trước đúng URL; e2e chạy được trên DB đã seed.

**Architecture:** Chế độ giả (`MOCK=1`) giữ nguyên server action và cookie `mock_role`. Ở `MOCK=0`, component gọi Better Auth qua SDK trình duyệt (`better-auth/react`), để route `/api/auth/*` giữ giới hạn tốc độ sẵn có và đặt cookie. Trang (Server Component) đọc chế độ bằng `isMockMode()` và truyền xuống component bằng prop `backend`; component không import `@/server`. Nén ảnh dùng canvas của trình duyệt, nén audio dùng Web Audio để giải mã và `@breezystack/lamejs` để mã hóa MP3.

**Tech Stack:** Next.js 16.5.1, React 19.3, TypeScript strict, zod 4, Better Auth 1.7.30 (client `better-auth/react`), `@breezystack/lamejs`, `@sentry/nextjs`, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-11-truyen-backend-design.md` mục 8 (nguồn chính), mục "Việc của giai đoạn tích hợp" trong `README.md`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` mục 5a (nén ảnh, audio) và 6.11 (màn đăng nhập), `docs/superpowers/specs/2026-12-10-truyen-api-design.md` mục upload.

## Global Constraints

- `MOCK=1`: mọi hành vi và mọi e2e hiện có giữ nguyên, không sửa assertion. Form đăng nhập ở chế độ giả vẫn gọi server action trong `src/app/(site)/auth-actions.ts`.
- `src/components/**` và `src/lib/**` không import `@/server` (lint chặn). Trang truyền `backend: boolean` (`!isMockMode()`) và các giá trị server khác xuống bằng prop.
- Better Auth chỉ gọi từ client qua `authClient` trong `src/lib/auth-client.ts`. Tên hàm đã đối chiếu bản 1.7.30: `signIn.email`, `signUp.email`, `signIn.social`, `requestPasswordReset`, `resetPassword`, `signOut`, `getSession`. Mọi hàm trả `{ data, error }`, `error` có `status`, `code`, `message`.
- Ảnh: xuất `image/webp`, rộng tối đa `1000`px, không phóng to, chất lượng thử lần lượt `0.75`, `0.6`, `0.45` tới khi không vượt `LIMITS[kind]` (`src/lib/upload.ts`: bìa 2MB, trang 1MB). Chiều cao sau khi thu tối đa `16383`px (giới hạn của WebP).
- Audio: xuất `audio/mpeg`, MP3 `64` kbps mono, `44100` Hz, tối đa 30MB. Audio dài hơn `MAX_AUDIO_SEC = Math.floor(LIMITS.audio * 8 / 64000)` giây (3932 giây) bị từ chối trước khi giải mã.
- PUT lên URL presign gửi header `content-type` đúng `CONTENT_TYPES[kind]`, vì chữ ký S3 có Content-Type.
- Presign bị giới hạn 120 lần mỗi 60 giây. Gặp 429 thì chờ `15_000` ms rồi thử lại, tối đa 4 lần thử lại. Chương tối đa `MAX_CHAPTER_PAGES` (300) trang (`src/lib/api/schemas.ts`).
- Chữ trên giao diện tiếng Việt, comment tiếng Anh chỉ giải thích lý do. Icon `@phosphor-icons/react`. Primitive shadcn trong `src/components/ui/`. Vùng chạm ≥ 44px, nút icon có `aria-label`, không bỏ focus.
- Thay đổi hành vi: test đỏ trước rồi mới code. Test e2e đỏ thì sửa component, không sửa assertion.
- Mỗi task một commit riêng, Conventional Commits, tiêu đề tiếng Việt, thân ghi lý do và những gì cố ý chưa làm. Không `--no-verify`. Task nào làm xong một dòng trong "Việc của giai đoạn tích hợp" (`README.md`) thì xóa dòng đó trong cùng commit.
- Trước khi báo xong mỗi task: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`. Task chạm backend chạy thêm `pnpm test:db` (cần `docker compose up -d --wait`).

## Không làm trong kế hoạch này

- Thông báo của truyện đã xóa hoặc gộp dẫn tới 404: chờ endpoint đánh dấu đã đọc (spec backend mục 8, hợp đồng còn thiếu).
- Ẩn khối đổi vai trò khi `MOCK=0`: đã có (`src/app/(site)/toi/page.tsx:38`). Task 8 chỉ xóa dòng README.
- Thêm e2e `MOCK=0` vào CI: cần Postgres và S3 trong CI, để sau.
- Cắt tự động ảnh truyện tranh dài quá 16383px thành nhiều trang: báo lỗi, tác giả tự cắt.

## Review Focus

1. Ảnh truyện tranh dạng dải dài (ví dụ 690×20000): sau khi thu vẫn cao hơn 16383px, WebP không mã hóa được. Người dùng phải thấy lỗi rõ, không phải tệp hỏng. Test ở Task 2 (`fitSize`).
2. Trình duyệt không mã hóa được WebP (`toBlob` trả PNG, ví dụ Safari cũ): không được tải PNG lên dưới nhãn WebP. Báo lỗi gợi ý trình duyệt khác. Test ở Task 2.
3. Audio rất dài (vài giờ WAV): giải mã cả tệp làm tab hết bộ nhớ. Phải từ chối trước khi giải mã, dựa trên độ dài đọc từ metadata. Test ở Task 3.
4. Liên kết đặt lại mật khẩu hết hạn (`?error=INVALID_TOKEN`) hoặc thiếu token: hiện lỗi và link "Gửi lại liên kết", không hiện form. Test ở Task 7.
5. Đăng nhập sai nhiều lần bị Better Auth trả 429: hiện câu tiếng Việt, không hiện mã lỗi tiếng Anh. Test ở Task 5.

---

### Task 1: Xem trước ảnh đã lưu bằng URL ghép từ khóa

Spec ghi `NEXT_PUBLIC_MEDIA_BASE_URL`. Kế hoạch này cố ý không thêm biến đó: biến `NEXT_PUBLIC_*` bị đóng cứng lúc build, nên image Docker phải build lại khi đổi máy chủ media, và phải khai hai biến cùng giá trị. Thay vào đó trang tính URL ở server bằng `mediaUrl` đã có, đọc `MEDIA_BASE_URL` lúc chạy. Mục đích của spec (không dùng khóa làm `src`) giữ nguyên.

**Files:**
- Modify: `src/server/media-url.ts`
- Modify: `src/components/author/StoryForm.tsx`, `src/components/author/ChapterForm.tsx`
- Modify: `src/app/(site)/tac-gia/truyen/[id]/sua/page.tsx`, `src/app/(site)/tac-gia/chuong/[chapterId]/sua/page.tsx`, `src/app/(site)/tac-gia/truyen/[id]/page.tsx`
- Test: `tests/unit/media-url.test.ts` (mới), `tests/unit/components/author.test.tsx`

**Interfaces:**
- Produces: `previewUrl(key: string): string` trong `src/server/media-url.ts`. Chế độ giả trả nguyên `key` (khóa giả đã là đường dẫn `/mock/...`); `MOCK=0` trả `mediaUrl(key)`.
- Produces: prop `coverUrl?: string | null` của `StoryForm` (ảnh bìa ban đầu); prop `pageUrls?: string[]` của `ChapterForm`, cùng thứ tự với `initial.pageKeys`.

- [ ] **Step 1: Viết test đỏ**

```ts
// tests/unit/media-url.test.ts
vi.mock('@/server/env', () => ({ serverEnv: () => ({ mediaBaseUrl: 'https://media.example' }) }))
it('chế độ giả trả nguyên khóa', () => { vi.stubEnv('MOCK', '1'); expect(previewUrl('/mock/covers/a.svg')).toBe('/mock/covers/a.svg') })
it('backend ghép MEDIA_BASE_URL với khóa', () => { vi.stubEnv('MOCK', '0'); expect(previewUrl('cover/a.webp')).toBe('https://media.example/cover/a.webp') })
```

Trong `author.test.tsx`:
- `StoryForm` có `coverUrl="https://media.example/cover/a.webp"`: ảnh bìa xem trước có `src` đó.
- `ChapterForm` truyện tranh có `initial.pageKeys=['page/a.webp']`, `pageUrls=['https://media.example/page/a.webp']`: `img` "Trang 1" có `src` là URL; bấm đăng thì body gửi `pageKeys: ['page/a.webp']`.

- [ ] **Step 2: Chạy `pnpm test tests/unit/media-url.test.ts tests/unit/components/author.test.tsx`**, thấy đỏ (hàm và prop chưa có).
- [ ] **Step 3: Code.** `StoryForm` lấy `preview` ban đầu từ `coverUrl`, không còn từ `initial.coverKey`. `ChapterForm` dựng `PageItem` ban đầu là `{ key, src: pageUrls?.[i] ?? key }`. Trang sửa truyện truyền `coverUrl={initial.coverKey && previewUrl(initial.coverKey)}`; trang sửa chương truyền `pageUrls={ctx.input.pageKeys?.map(previewUrl)}`; trang quản lý truyện dùng `summary?.coverUrl ?? (story.coverKey ? previewUrl(story.coverKey) : '/cover-placeholder.svg')`.
- [ ] **Step 4: Chạy lại test ở Step 2**, xanh. Chạy bộ kiểm đầy đủ (Global Constraints).
- [ ] **Step 5: Commit** `fix(author): xem trước ảnh đã lưu bằng URL của kho, không dùng khóa làm src`. Thân ghi lý do không dùng `NEXT_PUBLIC_MEDIA_BASE_URL`.

### Task 2: Nén ảnh WebP trên trình duyệt

**Files:**
- Create: `src/components/author/compress.ts`
- Modify: `src/components/author/uploadFile.ts`, `src/components/author/StoryForm.tsx`, `src/components/author/PageUploader.tsx`
- Test: `tests/unit/compress.test.ts` (mới), `tests/unit/uploadFile.test.ts`, `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Produces (`compress.ts`): `fitSize(width: number, height: number): { width: number; height: number }`, thu về rộng ≤ 1000, giữ tỉ lệ, làm tròn, ném `Error('Ảnh quá dài, hãy cắt thành nhiều ảnh nhỏ hơn')` khi chiều cao sau khi thu > 16383. `compressImage(file: Blob, kind: 'cover' | 'page'): Promise<Blob>`: `createImageBitmap` → canvas cỡ `fitSize` → `toBlob('image/webp', q)` với q theo Global Constraints; blob trả về không phải `image/webp` thì ném `Error('Trình duyệt này không nén được ảnh WebP. Hãy dùng Chrome, Edge hoặc Firefox.')`.
- Produces (`uploadFile.ts`): `uploadFile(kind: UploadKind, file: Blob, remainingBytes: number, storyId?: string): Promise<string>`. Nhận blob đã nén; PUT có header `content-type: CONTENT_TYPES[kind]`. Xóa `ASSUMED_TYPE` và comment `shortcut:` của nó, dùng `CONTENT_TYPES` của `src/lib/upload.ts`.

- [ ] **Step 1: Viết test đỏ**
  - `compress.test.ts`: `fitSize(2000, 3000)` là `{ width: 1000, height: 1500 }`; `fitSize(800, 1200)` giữ nguyên; `fitSize(690, 20000)` ném "Ảnh quá dài". `compressImage` với `createImageBitmap` giả (trả `{ width: 10, height: 10, close() {} }`) và `HTMLCanvasElement.prototype.getContext`/`toBlob` giả trả `new Blob([], { type: 'image/png' })`: reject với "không nén được ảnh WebP".
  - `uploadFile.test.ts`: presign 200 rồi PUT; lời gọi PUT có `headers` với `content-type` là `image/webp` (kind `page`) và `audio/mpeg` (kind `audio`).
  - `author.test.tsx`: thêm `vi.mock('@/components/author/compress', ...)`. `StoryForm` chọn ảnh bìa: `compressImage` được gọi với `(file, 'cover')` và `uploadFile` nhận blob nó trả về. Test cũ giữ nguyên assertion.
  - `tests/e2e/author.spec.ts`, test mới "ảnh bìa PNG được nén WebP trước khi tải lên": `setInputFiles` một PNG 1200×1600 sinh trong test (Buffer PNG một màu), chờ request PUT tới `/api/v1/mock-upload/`; header `content-type` là `image/webp`, 4 byte đầu body là `RIFF` và byte 8–11 là `WEBP`.
- [ ] **Step 2: Chạy các test trên**, thấy đỏ.
- [ ] **Step 3: Code** theo Interfaces. `StoryForm.pickCover` và `PageUploader.add` gọi `compressImage` trước `uploadFile`, dùng `blob.size` cho phần hạn mức còn lại, giữ blob URL của blob đã nén cho xem trước. Đóng `ImageBitmap` sau khi vẽ. Chữ "Đang tải lên…" giữ nguyên.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ cộng `pnpm test:db`. Kiểm tay `MOCK=0 pnpm dev`: tác giả `minhan@example.com` đổi ảnh bìa, lưu, ảnh hiện ở trang truyện. Trình duyệt PUT từ `localhost:3000` sang RustFS `localhost:9000` là request khác origin; nếu bị chặn CORS thì `ensureBucket()` (`src/server/storage.ts`) đặt CORS cho bucket dev (origin `SITE_URL`, method `PUT`, header `content-type`), kèm test trong `tests/db/`.
- [ ] **Step 5: Commit** `feat(author): nén ảnh bìa và trang truyện sang WebP trên trình duyệt`. Thân ghi: không tự cắt ảnh dài, trình duyệt không mã hóa WebP thì báo lỗi. README: chuyển dòng "CORS của R2 … `content-type`" vào bước 2 (Cloudflare R2) của danh sách deploy.

### Task 3: Nén audio MP3 64kbps mono trên trình duyệt

**Files:**
- Modify: `package.json` (chuyển `@breezystack/lamejs` sang `dependencies` bằng `pnpm add @breezystack/lamejs`)
- Modify: `src/components/author/compress.ts`, `src/components/author/AudioField.tsx`
- Test: `tests/unit/compress.test.ts`, `tests/unit/components/author.test.tsx`, `tests/e2e/author.spec.ts`

**Interfaces:**
- Consumes: `uploadFile` của Task 2.
- Produces (`compress.ts`): `MAX_AUDIO_SEC: number` (Global Constraints). `readDuration(file: Blob): Promise<number>` (chuyển từ `AudioField.tsx` sang, giữ nguyên thân). `encodeMp3(samples: Float32Array, sampleRate: number): Promise<Blob>`: mono, 64 kbps, mã hóa theo khối `1152 * 256` mẫu và nhường event loop (`setTimeout 0`) giữa các khối để trang không đứng. `compressAudio(file: Blob): Promise<Blob>`: giải mã bằng `OfflineAudioContext(1, 1, 44100).decodeAudioData` (trình duyệt tự đổi về 44100 Hz), trộn các kênh về mono bằng trung bình, rồi `encodeMp3`.

- [ ] **Step 1: Viết test đỏ**
  - `compress.test.ts`: `encodeMp3` với 1 giây sóng sin 440 Hz ở 44100 Hz cho blob `audio/mpeg`, cỡ trong khoảng `7000`–`10000` byte, byte đầu `0xFF` và byte thứ hai có 3 bit cao bằng `0b111`. `MAX_AUDIO_SEC` bằng `3932`.
  - `author.test.tsx`: `AudioField` với `readDuration` giả trả `4000`: hiện alert "Audio dài quá 65 phút, vượt 30MB sau khi nén", không gọi `compressAudio` và `uploadFile`. Với `readDuration` trả `60` và `compressAudio` trả blob 500 byte: `uploadFile` nhận blob đó, bản nháp ghi `sizeBytes: 500` và tên tệp đổi đuôi thành `.mp3`.
  - `tests/e2e/author.spec.ts`, test "tệp WAV được nén MP3 trước khi tải lên": sinh WAV 1 giây (PCM 16-bit, 44100 Hz, mono) trong test, chọn ở ô audio của chương mới truyện chữ; PUT tới `/api/v1/mock-upload/` có `content-type: audio/mpeg` và byte đầu body là `0xFF` hoặc `ID3`.
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code** theo Interfaces. `AudioField.pick`: kiểm đuôi → `readDuration` → quá `MAX_AUDIO_SEC` thì báo lỗi → `compressAudio` → `uploadFile('audio', blob, remaining)`. Trong lúc nén, chữ trên ô là "Đang nén…", lúc tải là "Đang tải lên…". Nhập `@breezystack/lamejs` bằng `import()` để chỉ tải khi cần.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ.
- [ ] **Step 5: Commit** `feat(author): nén audio chương sang MP3 64kbps mono trên trình duyệt`. Thân ghi: luôn nén lại cả tệp MP3 có sẵn để đúng 64kbps; nén chạy trên luồng chính (chia khối), chưa dùng Web Worker.

### Task 4: Tải nhiều trang truyện tranh: chờ khi bị giới hạn, chặn quá 300 trang

**Files:**
- Modify: `src/components/author/uploadFile.ts`, `src/components/author/PageUploader.tsx`
- Test: `tests/unit/uploadFile.test.ts`, `tests/unit/components/author.test.tsx`

**Interfaces:**
- Consumes: `uploadFile`, `compressImage` (Task 2).
- Produces: `uploadFile(kind, file, remainingBytes, storyId?, onWait?: () => void): Promise<string>`. Presign trả `ApiClientError` có `status === 429` thì gọi `onWait`, chờ `RETRY_MS = 15_000`, thử lại; hết 4 lần thử lại thì ném lỗi của lần cuối.

- [ ] **Step 1: Viết test đỏ**
  - `uploadFile.test.ts` dùng `vi.useFakeTimers()`: presign 429 một lần rồi 200 → resolve khóa, presign gọi 2 lần, `onWait` gọi 1 lần. Presign 429 năm lần → reject với "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút", presign gọi 5 lần.
  - `author.test.tsx`: `PageUploader` có sẵn 299 trang, thả 3 ảnh: `uploadFile` gọi 1 lần, alert có "Chương tối đa 300 trang, đã bỏ qua 2 ảnh". Khi `onWait` được gọi, nút chọn tệp đọc "Đang chờ máy chủ…".
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code** theo Interfaces. `PageUploader.add` cắt danh sách tệp ảnh còn `MAX_CHAPTER_PAGES - pages.length` trước khi tải.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ.
- [ ] **Step 5: Commit** `feat(author): tải trang truyện tranh chờ rồi thử lại khi presign bị giới hạn`.

### Task 5: Đăng nhập bằng Better Auth (email và Google)

**Files:**
- Create: `src/lib/auth-client.ts`, `src/lib/auth-errors.ts`
- Modify: `src/components/auth/AuthForm.tsx`, `src/app/(site)/dang-nhap/page.tsx`, `src/app/(site)/dang-ky/page.tsx`, `src/server/auth-policy.ts`, `src/app/(site)/auth-actions.ts`
- Test: `tests/unit/auth-errors.test.ts` (mới), `tests/unit/auth-policy.test.ts`, `tests/unit/components/auth.test.tsx`, test của `auth-actions` (thêm vào `tests/unit/session.test.ts` hoặc file mới `tests/unit/auth-actions.test.ts`)

**Interfaces:**
- Produces: `authClient` trong `src/lib/auth-client.ts` = `createAuthClient()` của `better-auth/react` (baseURL mặc định là origin hiện tại).
- Produces: `authErrorText(e: { status: number; code?: string }): string` trong `src/lib/auth-errors.ts`. Bảng:
  - `INVALID_EMAIL_OR_PASSWORD` → "Email hoặc mật khẩu không đúng."
  - `USER_ALREADY_EXISTS`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` → "Email này đã có tài khoản. Hãy đăng nhập hoặc dùng \"Quên mật khẩu\"."
  - `PASSWORD_TOO_SHORT` → "Mật khẩu cần ít nhất 8 ký tự."
  - `PASSWORD_TOO_LONG` → "Mật khẩu tối đa 128 ký tự."
  - `INVALID_EMAIL` → "Email không hợp lệ."
  - `INVALID_TOKEN` → "Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ."
  - `status === 429` (mọi mã) → "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút."
  - còn lại → "Có lỗi xảy ra, vui lòng thử lại"
- Produces: `oauthErrorText(code: string): string` trong `src/server/auth-policy.ts`: `account_not_linked` và `ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL` → `LINK_BLOCKED_MESSAGE`; mã khác → "Đăng nhập Google không thành công, vui lòng thử lại."
- Produces: `AuthForm` props `{ mode, next, backend: boolean, google: boolean, notice?: string | null }`. `notice` là lỗi từ trang (Google) hiện trong vùng `role="alert"` khi chưa có lỗi khác.
- Trang `dang-nhap`, `dang-ky` truyền `backend={!isMockMode()}`, `google={!isMockMode() && !!serverEnv().google}`; trang đăng nhập đọc `searchParams.error` (chuỗi) và truyền `notice={error ? oauthErrorText(error) : null}`.

- [ ] **Step 1: Viết test đỏ**
  - `auth-errors.test.ts`: mỗi dòng bảng trên, cộng `{ status: 429, code: 'INVALID_EMAIL_OR_PASSWORD' }` ra câu 429.
  - `auth-policy.test.ts`: hai mã ra `LINK_BLOCKED_MESSAGE`, `'state_not_found'` ra câu chung.
  - `auth.test.tsx` (mock `@/lib/auth-client`): `backend` + login, điền email/mật khẩu, bấm "Đăng nhập" → `authClient.signIn.email` nhận `{ email, password }`; trả `{ error: { status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' } }` thì alert là "Email hoặc mật khẩu không đúng." và ô email giữ giá trị; trả `{ data: {} }` thì `window.location.assign` được gọi với `next`. `google={false}`: nút Google bị khóa (giữ assertion cũ). `google` bật: bấm nút → `signIn.social` nhận `{ provider: 'google', callbackURL: '/tu-truyen', errorCallbackURL: '/dang-nhap?next=%2Ftu-truyen' }`. `notice="X"` → alert hiện "X".
  - `auth-actions`: với `MOCK=0`, `signIn` ném lỗi, không đặt cookie.
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code.** `AuthForm` chọn hàm cho `useActionState`: `backend` thì một hàm client cùng chữ ký `(AuthState, FormData) => Promise<AuthState>` gọi `authClient.signIn.email`, thành công thì `window.location.assign(next)` (tải lại cả trang để Server Component đọc phiên mới); không thì server action `signIn` như cũ. Chế độ đăng ký ở task này vẫn đi đường cũ nếu `!backend`. `signIn` trong `auth-actions.ts` ném `Error('signIn chỉ dùng được ở chế độ dữ liệu giả')` khi `!isMockMode()`, như `setMockRole`.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ. Kiểm tay với `MOCK=0 pnpm dev`: đăng nhập `minhan@example.com` / `matkhau-dev` vào được `/tac-gia`; sai mật khẩu hiện câu tiếng Việt.
- [ ] **Step 5: Commit** `feat(auth): form đăng nhập gọi Better Auth khi chạy backend thật`. Xóa dòng README về `account_not_linked`.

### Task 6: Đăng ký bằng Better Auth

**Files:**
- Modify: `src/components/auth/AuthForm.tsx`
- Test: `tests/unit/components/auth.test.tsx`, `tests/e2e/auth.spec.ts` (test mới, chế độ giả)

**Interfaces:**
- Consumes: `authClient`, `authErrorText` (Task 5).
- Màn đăng ký có thêm ô "Tên hiển thị" (`name="name"`, `autoComplete="nickname"`, bắt buộc, tối đa 50 ký tự) ở cả hai chế độ; chế độ giả bỏ qua giá trị. Lý do: Better Auth bắt buộc `name`, và tên hiện công khai ở bình luận nên không được lấy từ email.

- [ ] **Step 1: Viết test đỏ**
  - `auth.test.tsx`: `backend` + register, điền tên/email/mật khẩu → `authClient.signUp.email` nhận `{ name, email, password }`; tên rỗng → alert "Vui lòng nhập tên hiển thị.", không gọi SDK; trả `USER_ALREADY_EXISTS` → alert câu tương ứng; thành công → `window.location.assign(next)`.
  - `auth.spec.ts`: "đăng ký hiện ô tên hiển thị" ở `/dang-ky`, `getByLabel('Tên hiển thị')` thấy được.
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code.** Hàm client cho đăng ký giống đăng nhập, gọi `signUp.email`. Kiểm tên rỗng ở client trước khi gọi.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ. Kiểm tay `MOCK=0`: đăng ký email mới rồi thấy tên ở `/toi`.
- [ ] **Step 5: Commit** `feat(auth): đăng ký tài khoản bằng Better Auth, thêm ô tên hiển thị`.

### Task 7: Quên mật khẩu và đặt lại mật khẩu

**Files:**
- Modify: `src/components/auth/ForgotForm.tsx`, `src/app/(site)/quen-mat-khau/page.tsx`
- Create: `src/components/auth/ResetForm.tsx`, `src/app/(site)/dat-lai-mat-khau/page.tsx`
- Test: `tests/unit/components/auth.test.tsx`, `tests/e2e/auth.spec.ts`

**Interfaces:**
- Consumes: `authClient`, `authErrorText` (Task 5).
- Produces: `ForgotForm({ backend }: { backend: boolean })`. `backend` thì gọi `authClient.requestPasswordReset({ email, redirectTo: '/dat-lai-mat-khau' })`; thành công hiện đúng câu xác nhận hiện có (không cho biết email có tồn tại); lỗi hiện `authErrorText` trong `role="alert"`.
- Produces: `ResetForm({ token, error }: { token: string | null; error: string | null })`. Trang `/dat-lai-mat-khau` (title "Đặt lại mật khẩu · Truyện Ơi", `robots` noindex như các trang auth) đọc `token`, `error` từ `searchParams`. Có `error` hoặc thiếu `token`: hiện "Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ." và link "Gửi lại liên kết" tới `/quen-mat-khau`, không có form. Có token: ô "Mật khẩu mới" (`autoComplete="new-password"`), nút "Đặt lại mật khẩu"; gọi `authClient.resetPassword({ newPassword, token })`; thành công hiện "Đã đặt lại mật khẩu." và link "Đăng nhập" tới `/dang-nhap`.

- [ ] **Step 1: Viết test đỏ**
  - `auth.test.tsx`: `ForgotForm backend` gọi `requestPasswordReset` với `redirectTo: '/dat-lai-mat-khau'`, rồi status chứa email. `ResetForm` với `error: 'INVALID_TOKEN'` và với `token: null`: thấy câu lỗi và link "Gửi lại liên kết", không có ô mật khẩu. `ResetForm` có token: gọi `resetPassword({ newPassword: 'matkhau-moi', token: 't' })`; trả `PASSWORD_TOO_SHORT` → alert "Mật khẩu cần ít nhất 8 ký tự."; thành công → thấy "Đã đặt lại mật khẩu.".
  - `auth.spec.ts`: `/dat-lai-mat-khau` không token hiện link "Gửi lại liên kết". Test "quên mật khẩu chỉ hiện xác nhận" giữ nguyên.
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code** theo Interfaces. Trang quên mật khẩu truyền `backend={!isMockMode()}`.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ cộng `pnpm test:db`. Kiểm tay `MOCK=0` (SMTP trống nên mail in ra log): xin liên kết, mở URL trong log, đặt mật khẩu mới, đăng nhập lại được.
- [ ] **Step 5: Commit** `feat(auth): quên và đặt lại mật khẩu bằng Better Auth`. Xóa dòng README về `redirectTo`.

### Task 8: Đăng xuất và làm mới cookie phiên

**Files:**
- Create: `src/components/me/SignOutButton.tsx`, `src/components/shell/SessionRefresh.tsx`
- Modify: `src/app/(site)/toi/page.tsx`, `src/app/(site)/layout.tsx`, `src/app/(site)/auth-actions.ts`, `src/server/session.ts`
- Test: `tests/unit/components/auth.test.tsx` (hoặc file mới `tests/unit/components/sign-out.test.tsx`), `tests/unit/session-viewer.test.ts` hoặc file test backend viewer đang có, `tests/unit/auth-actions.test.ts`

**Interfaces:**
- Consumes: `authClient` (Task 5).
- Produces: `SignOutButton({ backend }: { backend: boolean })`, giữ đúng giao diện nút "Đăng xuất" hiện có (class `ITEM` chuyển theo). `backend`: `await authClient.signOut()` rồi `window.location.assign('/')`; không thì `<form action={signOut}>` như cũ.
- Produces: `SessionRefresh()`: client component, `useEffect` gọi `authClient.getSession()` một lần khi mount, không render gì. Layout `(site)` render nó khi `!isMockMode() && viewer`.
- `backendViewer` trong `src/server/session.ts` gọi `getSession({ headers, query: { disableRefresh: true } })`. Lý do: Server Component không đặt được cookie; nếu nó gia hạn phiên trong DB thì lời gọi `/api/auth/get-session` của trình duyệt thấy phiên còn mới và không gửi lại cookie, cookie hết hạn sau 7 ngày dù phiên còn dùng.
- `signOut` trong `auth-actions.ts` ném lỗi khi `!isMockMode()`.

- [ ] **Step 1: Viết test đỏ**
  - `SignOutButton backend`: bấm → `authClient.signOut` gọi, rồi `window.location.assign('/')`.
  - `SessionRefresh`: render → `authClient.getSession` gọi đúng 1 lần.
  - `backendViewer` (mock `@/server/auth`): `getSession` nhận `query: { disableRefresh: true }`.
  - `auth-actions`: `MOCK=0` thì `signOut` ném lỗi.
- [ ] **Step 2: Chạy test**, thấy đỏ.
- [ ] **Step 3: Code** theo Interfaces.
- [ ] **Step 4: Chạy lại test**, xanh; bộ kiểm đầy đủ. Kiểm tay `MOCK=0`: đăng xuất ở `/toi` về trang chủ là khách; DevTools thấy request `/api/auth/get-session` khi tải trang lúc đã đăng nhập.
- [ ] **Step 5: Commit** `feat(auth): đăng xuất bằng Better Auth và làm mới cookie phiên từ trình duyệt`. Xóa ba dòng README: ẩn khối đổi vai trò (đã có), server action giả còn chạy khi `MOCK=0`, phiên Better Auth không gia hạn cookie.

### Task 9: Chạy e2e với `MOCK=0` trên DB đã seed

**Files:**
- Modify: `playwright.config.ts`, `scripts/seed.ts` (thêm một độc giả vào `DEV_LOGINS`: độc giả đầu tiên trong `mockDb.users`)
- Create: `tests/e2e/roles.ts`, `tests/e2e/global-setup.ts`
- Modify: các spec đang `addCookies` `mock_role` (`admin.spec.ts`, `app-fit.spec.ts`, `author.spec.ts`), `.gitignore` (`tests/e2e/.auth/`), `README.md`
- Modify: component nào làm test đỏ (theo Step 3)

**Interfaces:**
- Produces: `BACKEND: boolean` (`process.env.MOCK === '0'`) và `asRole(context: BrowserContext, baseURL: string, role: 'reader' | 'author' | 'admin'): Promise<void>` trong `tests/e2e/roles.ts`. Chế độ giả: thêm cookie `mock_role` như bây giờ. `BACKEND`: thêm cookie từ `tests/e2e/.auth/<role>.json`.
- Produces: `global-setup.ts` chỉ chạy khi `BACKEND`: đăng nhập ba tài khoản seed (`matkhau-dev`) bằng `request.post('/api/auth/sign-in/email')` có header `origin` là baseURL, lưu `storageState` vào `tests/e2e/.auth/<role>.json`. Ba request nằm trong giới hạn 3 lần mỗi 10 giây của Better Auth.
- `playwright.config.ts`: khi `MOCK=0`, `webServer.env.SITE_URL` là `http://localhost:3100` (Origin phải khớp `trustedOrigins` và `assertSameOrigin`); khi giả giữ `http://localhost:3000`.

- [ ] **Step 1:** Đổi `beforeEach` dùng `context.addCookies(mock_role)` sang `asRole(...)`, không đổi assertion. Chạy `pnpm e2e` ở chế độ giả: vẫn xanh như trước.
- [ ] **Step 2:** `docker compose up -d --wait && pnpm db:migrate && pnpm db:seed`, rồi `MOCK=0 pnpm e2e` (Git Bash). Ghi danh sách test đỏ.
- [ ] **Step 3:** Với từng test đỏ, dùng superpowers:systematic-debugging. Lỗi của component hoặc service: viết unit test đỏ, sửa, commit riêng (`fix(<scope>): ...`). Test chỉ đúng với dữ liệu giả (ví dụ đăng nhập bằng mật khẩu bất kỳ, URL canonical `localhost:3000` trong `seo.spec.ts`): `test.skip(BACKEND, '<lý do>')`, kèm test tương đương cho backend nếu hành vi đáng kiểm (đăng nhập bằng tài khoản seed rồi quay lại `next`). Không sửa assertion để test xanh.
- [ ] **Step 4:** Seed lại rồi chạy `MOCK=0 pnpm e2e` tới khi xanh (tính cả test bỏ qua có lý do). Chạy lại `pnpm e2e` chế độ giả. Bộ kiểm đầy đủ cộng `pnpm test:db`.
- [ ] **Step 5: Commit** `test(e2e): chạy e2e trên backend thật với DB đã seed` (phần hạ tầng; các bản sửa ở Step 3 đã commit riêng). README mục Backend thêm cách chạy: seed lại trước mỗi lần chạy vì test ghi vào DB; không để server chế độ giả nào chạy ở cổng 3100 (Playwright dùng lại server có sẵn). Xóa dòng README "Chạy e2e với `MOCK=0`".

### Task 10: Sentry phía trình duyệt

**Files:**
- Create: `src/instrumentation-client.ts`
- Modify: `src/instrumentation.ts` (bỏ comment "browser side waits"), `.env.example`, `README.md`

**Interfaces:**
- `src/instrumentation-client.ts`: `NEXT_PUBLIC_SENTRY_DSN` có giá trị thì `Sentry.init({ dsn, tracesSampleRate: 0 })`; export `onRouterTransitionStart = Sentry.captureRouterTransitionStart`. Đọc `node_modules/next/dist/docs/app/api-reference/file-conventions/instrumentation-client.md` trước. Biến được đóng cứng lúc build, ghi rõ trong `.env.example` và bảng biến của README (đặt ở Vercel trước khi build, cùng giá trị `SENTRY_DSN`).

- [ ] **Step 1:** Không có hành vi kiểm được bằng unit test (chỉ khởi tạo SDK khi có DSN); bỏ bước test đỏ, ghi lý do trong thân commit.
- [ ] **Step 2: Code** theo Interfaces.
- [ ] **Step 3:** Bộ kiểm đầy đủ. `pnpm build` không có DSN vẫn qua; có DSN giả (`NEXT_PUBLIC_SENTRY_DSN=https://k@o0.ingest.sentry.io/0 pnpm build`) cũng qua.
- [ ] **Step 4: Commit** `feat(ops): báo lỗi trình duyệt lên Sentry khi có DSN`. Xóa dòng README "Sentry phía trình duyệt".
