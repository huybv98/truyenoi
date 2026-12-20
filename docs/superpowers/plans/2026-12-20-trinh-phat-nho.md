# Trình phát nhỏ và nghe khi tắt màn hình Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nghe audio liền mạch khắp site: một trình phát toàn cục ở root layout, thanh trình phát nhỏ ở đáy trang, tự sang chương khi đang ở trang khác, điều khiển từ màn hình khoá qua Media Session.

**Architecture:** `ListenSessionProvider` (đã có, đang nằm ở layout màn nghe) trở thành nơi giữ toàn bộ trạng thái phát: `nowPlaying`, listener của `<audio>`, lưu vị trí, xử lý hết chương. Nó chuyển lên root layout. `AudioPlayer` (màn nghe) chỉ còn là giao diện đọc state từ provider. `MiniPlayer` và `useMediaSession` là hai giao diện khác của cùng state đó.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, zod, Tailwind v4, Vitest + Testing Library, Playwright, `@phosphor-icons/react`.

**Spec:** `docs/superpowers/specs/2026-12-20-trinh-phat-nho-design.md`

## Global Constraints

- `/api/v1` chỉ đổi kiểu thêm; trường mới phía client có mặc định để server cũ vẫn đọc được.
- JSON từ mạng là `unknown`, chỉ `apiFetch` định hình bằng schema zod; không `as T`.
- Icon chỉ `@phosphor-icons/react`; màu chỉ từ biến theme; nút icon có `aria-label`; vùng chạm ≥ 44px; giữ `focus-visible`.
- Comment trong code tiếng Anh, chỉ giải thích lý do; chữ trên giao diện tiếng Việt.
- File `.ts`/`.tsx` dưới khoảng 500 dòng.
- Test thất bại trước rồi mới code. E2E là hợp đồng: test e2e cũ đỏ thì sửa component, không sửa test (trừ test cũ khẳng định đúng hành vi mà spec này bỏ: "rời màn nghe thì dừng phát").
- Mỗi task một commit, Conventional Commits, tiêu đề tiếng Việt, thân ghi lý do và điều chưa làm; không `--no-verify`.
- Chạy vitest/pnpm từ PowerShell sau `Set-Location D:\Project\my-project\truyenoi` (chữ D hoa).
- Lùi/tới: 15 giây. Lưu vị trí: 10 giây một lần khi đang phát (giữ `EVERY_MS = 10_000`).
- Chữ giao diện cố định: "Đang tải…", "Không phát được audio", "Không tải được chương sau"; nhãn nút "Lùi 15 giây", "Phát", "Tạm dừng", "Đóng trình phát", "Mở màn nghe".

## Review Focus

1. Bấm thanh nhỏ để mở lại màn nghe của đúng chương đang phát: tiếp tục đúng giây đang nghe, không nạp lại, không tua về `startSec` cũ (Task 2).
2. Đang nghe truyện A rồi mở màn nghe truyện B: vị trí của A được lưu cho A (không lưu nhầm sang B), rồi B mới nạp (Task 2).
3. Hết chương khi đang ở trang khác mà `nextN` là null hoặc hẹn giờ "Hết chương": dừng, không gọi API (Task 3).
4. Ẩn tab hoặc rời trang khi đang ở trang khác (không phải màn nghe): vị trí vẫn được gửi với `keepalive` (Task 3).
5. Đóng (✕) rồi mở màn nghe khác: thanh nhỏ hiện lại theo phiên mới, không còn sót lỗi hay `time` của phiên cũ (Task 4).

---

### Task 1: API audio trả thêm tên chương và chương trước/sau

