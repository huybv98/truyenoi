# App di động 2/3: Màn hình Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App Android chạy trên máy thật: đăng nhập, tìm, đọc, nghe, bình luận, quản lý tài khoản; giao diện là bản "app" của web.

**Architecture:** `apps/mobile` là app Expo, đường dẫn trùng web. Màn gọi `/api/v1` qua `api` (tạo từ `createApiFetch`) và TanStack Query. Luật thuần lấy từ `@truyenoi/api`; luật chỉ app cần (vị trí đọc theo đoạn, danh sách phát) là hàm thuần có test riêng, tách khỏi component.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, TanStack Query 5, FlashList 2, Reanimated 4, Gesture Handler, expo-audio, Better Auth Expo, Jest + React Native Testing Library, Maestro.

**Spec:** `docs/superpowers/specs/2026-12-22-app-di-dong-design.md`. Bố cục từng màn: `2026-12-09-truyen-platform-design.md` mục 6, phần "app". Màu, bóng, chuyển động: `2026-12-12-phong-cach-c-design.md`. Trình phát nhỏ: spec mini player `2026-12-20`.

## Global Constraints

- **Điều kiện bắt đầu:** kế hoạch 1/3 đã xong.
- Trước khi viết màn nào, mở component web tương ứng (cột "Mẫu web" ở cuối file) và trang đó ở khung 390×844. Chữ, thứ tự, trạng thái rỗng và lỗi lấy từ đó, không viết lại.
- Cài thư viện native bằng `pnpm exec expo install <tên>` trong `apps/mobile`, để có đúng phiên bản SDK 58. Không cài thêm gói ngoài danh sách ở Task 1 mà không ghi lý do trong commit.
- React của `apps/mobile` theo SDK (19.3.0), của web giữ 19.3.1. Mỗi app chỉ có một bản React.
- Màu chỉ lấy từ `useTheme()`; không mã màu trong component. Icon chỉ `phosphor-react-native`.
- Vùng chạm từ 44. Nút icon có `accessibilityLabel`. Chuyển động tắt khi hệ thống bật giảm chuyển động.
- App không có công tắc 18+, không mua bán, không nhắc cách trả tiền ngoài app.
- File không quá khoảng 500 dòng. Chữ giao diện tiếng Việt; comment tiếng Anh.
- Lệnh kiểm mỗi task: `pnpm --filter @truyenoi/mobile test`, `typecheck`, `lint` (chạy song song được). Lệnh chạy app: backend `MOCK=0 pnpm dev`, `adb reverse tcp:3000 tcp:3000`, `adb reverse tcp:9000 tcp:9000`, rồi `pnpm --filter @truyenoi/mobile start`.
- Mỗi task kết thúc bằng việc mở màn vừa làm trên máy Android, ở sáng và tối, đặt cạnh web 390px. Ảnh chụp để trong báo cáo, không commit.

## Review Focus

1. Đăng xuất rồi đăng nhập tài khoản khác trên cùng máy: không thấy tủ truyện, tên hay thông báo của người trước, và tiến độ đang chờ gửi không ghi vào tài khoản mới (Task 3).
2. App trở lại trước mặt sau khi đã đọc: chương không bị tải lại, vì mỗi lần `GET` chương cộng một lượt đọc (Task 8).
3. Chương chữ chỉ có một đoạn rất dài, hoặc có đoạn rỗng: vị trí đọc vẫn nằm trong 0–1 và khôi phục được (Task 8).
4. Chương nghe tiếp theo không tải được khi app ở nền: phát hết chương hiện tại, dừng, mở app thấy lỗi và Thử lại; không lặp lại chương cũ (Task 10).
5. Bình luận dài, bàn phím mở trên màn thấp: ô nhập và nút Gửi không bị che (Task 7).

## File Structure

```
apps/mobile/
  app.config.ts  eas.json  jest.config.js  metro.config.js  tsconfig.json
  app/_layout.tsx                         provider, phông, cổng đăng nhập, trình phát nhỏ
  app/(auth)/{dang-nhap,dang-ky,quen-mat-khau}.tsx
  app/(tabs)/{index,truyen-tranh,truyen-audio,tu-truyen,toi}.tsx
  app/kham-pha.tsx  app/thong-bao.tsx
  app/toi/{ho-so,da-chan,xoa-tai-khoan}.tsx
  app/truyen/[slug]/{index,binh-luan}.tsx
  app/truyen/[slug]/chuong/[n].tsx  app/truyen/[slug]/nghe/[n].tsx
  src/theme/       tokens, ThemeProvider
  src/ui/          Text, Button, Input, Segmented, Chip, Sheet, Toast, Skeleton, EmptyState, ErrorState, Avatar
  src/api/         client, auth, queries, storage
  src/nav/         href, headers, tab bar
  src/story/  src/explore/  src/comments/  src/reader/  src/listen/  src/me/
  tests/           test theo module; tests/maestro/*.yaml
```