**Files:**
- Modify: `src/lib/api/types.ts` (cạnh `ChapterAudio`, dòng ~53)
- Modify: `src/lib/api/schemas.ts`
- Modify: `src/server/services/chapters.ts` (cạnh `getChapterAudio`, dòng ~33)
- Modify: `src/app/api/v1/stories/[slug]/chapters/[n]/audio/route.ts`
- Modify: `docs/superpowers/specs/2026-12-10-truyen-api-design.md` (mục endpoint audio)
- Test: `tests/unit/schemas.test.ts` (hoặc file test schema hiện có) và test route/service theo mẫu test route audio hiện có (tìm bằng `grep -rln "chapters/\[n\]/audio" tests`)

**Interfaces:**
- Produces: `interface ChapterAudioWithNav extends ChapterAudio { title: string; prevN: number | null; nextN: number | null }` trong `types.ts`; `chapterAudioWithNavSchema` trong `schemas.ts` (zod, `title` mặc định `''`, `prevN`/`nextN` mặc định `null`); `getChapterAudioWithNav(slug: string, n: number): Promise<ChapterAudioWithNav | null>` trong `services/chapters.ts`.

- [ ] **Step 1: Viết test thất bại**
  - `chapterAudioWithNavSchema.parse({ n: 3, url: 'u', durationSec: 60, sizeBytes: 1, narrator: 'N' })` cho `{ ..., title: '', prevN: null, nextN: null }` (server cũ).
  - Test service hoặc route (mock repo, chế độ dữ liệu giả): `GET .../kiem-tam-van-dao/chapters/2/audio` trả `title` bằng tên chương 2 và `prevN`/`nextN` bằng kết quả `getAudioNeighbours('kiem-tam-van-dao', 2)`; chương không có audio vẫn 404 "Chương này chưa có audio".
- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run <các file test trên>`.
- [ ] **Step 3: Cài đặt** — `getChapterAudioWithNav` dùng `getChapterAudio`, `getChapter` (lấy `title`) và `getAudioNeighbours`, chạy song song; route gọi hàm này thay cho `getChapterAudio`, giữ `gateChapterRead` trước. Màn nghe (`nghe/[n]/page.tsx`) không đổi. Cập nhật spec API: ba trường mới, ngày 2026-12-20.
- [ ] **Step 4: Chạy, thấy xanh** — cùng lệnh; thêm `pnpm typecheck`.
- [ ] **Step 5: Commit** — `feat(api): audio chương trả thêm tên chương và chương trước/sau`.

### Task 2: Provider giữ toàn bộ trạng thái phát; AudioPlayer chỉ còn là giao diện

Vẫn để provider ở layout màn nghe trong task này, để thay đổi hành vi nằm gọn ở Task 3.

**Files:**
- Modify: `src/components/listen/ListenSession.tsx`
- Modify: `src/components/listen/AudioPlayer.tsx`
- Modify: `src/components/listen/useListenProgress.ts` (nếu cần đổi chữ ký, xem dưới)
- Test: `tests/unit/listen-player.test.tsx`, tạo `tests/unit/listen-session.test.tsx`

**Interfaces:**
- Consumes: `ChapterAudio` (đã có).
- Produces (export từ `ListenSession.tsx`):
  ```ts
  interface NowPlaying {
    slug: string; storyTitle: string; coverUrl: string; total: number
    n: number; chapterTitle: string; audio: ChapterAudio; prevN: number | null; nextN: number | null
    isLoggedIn: boolean
  }
  interface Session {
    audioRef: RefObject<HTMLAudioElement | null>
    nowPlaying: NowPlaying | null
    playing: boolean; time: number; buffering: boolean; failed: boolean
    rate: Rate; setRate(r: Rate): void
    timer: Timer; setTimer(t: Timer): void
    autoplayRef: MutableRefObject<number | null>
    // Loads np unless it is already the chapter playing (same slug and n): then nothing reloads or seeks.
    start(np: NowPlaying, o: { startSec: number }): void
    seek(sec: number): void   // clamped to [0, durationSec], reports progress
    toggle(): void            // play if paused, else pause
    close(): void             // pause, save position, nowPlaying = null (Task 4 uses it)
  }
  ```
- `useListenProgress` được gọi một lần trong provider với `nowPlaying?.slug`, `nowPlaying?.n`; khi `nowPlaying` null thì không gửi gì.

- [ ] **Step 1: Viết test thất bại** (trong `listen-session.test.tsx`, cùng cách mock `HTMLMediaElement` như `listen-player.test.tsx`):
  - `start lại đúng chương đang phát thì không load lại, không tua`: `start(npA2, {startSec: 5})`, đặt `currentTime = 40`, `start(npA2, {startSec: 5})` lần nữa → `load` được gọi 1 lần, `currentTime` vẫn 40.
  - `đổi sang truyện khác thì lưu vị trí truyện cũ trước`: phiên A chương 2 ở giây 30, `isLoggedIn: true`, `start(npB1, ...)` → `fetch` PUT `/api/v1/me/progress/A` với `{ mode: 'listen', n: 2, positionSec: 30 }` xảy ra trước `load` của B.
  - `toggle phát rồi dừng`: `toggle()` gọi `play`, khi `paused === false` thì `toggle()` gọi `pause`.
  - `seek kẹp trong [0, durationSec]`: `seek(-5)` → 0; `seek(999)` → 60.
- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/listen-session.test.tsx`.
- [ ] **Step 3: Cài đặt** — chuyển vào provider: các listener `timeupdate/play/pause/ended/error/waiting/playing`, effect nạp `src` + `autoplayRef` + `loadedmetadata` tua tới `startSec`, `useListenProgress`, `seek`. `AudioPlayer` gọi `start(...)` trong effect theo props, đọc `playing/time/buffering/failed` từ session, nút gọi `seek/toggle`. Xử lý hết chương trong task này giữ nguyên hành vi cũ (`afterEnded` rồi `router.replace` sang `/truyen/[slug]/nghe/[nextN]`), chuyển vào provider (provider dùng `useRouter`).
- [ ] **Step 4: Chạy, thấy xanh** — `pnpm vitest run tests/unit/listen-session.test.tsx tests/unit/listen-player.test.tsx tests/unit/listen.test.ts`; mọi test cũ trong `listen-player.test.tsx` vẫn xanh (kể cả "rời màn nghe thì dừng phát" vì provider vẫn ở layout màn nghe). Thêm `pnpm e2e tests/e2e/listen.spec.ts`.
- [ ] **Step 5: Commit** — `refactor(listen): phiên nghe giữ toàn bộ trạng thái phát, màn nghe chỉ hiển thị`.

### Task 3: Phiên nghe toàn cục ở root layout, hết chương khi đang ở trang khác

**Files:**
- Create: `src/components/listen/GlobalListen.tsx` (client component, render `ListenSessionProvider` bọc `children`)
- Modify: `src/app/layout.tsx` (bọc `<ToastProvider>{children}</ToastProvider>` bằng `GlobalListen`, bên trong `ThemeProvider`)
- Delete: `src/app/(reader)/truyen/[slug]/nghe/layout.tsx`
- Modify: `src/components/listen/ListenSession.tsx`
- Test: `tests/unit/listen-session.test.tsx`, `tests/unit/listen-player.test.tsx`

**Interfaces:**
- Consumes: `chapterAudioWithNavSchema`, `ChapterAudioWithNav` (Task 1); `Session`, `NowPlaying` (Task 2).
- Produces: `isListenPath(pathname: string): boolean` (`/truyen/<slug>/nghe/<n>`) và `isAuthPath(pathname: string): boolean` (`/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/dat-lai-mat-khau`) export từ `ListenSession.tsx` (Task 4 dùng); thêm vào `Session`: `nextError: boolean` (true khi không tải được chương sau, reset khi `start` hoặc `close`).