---

### Task 1: Khung app và bản build đầu tiên (điểm quyết định)

**Files:**
- Create: `apps/mobile/{package.json,app.config.ts,metro.config.js,tsconfig.json,jest.config.js,eslint.config.mjs}`, `apps/mobile/app/{_layout,index}.tsx`, `apps/mobile/tests/smoke.test.tsx`
- Modify: `pnpm-workspace.yaml` (`allowBuilds` nếu cần), `.gitignore` (`apps/mobile/android`, `apps/mobile/ios`, `.expo`), `.github/workflows/ci.yml`

**Interfaces:**
- Produces: gói `@truyenoi/mobile` với lệnh `start`, `android` (`expo run:android`), `test`, `typecheck`, `lint`, `export` (`expo export --platform all`). Biến `EXPO_PUBLIC_API_URL`, mặc định `http://localhost:3000`; bản release thiếu biến này thì build báo lỗi.

- [ ] **Step 1:** Tạo từ `default@sdk-58`, bỏ màn mẫu. `app.config.ts`: tên "Truyện Ơi", `scheme: 'truyenoi'`, `android.package` và `ios.bundleIdentifier` là `com.truyenoi.app`, hướng dọc, `userInterfaceStyle: 'automatic'`. Cài: `expo-router`, `expo-dev-client`, `expo-secure-store`, `expo-sqlite`, `expo-image`, `expo-audio`, `expo-font`, `expo-splash-screen`, `expo-keep-awake`, `expo-network`, `expo-web-browser`, `expo-linking`, `expo-image-picker`, `expo-image-manipulator`, `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, `react-native-screens`, `react-native-safe-area-context`, `react-native-svg`, `@react-native-community/slider`, `phosphor-react-native`, `@shopify/flash-list`, `@tanstack/react-query`, `better-auth`, `@better-auth/expo`, `@expo-google-fonts/be-vietnam-pro`, `@expo-google-fonts/lora`; dev: `jest-expo`, `@testing-library/react-native`.
- [ ] **Step 2: Test thất bại.** `smoke.test.tsx`: màn đầu hiện "Truyện Ơi" và `timeAgo` từ `@truyenoi/api/format` cho ra "5 phút trước". Chạy `pnpm --filter @truyenoi/mobile test`. Expected: FAIL.
- [ ] **Step 3:** Màn đầu tối thiểu. Chạy lại. Expected: PASS.
- [ ] **Step 4: Bản build Android.** Cần một máy Android bật gỡ lỗi USB, hoặc máy ảo (máy dev chưa có ảnh hệ thống nào; tải bằng `sdkmanager`). `pnpm --filter @truyenoi/mobile android`. Expected: app mở trên máy, hiện đúng dòng của Step 2.
- [ ] **Step 5: Quyết định.** Nếu build lỗi vì đường dẫn dài của Windows, thử theo thứ tự, dừng ở cách đầu tiên chạy được: (a) `virtualStoreDirMaxLength: 40` trong `pnpm-workspace.yaml`; (b) `nodeLinker: hoisted`, rồi chạy lại cổng kiểm của web; (c) build bằng `eas build --profile development --platform android` (cần tài khoản Expo của chủ dự án, tính vào 15 bản mỗi tháng). Cả ba không được thì dừng và báo chủ dự án, không làm tiếp Task 2.
- [ ] **Step 6: CI.** Job `mobile`: lint, typecheck, test, `export`. Job `ci` lọc bỏ `@truyenoi/mobile` để không chạy hai lần. Expected: `export` ra gói cho cả android và ios.
- [ ] **Step 7: Commit** `feat(mobile): khung app Expo trong monorepo`.

### Task 2: Theme và thành phần cơ bản

**Files:**
- Create: `src/theme/{tokens.ts,ThemeProvider.tsx}`, `src/api/storage.ts`, toàn bộ `src/ui/*`
- Test: `tests/theme/{tokens,provider}.test.ts(x)`, `tests/ui/{sheet,segmented,toast}.test.tsx`

**Interfaces:**
- Consumes: `ACCENTS`, `Accent`, `ThemePref`, `resolveTheme` từ `@truyenoi/api/theme`.
- Produces: `TOKENS: { light: Palette; dark: Palette }`, khóa của `Palette` là tên biến CSS bỏ `--`; `useTheme(): { c: Palette; dark: boolean; pref: ThemePref; accent: Accent; setPref(p: ThemePref): void; setAccent(a: Accent): void }`; `RADIUS`, `FONT_SIZE`, `GUTTER = 16`, `shadow(level: 1 | 2 | 3 | 'btn'): ViewStyle`.
- Produces: `kv.get(key: string): string | null`, `kv.set(key, value)`, `kv.remove(key)` (đồng bộ).
- Produces: `<Sheet open title onClose>`, `<Segmented label options value onChange>`, `<Chip>`, `<Button variant size busy>`, `<Input label error>`, `<Skeleton>`, `<EmptyState>`, `<ErrorState onRetry>`, `<Avatar name url size>`, `useToast(): (text: string, tone?: 'error') => void`.

- [ ] **Step 1: Test thất bại.**

```ts
it('mọi token khớp globals.css ở :root và .dark', ...)          // đọc apps/web/src/app/globals.css
it('đủ 3 màu nhấn ở cả sáng và tối, khớp globals.css', ...)
it('Theo hệ thống đổi theo máy; chọn Tối thì không đổi theo máy', ...)
it('lựa chọn còn sau khi dựng lại provider; giá trị lưu hỏng về mặc định', ...)
it('Sheet: nút Back của Android và chạm nền đóng nó; tiêu đề là accessibilityLabel', ...)
it('Segmented: mục đang chọn có accessibilityState.selected', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** `Sheet` dựng trên `Modal` của React Native, kéo xuống để đóng, chừa vùng an toàn. `Text` là thành phần chữ duy nhất, `maxFontSizeMultiplier` 1.3, chọn tệp phông theo độ đậm. Eslint cấm import `Text` từ `react-native` ngoài `src/ui/Text.tsx`, và cấm mã màu ngoài `src/theme/tokens.ts`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Commit** `feat(mobile): theme khớp web và thành phần cơ bản`.

### Task 3: Phiên và màn đăng nhập

**Files:**
- Create: `src/api/{client.ts,auth.ts,queries.ts,session.tsx}`, `app/(auth)/_layout.tsx`, `app/(auth)/{dang-nhap,dang-ky,quen-mat-khau}.tsx`
- Modify: `app/_layout.tsx`
- Test: `tests/api/{client,session}.test.tsx`, `tests/auth/screens.test.tsx`

**Interfaces:**
- Consumes: `createApiFetch`, `meSchema`, bảng chữ lỗi của `@truyenoi/api/auth-errors`.
- Produces: `api` (cùng chữ ký `apiFetch`); `useSession(): { me: Me | null; status: 'loading' | 'in' | 'out' | 'offline'; signOut(): Promise<void>; refresh(): Promise<void> }`; `onSignOut(cb: () => void): () => void` (nghe, tiến độ đăng ký dọn ở đây); `qk` (khóa query: `qk.home`, `qk.story(slug)`, `qk.chapters(slug, page, sort, q)`, `qk.chapter(slug, n)`, `qk.comments(slug, n)`, `qk.reviews(slug)`, `qk.library`, `qk.notifications`, `qk.explore(query)`, `qk.me`, `qk.blocks`).

- [ ] **Step 1: Test thất bại.**

```ts
it('api gửi Cookie từ SecureStore và credentials omit, URL ghép EXPO_PUBLIC_API_URL', ...)
it('401: xóa phiên và cache, gọi onSignOut, về đăng nhập; hai 401 cùng lúc chỉ xử lý một lần', ...)
it('mở app khi mất mạng: status offline, có Thử lại, không về đăng nhập', ...)
it('đăng xuất khi mất mạng: vẫn về đăng nhập và SecureStore trống', ...)
it('đổi tài khoản: cache cũ mất, PUT tiến độ đang chờ của tài khoản cũ không được gửi', ...)
it('trở lại trước mặt: gọi getSession, không quá một lần mỗi giờ', ...)
it('đăng nhập sai hiện câu lỗi như web; nút khóa khi đang gửi; tài khoản bị khóa báo đúng câu', ...)
it('nút Google chỉ hiện trên Android', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** `expoClient({ scheme: 'truyenoi', storagePrefix: 'truyenoi', storage: SecureStore })`. Cổng đăng nhập dùng `Stack.Protected` của expo-router. Màn đăng nhập mặc định: email, mật khẩu, Google (Android), link đăng ký và quên mật khẩu, dòng "Tiếp tục nghĩa là bạn đồng ý Điều khoản và Chính sách bảo mật" mở web.
- [ ] **Step 4:** Chạy lại, rồi trên máy: đăng nhập bằng tài khoản seed, tắt hẳn app, mở lại vẫn trong phiên. Đăng nhập Google cần client có redirect của server dev; không có thì ghi "chưa thử" trong báo cáo.
- [ ] **Step 5: Commit** `feat(mobile): đăng nhập, đăng ký và giữ phiên`.

### Task 4: Khung điều hướng và Trang chủ

**Files:**
- Create: `app/(tabs)/{_layout,index}.tsx`, `src/nav/{TabBar,HomeHeader,SubHeader}.tsx`, `src/nav/href.ts`, `src/story/{Cover,StoryCard,StoryGridItem,StoryListItem,Rail,SectionHeader,HeroCarousel,GenreTags}.tsx`, `src/home/{QuickLinks,GenreSheet,RecentComments}.tsx`
- Test: `tests/nav/href.test.ts`, `tests/home/{home,carousel}.test.tsx`

**Interfaces:**
- Consumes: `homeFeedSchema`, `lenientArray`, `listHref`.
- Produces: `resolveHref(href: string): { kind: 'app'; path: string } | { kind: 'web'; url: string } | null`; `openHref(href: string): void`; `useAutoAdvance({ count, everyMs, pauseMs }): { index: number; onTouch(): void }`.

- [ ] **Step 1: Test thất bại.**

```ts
it('resolveHref: /truyen/a, /truyen/a/chuong/3, /truyen/a/binh-luan, /thong-bao, /tu-truyen là app', ...)
it('resolveHref: /tac-gia, /quan-tri, /thong-tin/bao-mat là web', ...)
it('resolveHref: //evil.com, https://evil.com, javascript:, /truyen/../x là null', ...)
it('Trang chủ đúng thứ tự khối của web; khối rỗng không hiện tiêu đề', ...)
it('một truyện sai schema trong khối: khối vẫn hiện các truyện còn lại', ...)
it('carousel: 4,5 giây đổi; rail: 6 giây; chạm thì dừng 8 giây; giảm chuyển động hoặc app ở nền thì đứng yên', ...)
it('chuông hiện số chưa đọc, 99+ khi quá 99', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo mẫu web. Kéo xuống để tải lại. Dữ liệu trang chủ coi là cũ sau 60 giây.
- [ ] **Step 4:** Chạy lại. Expected: PASS. **Step 5: Commit** `feat(mobile): khung điều hướng và trang chủ`.

### Task 5: Khám phá và tìm kiếm

**Files:**
- Create: `app/kham-pha.tsx`, `app/(tabs)/{truyen-tranh,truyen-audio}.tsx`, `src/explore/{ExploreScreen,FilterSheet,ActiveChips,EmptySearch,ListMenuSheet}.tsx`, `src/explore/use-explore.ts`
- Test: `tests/explore/explore.test.tsx`

**Interfaces:**
- Consumes: `PRESETS`, `toSearchParams`, `MIN_RATINGS`, `storySummarySchema`, `tagListSchema`, `authorRefSchema`.
- Produces: `useExplore(initial: StoryQuery)`: `{ query, apply(update: (q: StoryQuery) => StoryQuery): void, items, total, loadMore, status }`; `<ExploreScreen preset title />`.

- [ ] **Step 1: Test thất bại.**

```ts
it('mở /kham-pha?list=ranking dùng đúng PRESETS; tab Truyện tranh và Truyện audio là hai preset', ...)
it('gõ nhanh chỉ gửi một request sau 300 ms; phản hồi của chữ cũ không đè chữ mới', ...)
it('cuộn gần cuối tải trang sau; truyện trùng giữa hai trang không lặp', ...)
it('bộ lọc: số trên nút, chip bỏ từng mục, Xóa lọc về preset', ...)
it('không có kết quả: EmptySearch như web; lỗi trang 2 giữ trang 1 và có Thử lại', ...)
it('đổi lưới/danh sách được nhớ', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt** với `useInfiniteQuery` và FlashList; thời gian chờ và cỡ trang theo web.
- [ ] **Step 4:** Chạy lại. Expected: PASS. **Step 5: Commit** `feat(mobile): khám phá, lọc và tìm kiếm`.

### Task 6: Trang truyện

**Files:**
- Create: `app/truyen/[slug]/index.tsx`, `src/story/{StoryHeader,InfoTab,ChapterTab,ReviewForm,ReviewList,ActionBar,AdultGate,CopyrightClaimSheet}.tsx`, `packages/api/src/story-action.ts`, `packages/api/tests/story-action.test.ts`
- Modify: `apps/web/src/components/story-page/StoryActionBar.tsx` (dùng hàm chung)
- Test: `tests/story/story.test.tsx`

**Interfaces:**
- Produces: `isListen` và `primaryAction` dời nguyên chữ ký sang `@truyenoi/api/story-action`; `useFollow(slug: string, initial: boolean): { following: boolean; toggle(): void }`.

- [ ] **Step 1: Test thất bại.**

```ts
it('nút chính: Đọc từ đầu / Đọc tiếp chương N (kèm ?tiep=1) / Nghe tiếp chương N', ...)
it('theo dõi đổi ngay, lỗi thì trả lại và báo', ...)
it('tab Chương: đảo thứ tự, tìm số chương, trang 50, đánh dấu chương đang đọc', ...)
it('đánh giá: chỉ khi canReview; tác giả không thấy ô chấm; sửa và xóa đánh giá của mình', ...)
it('truyện 18+ khi chưa bật: màn chắn có Quay lại và câu chỉ dẫn bật trên web, không có nút bật', ...)
it('truyện không còn: màn không tìm thấy có gợi ý, không phải lỗi mạng', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt.** Câu ở màn chắn: "Truyện có nội dung 18+. Bật "Hiện truyện 18+" trong mục Tôi trên trang web để xem." Khiếu nại bản quyền dùng luật của `@truyenoi/api/copyright-claim`.
- [ ] **Step 4:** Chạy lại, thêm `pnpm test` cho web. Expected: PASS. **Step 5: Commit** `feat(mobile): trang truyện`.

### Task 7: Bình luận, báo cáo, chặn

**Files:**
- Create: `app/truyen/[slug]/binh-luan.tsx`, `src/comments/{CommentList,CommentItem,Composer,ItemMenu}.tsx`, `src/comments/use-comments.ts`
- Modify: `src/story/ReviewList.tsx` (gắn `ItemMenu` vào từng đánh giá)
- Test: `tests/comments/comments.test.tsx`

**Interfaces:**
- Consumes: `commentSchema`, `blockedUserSchema`, `/me/blocks/{userId}`.
- Produces: `<CommentList slug n={number | null} />` (dùng lại trong trình đọc); `<ItemMenu target={{ kind: 'comment' | 'review'; id: string; user: { id: string; name: string } }} />` (dùng lại cho đánh giá ở Task 6).

- [ ] **Step 1: Test thất bại.**

```ts
it('gửi, trả lời, thích: hiện ngay; lỗi thì trả lại và giữ chữ đã gõ', ...)
it('Báo cáo: gửi một lần, lần hai báo đã báo cáo', ...)
it('Chặn: hỏi lại, rồi bình luận và trả lời của người đó mất khỏi danh sách và trang chủ', ...)
it('không có Báo cáo và Chặn ở mục của mình', ...)
it('đang bị cấm bình luận: hiện hạn cấm như web', ...)
it('ô nhập nằm trong KeyboardAvoidingView, tối đa 5 dòng rồi cuộn; nút Gửi luôn hiện', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt.** Chặn xong thì làm mới `comments`, `reviews`, `home`. Câu hỏi lại: "Chặn {tên}? Bạn sẽ không thấy bình luận và đánh giá của người này nữa."
- [ ] **Step 4:** Chạy lại. Expected: PASS. Trên máy: mở bàn phím ở màn cao 640, ô nhập và nút Gửi còn thấy.
- [ ] **Step 5: Commit** `feat(mobile): bình luận, báo cáo và chặn người dùng`.

### Task 8: Đọc truyện chữ

**Files:**
- Create: `app/truyen/[slug]/chuong/[n].tsx`, `src/reader/{TextReader,ReaderBar,TocSheet,TextSettingsSheet,ReportSheet,Inline,ReadTooFast}.tsx`, `src/reader/{text-place,use-chain,use-read-progress,use-reader-settings}.ts`
- Test: `tests/reader/{text-place,chain,progress,settings,text-reader}.test.ts(x)`

**Interfaces:**
- Consumes: `parseInline`, `isQuote`, `clampFontSize`, `toTextSettings`, `partEditedAt`, `RBG`, `chapterSchema`.
- Produces, `text-place.ts`: `cumulative(paragraphs: string[]): number[]` (mỗi đoạn nặng `length + 40`); `toOffset(cum: number[], index: number, frac: number): number` (0–1); `fromOffset(cum: number[], offset: number): { index: number; frac: number }`.
- Produces: `useChain(slug, firstN): { chapters: Chapter[]; loadNext(): void; status }`; `useReadProgress(slug: string, n: number): (p: { offset?: number; page?: number }) => void`; `useReaderSettings(kind: 'text' | 'comic')`; `<ReaderBar>`, `<TocSheet>`, `<ReportSheet>` dùng chung với Task 9.

- [ ] **Step 1: Test thất bại.**

```ts
it('text-place: đầu chương 0, cuối chương 1, đi về lệch dưới 0,001', ...)
it('text-place: một đoạn, đoạn rỗng, 5.000 đoạn, offset ngoài 0–1 đều cho chỉ số hợp lệ', ...)
it('?tiep=1 mở đúng chỗ khi chỗ lưu thuộc chương này; không có ?tiep thì mở từ đầu', ...)
it('cuộn gần cuối nối chương sau; chương lỗi có Thử lại; 404 thì dừng nối và báo hết chương', ...)
it('trở lại trước mặt không gọi lại GET chương', ...)
it('tiến độ: tối đa một PUT mỗi 2 giây, gửi nốt khi rời màn và khi xuống nền, đúng chương đang ở mép trên', ...)
it('cài đặt đọc: bản sửa sau thắng, gửi sau 1 giây, đổi chương không mất bản chờ gửi', ...)
it('chạm 2 lần hiện/ẩn công cụ; TalkBack có nút riêng để hiện', ...)
it('429 hiện ReadTooFast như web', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Dữ liệu FlashList là các dòng `head`, `p`, `end` của mọi chương đã nối; không gỡ chương cũ. Query của chương có `staleTime: Infinity` và không tự tải lại. Khôi phục: cuộn tới đoạn `index`, rồi bù `frac × chiều cao đoạn` khi đoạn đó đã đo xong. Giữ màn sáng bằng `expo-keep-awake`. Cuối chương có bình luận chương (`CommentList`, thu gọn như web).
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Kiểm trên máy.** Đọc tới giữa một chương trên web 390px, mở app bấm Đọc tiếp, rồi làm ngược lại. Expected: đoạn đang đọc nằm trong màn đầu tiên ở cả hai chiều. Chương seed 500 đoạn: cuộn không khựng thấy rõ.
- [ ] **Step 6: Commit** `feat(mobile): trình đọc truyện chữ`.

### Task 9: Đọc truyện tranh

**Files:**
- Create: `src/reader/{ComicReader,ComicScroll,ComicPager,ZoomPage,ComicSettingsSheet}.tsx`, `src/reader/comic-place.ts`
- Modify: `app/truyen/[slug]/chuong/[n].tsx`
- Test: `tests/reader/{comic-place,comic-reader}.test.ts(x)`

**Interfaces:**
- Consumes: `useChain`, `useReadProgress`, `useReaderSettings('comic')`, `ReaderBar`, `toComicSettings`, `CBG`.
- Produces: `comicOffset(pages: { width: number; height: number }[], viewW: number, gap: number, y: number): number`; `comicY(pages, viewW, gap, offset: number): number`; `pageStep(page: number, total: number, dir: 1 | -1): number | 'prev' | 'next'`.

- [ ] **Step 1: Test thất bại.**

```ts
it('comicOffset và comicY ngược nhau, có và không có khoảng cách trang', ...)
it('lật trang: chạm trái/phải theo chiều đọc, chạm giữa mở công cụ, phải→trái đảo chiều', ...)
it('trang cuối sang chương sau; trang đầu lùi về trang cuối chương trước; chương 1 trang 1 đứng yên', ...)
it('zoom: chạm đúp 2 lần, kéo trong biên, đổi trang về 1 lần; đang zoom thì vuốt không đổi trang', ...)
it('Tiết kiệm: không tải trước chương sau; Tự động: tải trước 2 trang và 3 trang đầu chương sau', ...)
it('ảnh lỗi: đúng trang đó có Thử lại, các trang khác không đổi', ...)
it('đổi cuộn/lật giữ nguyên trang đang xem', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt.** Chỗ giữ của mỗi trang dùng `width`, `height` từ API, nên cuộn không nhảy. Ảnh qua `expo-image`, bộ đệm đĩa.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Trên máy: chương 100 trang cuộn hết, app không bị hệ thống tắt vì thiếu bộ nhớ.
- [ ] **Step 5: Commit** `feat(mobile): trình đọc truyện tranh`.

### Task 10: Nghe

**Files:**
- Create: `app/truyen/[slug]/nghe/[n].tsx`, `src/listen/{ListenProvider,ListenScreen,MiniPlayer,ListenToc}.tsx`, `src/listen/{queue.ts,use-listen-progress.ts}`
- Modify: `app/_layout.tsx`, `app.config.ts` (`expo-audio` với `enableBackgroundPlayback: true`, không xin quyền micro)
- Test: `tests/listen/{queue,provider,mini-player}.test.ts(x)` với `expo-audio` giả

**Interfaces:**
- Consumes: `RATES`, `TIMERS`, `nextRate`, `nextTimer`, `afterEnded`, `chapterAudioWithNavSchema`.
- Produces, `queue.ts` (hàm thuần): `shouldQueueNext(s: { timeSec: number; durationSec: number; nextN: number | null; queued: boolean; timer: Timer }): boolean` (còn dưới 60 giây và hẹn giờ khác "Hết chương"); `timerExpired(endsAt: number | null, now: number): boolean`.
- Produces: `useListen(): { now: NowPlaying | null; playing; timeSec; buffering; error: 'audio' | 'next' | null; rate; timer; start(np: NowPlaying, startSec: number): void; toggle(); seekBy(sec: number); seekTo(sec: number); goChapter(n: number); setRate; setTimer; close() }`.

- [ ] **Step 1: Test thất bại.**

```ts
it('mở lại chương đang phát: không nạp lại, không tua', ...)
it('còn dưới 60 giây: chèn chương sau một lần; trackChanged thì now là chương sau và chương cũ được lưu trước', ...)
it('nạp chương sau lỗi: phát hết rồi dừng, error next, Thử lại phát chương sau từ đầu', ...)
it('hẹn Hết chương: gỡ chương đã nạp sẵn, dừng cuối chương', ...)
it('hẹn 15 phút: dừng ở lần cập nhật đầu tiên sau mốc, dù JavaScript bị hoãn', ...)
it('tốc độ giữ nguyên khi sang chương', ...)
it('tiến độ: 10 giây một lần, khi dừng, khi đổi chương, khi xuống nền', ...)
it('đăng xuất: dừng, gỡ điều khiển màn khóa, ẩn trình phát nhỏ', ...)
it('trình phát nhỏ: lùi 15 giây, phát/dừng, đóng; ẩn ở màn nghe', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Một `AudioPlaylist` cho cả app, tạo ở `ListenProvider`. `setAudioModeAsync({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' })`. `setActiveForLockScreen` với tên chương, tên truyện, bìa; cập nhật mỗi lần đổi chương. Nạp chương sau dùng endpoint `/audio`, không dùng `GET` chương vì cái đó cộng lượt đọc.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Kiểm trên máy thật.** Phát, khóa màn 30 phút, qua ít nhất hai chương; bấm dừng, lùi 15 giây, chương sau ở màn khóa; có cuộc gọi thì dừng; rút tai nghe thì dừng; bật chế độ máy bay giữa chương. Ghi từng mục đạt hay không vào báo cáo.
- [ ] **Step 6: Quyết định.** Nếu tự sang chương ở nền không chạy ổn với `AudioPlaylist`, dừng và báo chủ dự án kèm log trước khi đổi thư viện (phương án thay: `react-native-track-player` 4.1).
- [ ] **Step 7: Commit** `feat(mobile): nghe audio, phát nền và trình phát nhỏ`.

### Task 11: Tủ truyện và Thông báo

**Files:**
- Create: `app/(tabs)/tu-truyen.tsx`, `app/thong-bao.tsx`, `src/me/{LibraryList,NotificationList}.tsx`, `src/api/unread.ts`
- Test: `tests/me/{library,notifications}.test.tsx`

**Interfaces:**
- Consumes: `libraryItemSchema`, `notificationPageSchema`, `lenientArray`, `openHref`.
- Produces: `useUnread(): number`.

- [ ] **Step 1: Test thất bại.**

```ts
it('hai tab, đúng thứ tự và chữ như web; chạm mở đọc tiếp hoặc nghe tiếp', ...)
it('đọc xong một chương rồi về tủ: chương đang đọc đã đổi, không cần kéo', ...)
it('chạm thông báo: đánh dấu đã đọc, số ở chuông giảm 1, mở đúng màn', ...)
it('loại thông báo lạ bị bỏ qua, phần còn lại vẫn hiện', ...)
it('Đánh dấu đã đọc hết; lỗi thì báo và giữ nguyên', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt.** Số chưa đọc làm mới khi app trở lại trước mặt.
- [ ] **Step 4:** Chạy lại. Expected: PASS. **Step 5: Commit** `feat(mobile): tủ truyện và thông báo`.

### Task 12: Tôi

**Files:**
- Create: `app/(tabs)/toi.tsx`, `app/toi/{ho-so,da-chan,xoa-tai-khoan}.tsx`, `src/me/{ThemePanel,ProfileForm,NotifySettings,HelpLinks,BlockedList,DeleteAccount}.tsx`, `src/me/upload-avatar.ts`
- Test: `tests/me/{me,profile,delete-account}.test.tsx`

**Interfaces:**
- Consumes: `presignResponseSchema`, `deletePreviewSchema`, `blockedUserSchema`, `notifySettingsSchema`, `onSignOut`.
- Produces: `uploadAvatar(uri: string): Promise<string>` (trả `key`).

- [ ] **Step 1: Test thất bại.**

```ts
it('mục theo vai trò: độc giả thấy Đăng ký tác giả, tác giả thấy Khu tác giả, quản trị thấy Quản trị; đều mở web', ...)
it('không có mục nào về 18+', ...)
it('sửa tên 2–50 ký tự; ảnh cắt vuông giữa, 256×256 WebP, tải lên rồi mới lưu', ...)
it('không cho quyền ảnh: báo cách mở lại, form vẫn dùng được', ...)
it('Người đã chặn: danh sách, bỏ chặn, trạng thái rỗng', ...)
it('xóa tài khoản: nút khóa tới khi email khớp; tác giả thấy số truyện; xong thì về đăng nhập và máy sạch dữ liệu', ...)
it('xóa tài khoản lỗi mạng: vẫn đăng nhập, báo lỗi', ...)
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3: Cài đặt.** Chọn ảnh bằng bộ chọn của hệ thống nên không cần quyền đọc thư viện trên Android 13 trở lên. "Trợ giúp và chính sách" mở các trang `/thong-tin/*`. Cuối màn có số phiên bản app.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Trên máy: xóa một tài khoản thử tạo mới, không dùng tài khoản seed dùng chung.
- [ ] **Step 5: Commit** `feat(mobile): màn Tôi, hồ sơ, chặn và xóa tài khoản`.

### Task 13: Luồng đầu cuối và rà soát

**Files:**
- Create: `apps/mobile/tests/maestro/{dang-nhap,tim-va-doc,doc-tranh,nghe,binh-luan-chan,dang-xuat}.yaml`, `apps/mobile/tests/contracts.test.ts`, `apps/mobile/README.md`
- Modify: `README.md`, `AGENTS.md` (lệnh kiểm của app)

- [ ] **Step 1:** `contracts.test.ts`: mọi tệp trong `contracts/` đọc được bằng schema app dùng; thêm trường lạ vào từng tệp vẫn đọc được. Expected: PASS; đỏ thì sửa schema hoặc màn, không sửa mẫu.
- [ ] **Step 2:** Cài Maestro (bản zip cho Windows, Java 17 trở lên; máy đang có Java 21). Viết 6 luồng, chạy `maestro test apps/mobile/tests/maestro` với backend `MOCK=0` đã seed. Expected: 6 luồng PASS hai lần liên tiếp.
- [ ] **Step 3: Rà trợ năng.** Bật TalkBack, đi qua Trang chủ, trang truyện, trình đọc, màn nghe. Cỡ chữ hệ thống lớn nhất: không chữ nào bị cắt mất nghĩa. Sửa trong task này.
- [ ] **Step 4: Rà giao diện.** Đặt từng màn cạnh web 390px, sáng và tối, ba màu nhấn. Ghi khác biệt cố ý vào `apps/mobile/README.md`, sửa phần còn lại.
- [ ] **Step 5:** `README.md` có cách chạy app từ máy mới; `AGENTS.md` thêm lệnh kiểm của app. Chạy cổng kiểm của web và của app. Expected: PASS.
- [ ] **Step 6: Commit** `test(mobile): luồng đầu cuối và rà trợ năng`.

---

## Mẫu web

Đường dẫn dưới `apps/web/src/components/`.

| Phần app | Mẫu |
|---|---|
| Thẻ, rail, carousel, nhãn thể loại | `story/*` |
| Trang chủ | `home/*`, `app/(site)/page.tsx` |
| Khám phá | `explore/*` (`config.ts` có cỡ trang) |
| Trang truyện, khiếu nại | `story-page/*` |
| Bình luận | `comments/*` |
| Trình đọc | `reader/*` |
| Nghe, trình phát nhỏ | `listen/*` |
| Tôi | `me/*`, `app/(site)/toi/**` |
| Sheet, chip, toast, trạng thái rỗng và lỗi | `common/*` |