- [ ] **Step 1: Viết test thất bại** (mock `usePathname` và `fetch`):
  - `hết chương khi không ở màn nghe thì tải chương sau qua API và phát tại chỗ`: pathname `/`, phiên A chương 2 `nextN: 3`, phát `ended` → `fetch` GET `/api/v1/stories/A/chapters/3/audio`; sau khi trả `{ n: 3, url: '/a3.mp3', durationSec: 60, sizeBytes: 1, narrator: 'N', title: 'C3', prevN: 2, nextN: 5 }` thì `nowPlaying.n === 3`, `chapterTitle === 'C3'`, `nextN === 5`, `audio.src` kết thúc bằng `/a3.mp3`, `play` được gọi; `replace` không được gọi.
  - `hết chương khi đang ở màn nghe của truyện đó thì vẫn chuyển trang như cũ`: pathname `/truyen/A/nghe/2` → `replace('/truyen/A/nghe/3')`, không `fetch`.
  - `nextN null hoặc hẹn giờ Hết chương thì dừng, không gọi API` (Review Focus 3).
  - `tải chương sau lỗi (429, 404, mạng) thì dừng và nextError = true, không thử lại`: trả 429 → `nextError === true`, `fetch` được gọi đúng 1 lần.
  - `vào trang đăng nhập thì dừng và xoá phiên`: đổi pathname sang `/dang-nhap` → `pause` được gọi, `nowPlaying === null`.
  - `ẩn tab khi đang ở trang khác vẫn gửi vị trí với keepalive` (Review Focus 4): pathname `/`, đang phát, `document.visibilityState = 'hidden'` + `visibilitychange` → `fetch` PUT progress có `keepalive: true`.
  - Sửa test cũ `rời màn nghe thì dừng phát` thành `rời màn nghe vẫn phát`: unmount `AudioPlayer` (provider còn) → `pause` không được gọi. Đây là hành vi spec đổi có chủ ý.
- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/listen-session.test.tsx tests/unit/listen-player.test.tsx`.
- [ ] **Step 3: Cài đặt** — provider đọc `usePathname()`. `ended`: `afterEnded(n, total, timer)`; `stop` như cũ; `next` mà `isListenPath(pathname)` và slug khớp thì `router.replace` như cũ, ngược lại `apiFetch(url, chapterAudioWithNavSchema)` rồi `start({...nowPlaying, n, chapterTitle: title, audio, prevN, nextN}, { startSec: 0 })` với `autoplayRef.current = n`; lỗi thì `nextError = true`. Effect theo pathname: `isAuthPath` thì `close()` mà không lưu nếu `isLoggedIn` false. Bỏ effect `pause()` khi provider unmount.
- [ ] **Step 4: Chạy, thấy xanh** — cùng lệnh, rồi `pnpm typecheck` và `pnpm e2e tests/e2e/listen.spec.ts` (hợp đồng cũ: tự sang chương giữ thẻ audio và tốc độ phải vẫn xanh).
- [ ] **Step 5: Commit** — `feat(listen): phiên nghe toàn cục, hết chương ở trang khác vẫn sang chương sau`.

### Task 4: Thanh trình phát nhỏ

**Files:**
- Create: `src/components/listen/MiniPlayer.tsx`
- Create: `src/lib/use-bottom-chrome.ts`
- Modify: `src/components/listen/GlobalListen.tsx` (render `<MiniPlayer />`)
- Modify: `src/components/shell/BottomNav.tsx`, `src/components/reader/BottomTools.tsx` (khai báo chiều cao)
- Modify: `src/app/globals.css` (khoảng đệm dưới theo `--mini-player-h`)
- Test: tạo `tests/unit/mini-player.test.tsx`

**Interfaces:**
- Consumes: `useListenSession()` (`nowPlaying`, `playing`, `time`, `buffering`, `failed`, `nextError`, `seek`, `toggle`, `close`), `isListenPath`, `isAuthPath` (Task 3).
- Produces: `useBottomChrome(ref: RefObject<HTMLElement | null>): void` — khi phần tử hiện (chiều cao > 0) đặt `--bottom-chrome` trên `document.documentElement` bằng chiều cao của nó (theo `ResizeObserver`), gỡ khi unmount hoặc ẩn. `MiniPlayer` tự đặt `--mini-player-h` theo cách tương tự khi hiện.

- [ ] **Step 1: Viết test thất bại**:
  - `ẩn khi chưa nghe gì`, `ẩn trên màn nghe` (`/truyen/A/nghe/2`), `ẩn trên /dang-nhap`; `hiện trên /`, `/tac-gia`, `/quan-tri`, `/thong-tin/lien-he`, `/truyen/A/chuong/1`.
  - Khi hiện: có tên truyện, "Chương 2: C"; nút `aria-label` "Lùi 15 giây", "Tạm dừng"/"Phát" theo `playing`, "Đóng trình phát"; link `aria-label` "Mở màn nghe" có `href="/truyen/A/nghe/2"`.
  - Bấm "Lùi 15 giây" → `seek(time - 15)`; bấm "Phát" → `toggle()`; bấm "Đóng trình phát" → `close()`.
  - `buffering` → "Đang tải…" trong `role="status"`; `failed` → "Không phát được audio"; `nextError` → "Không tải được chương sau" trong `role="alert"`.
  - `đóng rồi mở phiên mới thì không sót lỗi cũ` (Review Focus 5): `nextError` true → `close()` → `start(npB1)` → không còn chữ "Không tải được chương sau".
  - `useBottomChrome`: phần tử cao 64px → `--bottom-chrome` = `64px`; unmount → biến bị gỡ.
- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/mini-player.test.tsx`.
- [ ] **Step 3: Cài đặt** — thanh `fixed inset-x-0 z-40`, `bottom: var(--bottom-chrome, 0px)`, `pb-[env(safe-area-inset-bottom)]` khi không có `--bottom-chrome`; nền `bg-sf`, viền `border-line`, `shadow-3`; thanh tiến độ mỏng `bg-ac` theo `time / durationSec`, `aria-hidden`. Desktop: giới hạn chiều rộng theo container trang (người làm chọn thanh đáy hay thẻ góc). `globals.css`: `body { padding-bottom: var(--mini-player-h, 0px) }` hoặc tương đương ở layout, miễn là chữ cuối trang và thanh công cụ trình đọc không bị che. `BottomNav` và `BottomTools` gọi `useBottomChrome` trên phần tử gốc của chúng.
- [ ] **Step 4: Chạy, thấy xanh** — `pnpm vitest run tests/unit/mini-player.test.tsx tests/unit/components/shell.test.tsx tests/unit/reader-shell.test.tsx`; `pnpm lint && pnpm typecheck`.
- [ ] **Step 5: Commit** — `feat(listen): thanh trình phát nhỏ ở đáy trang`.

### Task 5: Media Session

**Files:**
- Create: `src/components/listen/useMediaSession.ts`
- Modify: `src/components/listen/GlobalListen.tsx` (gọi hook)
- Test: tạo `tests/unit/media-session.test.tsx`

**Interfaces:**
- Consumes: `Session` (Task 2–3); hàm chuyển chương: thêm vào `Session` `goChapter(n: number | null): void` — ở màn nghe của truyện đó thì `router.replace` như nút cũ, ở trang khác thì tải qua API như Task 3 (dùng lại chung một hàm với `ended`).
- Produces: `useMediaSession(s: Session): void`.

- [ ] **Step 1: Viết test thất bại** (stub `navigator.mediaSession = { metadata: null, playbackState: 'none', setActionHandler: vi.fn(), setPositionState: vi.fn() }`, stub global `MediaMetadata`):
  - Có phiên → `metadata` có `title: 'Chương 2: C'`, `artist: 'T'`, `album: 'Truyện Ơi'`, `artwork[0].src === '/c.jpg'`.
  - Đăng ký đủ handler: `play`, `pause`, `seekbackward`, `seekforward`, `seekto`, `previoustrack`, `nexttrack`, `stop`.
  - `seekbackward({})` → `seek(time - 15)`; `seekforward({ seekOffset: 30 })` → `seek(time + 30)`; `seekto({ seekTime: 12 })` → `seek(12)`; `nexttrack` → `goChapter(nextN)`; `stop` → `close()`.
  - `playbackState` = `'playing'`/`'paused'` theo `playing`; `setPositionState` được gọi với `{ duration: 60, position, playbackRate: rate }` khi đổi chương, tua, đổi tốc độ.
  - `nowPlaying` về null → mọi handler được đặt lại `null`, `metadata = null`.
  - Không có `navigator.mediaSession` → không lỗi.
- [ ] **Step 2: Chạy, thấy đỏ** — `pnpm vitest run tests/unit/media-session.test.tsx`.
- [ ] **Step 3: Cài đặt** — hook dùng `useEffect` theo `nowPlaying`, `playing`, `rate`; `setPositionState` bọc `try/catch` (trình duyệt ném lỗi khi `position > duration`).
- [ ] **Step 4: Chạy, thấy xanh** — cùng lệnh; `pnpm typecheck`.
- [ ] **Step 5: Commit** — `feat(listen): điều khiển nghe từ màn hình khoá (Media Session)`.

### Task 6: E2E và kiểm tra toàn bộ

**Files:**
- Create: `tests/e2e/mini-player.spec.ts` (chạy ở cả project web và app như các spec khác; theo mẫu `tests/e2e/listen.spec.ts` để điều khiển `<audio>` bằng `page.evaluate`)

- [ ] **Step 1: Viết test e2e**:
  - `rời màn nghe về trang chủ thì vẫn phát và thanh nhỏ hiện`: mở `/truyen/kiem-tam-van-dao/nghe/2`, bấm "Phát", bấm link về trang chủ (điều hướng client, không `page.goto`) → `audio.paused === false`, thấy thanh nhỏ có "Chương 2".
  - `tạm dừng từ thanh nhỏ`: bấm "Tạm dừng" → `audio.paused === true`.
  - `bấm thanh nhỏ quay lại màn nghe đúng chương, không tua về đầu` (Review Focus 1): ghi `currentTime` trước, bấm "Mở màn nghe" → URL `/truyen/kiem-tam-van-dao/nghe/2`, `currentTime` ≥ giá trị đã ghi.
  - `đóng thì thanh nhỏ biến mất`: bấm "Đóng trình phát" → không còn thanh nhỏ, `audio.paused === true`.
  - `hết chương khi ở trang khác thì phát chương sau`: ở trang chủ, `dispatchEvent(new Event('ended'))` → thanh nhỏ hiện chương audio kế tiếp, `paused === false`, URL vẫn là `/`.
  - `thanh nhỏ không che menu đáy và thanh công cụ trình đọc` (project app): hộp bao của thanh nhỏ và của `nav[aria-label="Menu dưới"]` không giao nhau; tương tự trên `/truyen/kiem-tam-van-dao/chuong/1` với thanh công cụ đáy của trình đọc.
- [ ] **Step 2: Chạy** — `pnpm e2e tests/e2e/mini-player.spec.ts tests/e2e/listen.spec.ts`; test đỏ thì sửa component.
- [ ] **Step 3: Kiểm tra toàn bộ** — `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`; rồi `pnpm test:db`, `pnpm db:seed`, `$env:MOCK='0'; pnpm e2e; Remove-Item Env:MOCK`. Cần Docker đang chạy (`docker compose up -d --wait`).
- [ ] **Step 4: Kiểm tay trên điện thoại thật** (chủ dự án hoặc người có máy): Android Chrome và iOS Safari — khoá màn hình vẫn nghe, nút màn hình khoá hoạt động. Ghi kết quả iOS vào mục giới hạn của spec.
- [ ] **Step 5: Commit** — `test(listen): e2e trình phát nhỏ`.
