# App di động 3/3: Thông báo đẩy và phát hành Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App nhận thông báo đẩy và có mặt trên Google Play, sau đó trên App Store.

**Architecture:** Server gửi push cho app qua dịch vụ của Expo, từ cùng hàng đợi `notifications.pushed` với push của web. iOS thêm Google và Apple cùng lúc. Bản phát hành build bằng EAS từ `apps/mobile`.

**Tech Stack:** Expo Push Service, `expo-notifications`, Firebase Cloud Messaging, `expo-apple-authentication`, EAS Build và Submit.

**Spec:** `docs/superpowers/specs/2026-12-22-app-di-dong-design.md` mục 4, 6.12, 6.13. Hàng đợi push: `2026-12-22-thong-bao-day-email-design.md`.

## Global Constraints

- **Điều kiện bắt đầu:** kế hoạch 2/3 đã xong.
- Task 1 và 2 làm được ngay. Task 3 cần tài khoản Apple. Task 4 và 5 cần tên miền, tài khoản Google Play và bốn trang pháp lý đã duyệt.
- Việc đánh dấu **[Chủ dự án]** là việc của người, không tự làm thay: trả phí, tạo tài khoản, chấp nhận điều khoản, bấm phát hành.
- Khóa (`google-services.json`, khóa FCM, `.p8` của Apple, `EXPO_ACCESS_TOKEN`) không vào git. Để trên EAS và Vercel.
- Chữ trong push đi qua `noticeText`; không gửi tên truyện 18+.
- Cổng kiểm của web và của app phải xanh ở mỗi task có đổi code.

## Review Focus

1. Người dùng có cả trình duyệt và app: mỗi máy nhận đúng một thông báo (Task 1).
2. Chỉ có khóa Expo, không có khóa VAPID, và ngược lại: phần có khóa vẫn gửi (Task 1).
3. Chạm thông báo khi app đã tắt hẳn, hoặc khi phiên đã hết hạn: mở đúng màn, sau khi đăng nhập nếu cần (Task 2).
4. Đăng xuất khi mất mạng rồi người khác đăng nhập trên máy đó: thông báo của người trước không còn tới (Task 2).
5. Người dùng Apple ẩn email và đã có tài khoản web: ra tài khoản mới, màn đăng nhập nói rõ điều này (Task 3).

## File Structure

| File | Trách nhiệm |
|---|---|
| `apps/web/src/server/expo-push.ts` | nơi duy nhất nói chuyện với `exp.host` |
| `apps/web/src/server/services/push.ts` | gửi cho cả hai loại máy, kiểm phiếu |
| `apps/web/src/app/api/v1/me/push-devices/route.ts` | đăng ký, gỡ máy |
| `apps/mobile/src/push/*` | quyền, token, chạm thông báo |
| `apps/mobile/eas.json`, `apps/mobile/store/*` | cấu hình build; chữ và ảnh cho cửa hàng |

---

### Task 1: Server gửi push cho app

**Files:**
- Modify: `apps/web/src/server/db/schema.ts`, `apps/web/src/server/repo.ts`, `apps/web/src/server/db/repo/push.ts`, `apps/web/src/server/mock/push.ts`, `apps/web/src/server/services/{push,notify-settings}.ts`, `apps/web/src/server/env.ts`, `apps/web/.env.example`, `packages/api/src/schemas.ts`, `apps/web/src/lib/info-pages.ts`
- Create: migration, `apps/web/src/server/expo-push.ts`, `apps/web/src/app/api/v1/me/push-devices/route.ts`
- Test: `apps/web/tests/db/push.test.ts`, `apps/web/tests/unit/{expo-push,env}.test.ts`, `apps/web/tests/unit/api/push-devices.test.ts`

**Interfaces:**
- Consumes: `deliverPushes`, `claimPushes`, `PendingPush`, `viewerSessionId`.
- Produces: bảng `push_devices` (`token` khóa chính, `user_id`, `session_id` đều xóa theo, `platform` `'android' | 'ios'`, `created_at`); bảng `push_tickets` (`id` khóa chính, `token`, `created_at`).
- Produces, `Repo`: `savePushDevice(d: { token: string; userId: string; sessionId: string; platform: 'android' | 'ios'; now: string }): Promise<void>` (tối đa 10 máy mới nhất, token chuyển sang người đăng ký sau); `deletePushDevice(token: string): Promise<void>`; `saveTickets(rows: { id: string; token: string }[], now: string): Promise<void>`; `takeTickets(before: string, limit: number): Promise<{ id: string; token: string }[]>` (lấy ra và xóa). `PendingPush` thêm `devices: string[]`.
- Produces, `expo-push.ts`: `interface ExpoMessage { to: string; body: string; tag: string; data: { id: string; href: string } }`; `sendExpo(messages: ExpoMessage[]): Promise<{ token: string; ticket: string | null; gone: boolean }[]>` (tự chia lô 100); `goneTokens(tickets: { id: string; token: string }[]): Promise<string[]>`.
- Produces, API: `PUT /api/v1/me/push-devices` body `{ token, platform }` → 204; `DELETE` body `{ token }` → 204. Token phải khớp `/^Expo(nent)?PushToken\[[\w-]{10,64}\]$/`.
- Produces: biến không bắt buộc `EXPO_ACCESS_TOKEN`. Thiếu thì không gửi cho app.

- [ ] **Step 1: Test thất bại.**

```ts
it('một thông báo, người có 1 trình duyệt và 2 điện thoại: đúng 3 lần gửi', ...)
it('chỉ có khóa Expo hoặc chỉ có VAPID: bên có khóa vẫn gửi', ...)
it('claimPushes: người chỉ có app không bị coi là không có máy', ...)
it('truyện 18+: ExpoMessage dùng câu chung; data chỉ có id và href', ...)
it('DeviceNotRegistered ở phiếu gửi hoặc phiếu nhận: xóa đúng máy đó', ...)
it('phiếu chỉ được kiểm sau 15 phút; quá 24 giờ thì bỏ', ...)
it('exp.host lỗi 500 hoặc quá 5 giây: không ném, máy còn nguyên', ...)
it('đăng xuất, xóa tài khoản: máy của phiên đó biến mất', ...)
it('token sai dạng: 400; khách: 401', ...)
```

- [ ] **Step 2:** Chạy ba nhóm test song song. Expected: FAIL.
- [ ] **Step 3: Cài đặt** bằng `fetch`, không thêm gói. Tin nhắn Android có `channelId: 'default'` và `tag`; iOS có `collapseId` bằng `tag`. `ttl` 86400. Kiểm phiếu ở cuối mỗi lần `deliverPushes` và trong cron hằng ngày, tối đa 300 phiếu một lần. Log chỉ có mã lỗi, không có token. Trong `deliverSoon` và chỗ kiểm khóa: bật khi có một trong hai loại khóa.
- [ ] **Step 4:** Chạy lại và cổng kiểm. Expected: PASS. Chính sách bảo mật thêm Expo, Google và Apple vào danh sách bên nhận dữ liệu của thông báo đẩy.
- [ ] **Step 5: Commit** `feat(push): gửi thông báo đẩy tới app`.

### Task 2: App nhận push

**Files:**
- Create: `apps/mobile/src/push/{register.ts,PushSwitch.tsx,use-push-open.ts}`
- Modify: `apps/mobile/app/_layout.tsx`, `apps/mobile/src/me/NotifySettings.tsx`, `apps/mobile/app.config.ts` (`expo-notifications`: icon đơn sắc, màu, kênh)
- Test: `apps/mobile/tests/push/{register,open}.test.tsx`

**Interfaces:**
- Consumes: `PUT/DELETE /me/push-devices`, `openHref`, `resolveHref`, `onSignOut`.
- Produces: `usePush(): { state: 'off' | 'on' | 'denied' | 'unsupported'; enable(): Promise<void>; disable(): Promise<void> }`.

- [ ] **Step 1: [Chủ dự án]** Tạo dự án Firebase miễn phí cho `com.truyenoi.app`, tải khóa FCM V1 lên EAS (`eas credentials`), đặt `EXPO_ACCESS_TOKEN` trên Vercel. Chưa có thì Step 2 đến 4 vẫn làm được, Step 5 chờ.
- [ ] **Step 2: Test thất bại.**

```ts
it('không xin quyền khi mở app; chỉ xin khi gạt bật', ...)
it('bị từ chối: state denied, có nút mở cài đặt hệ thống', ...)
it('đã bật: mỗi lần mở app đăng ký lại token nếu token hoặc người dùng đã đổi', ...)
it('chạm khi app tắt hẳn: đánh dấu đã đọc, mở đúng màn đúng một lần', ...)
it('chạm khi đã đăng xuất: đăng nhập xong thì vào màn đó', ...)
it('href lạ trong data: mở màn Thông báo', ...)
it('đăng xuất khi mất mạng: gỡ token ở hệ điều hành, và lần đăng nhập sau đăng ký token cho người mới', ...)
it('app đang mở: làm mới số ở chuông, không hiện banner', ...)
```

- [ ] **Step 3:** Chạy. Expected: FAIL. Cài đặt rồi chạy lại. Expected: PASS.
- [ ] **Step 4: Commit** `feat(mobile): nhận thông báo đẩy`.
- [ ] **Step 5: Kiểm trên máy thật** với một tài khoản theo dõi truyện: đăng chương mới, thông báo tới khi app đang mở, ở nền, đã tắt; hai chương liền nhau của một truyện chỉ còn một thông báo; truyện 18+ hiện câu chung.

### Task 3: iOS: Google và Apple

**Files:**
- Modify: `apps/web/src/server/{env,auth,auth-policy}.ts`, `apps/web/src/server/services/account.ts`, `apps/web/src/app/api/v1/me/route.ts`, `apps/web/.env.example`, `apps/mobile/app/(auth)/dang-nhap.tsx`, `apps/mobile/src/me/DeleteAccount.tsx`, `apps/mobile/app.config.ts`
- Create: `apps/web/src/server/apple.ts`
- Test: `apps/web/tests/db/{app-auth,account}.test.ts`, `apps/web/tests/unit/{apple,env}.test.ts`, `apps/mobile/tests/auth/screens.test.tsx`

**Interfaces:**
- Produces: nhóm biến không bắt buộc `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_BUNDLE_ID`.
- Produces, `apple.ts`: `appleClientSecret(clientId: string, now: Date): Promise<string>`; `revokeApple(authorizationCode: string): Promise<boolean>` (đổi mã lấy token rồi gọi `/auth/revoke`).
- Produces: `DELETE /me` nhận thêm `appleCode?: string`.

- [ ] **Step 1: [Chủ dự án]** Quyết định trả 99 USD/năm cho Apple Developer Program. Không trả thì bỏ Task 3 và Task 6; app Android không bị ảnh hưởng.
- [ ] **Step 2:** Đọc lại tài liệu trước khi code: trang Apple của Better Auth, và ghi chú kỹ thuật TN3194 của Apple về thu hồi token khi xóa tài khoản.
- [ ] **Step 3: Test thất bại.**

```ts
it('idToken Apple hợp lệ tạo tài khoản; aud không phải bundle ID thì bị từ chối', ...)   // khóa ký giả, JWKS giả
it('email Apple trùng tài khoản web chưa xác minh: cùng luật và câu báo như Google', ...)
it('email ẩn của Apple: tài khoản mới', ...)
it('xóa tài khoản có Apple: gọi thu hồi; thu hồi lỗi thì vẫn xóa và ghi log', ...)
it('iOS hiện cả Google và Apple, hoặc không hiện cái nào khi server thiếu khóa Apple', ...)
it('màn đăng nhập iOS có dòng: chọn Ẩn email sẽ tạo tài khoản mới', ...)
```

- [ ] **Step 4:** Chạy. Expected: FAIL. **Cài đặt:** app gọi `expo-apple-authentication`, đưa `identityToken` cho `signIn.social({ provider: 'apple', idToken: { token, nonce } })`. Tên chỉ được Apple gửi ở lần đầu, nên lưu ngay. Khi xóa tài khoản có Apple, app xin mã mới từ Apple rồi gửi kèm `appleCode`. Chạy lại. Expected: PASS.
- [ ] **Step 5:** Build bản thử iOS bằng EAS, cài lên iPhone đã đăng ký. Chạy lại phần kiểm trên máy của kế hoạch 2: Task 8 Step 5, Task 9 Step 4, Task 10 Step 5; và Task 2 Step 5 ở trên. Sửa lỗi riêng của iOS trong task này.
- [ ] **Step 6: Commit** `feat(auth): đăng nhập với Apple và Google trên iOS`.

### Task 4: Bản phát hành

**Files:**
- Create: `apps/mobile/eas.json`, `apps/mobile/store/{mo-ta.md,quyen-rieng-tu.md,ghi-chu-duyet.md}`, `apps/mobile/assets/{icon,adaptive-icon,notification-icon,splash}.png`
- Modify: `apps/mobile/app.config.ts`, `apps/mobile/README.md`

- [ ] **Step 1: [Chủ dự án]** Xác nhận bốn điều trước bản build đầu: mã app `com.truyenoi.app` (không đổi được sau khi lên cửa hàng); tên miền chính thức; bốn trang pháp lý đã duyệt; biểu tượng app.
- [ ] **Step 2: `eas.json`.** `development` (dev client), `preview` (APK cài tay), `production` (AAB, tự tăng số build). `EXPO_PUBLIC_API_URL` là tên miền chính thức ở `preview` và `production`.
- [ ] **Step 3: Quyền.** Chạy `expo prebuild --platform android` trong thư mục tạm và đọc manifest. Expected: chỉ có Internet, thông báo, dịch vụ phát nhạc nền, giữ máy thức, rung; không có micro, vị trí, danh bạ, đọc bộ nhớ. Thừa thì chặn bằng `android.blockedPermissions`.
- [ ] **Step 4: Hồ sơ cửa hàng.** `mo-ta.md`: tên, mô tả ngắn 80 ký tự, mô tả dài. `quyen-rieng-tu.md`: trả lời sẵn cho Data safety và App Privacy (email, tên, ảnh đại diện, nội dung người dùng, tiến độ đọc, token thông báo; không theo dõi quảng cáo; có trang xóa dữ liệu `/thong-tin/xoa-tai-khoan`). `ghi-chu-duyet.md`: tài khoản thử cho người duyệt, cách báo cáo, chặn, xóa tài khoản; nêu rõ nội dung 18+ ẩn sẵn và chỉ bật trên web. Mật khẩu tài khoản thử không ghi vào git.
- [ ] **Step 5:** Build `preview`, cài lên máy sạch, chạy 6 luồng Maestro với server thật bằng tài khoản thử. Expected: PASS.
- [ ] **Step 6: Commit** `chore(mobile): cấu hình phát hành và hồ sơ cửa hàng`.

### Task 5: Google Play

- [ ] **Step 1: [Chủ dự án]** Tạo tài khoản Google Play Console (25 USD một lần), xác minh danh tính, tải bản AAB đầu tiên vào thử nội bộ, điền biểu mẫu theo `quyen-rieng-tu.md`, xếp hạng độ tuổi có khai nội dung người dùng tạo.
- [ ] **Step 2: [Chủ dự án]** Thử kín: ít nhất 12 người tham gia liên tục 14 ngày, nếu là tài khoản cá nhân tạo sau 13/11/2023. Rủ người từ trước, vì đây là phần lâu nhất.
- [ ] **Step 3:** Trong 14 ngày đó: xem báo cáo lỗi của Play Console, sửa lỗi văng và lỗi trong 6 luồng chính, mỗi lỗi một commit `fix(mobile): …`.
- [ ] **Step 4: [Chủ dự án]** Xin quyền phát hành công khai và phát hành dần: 10%, rồi 100% sau ba ngày không có lỗi văng mới.

### Task 6: App Store

- [ ] **Step 1: [Chủ dự án]** Tạo app trên App Store Connect; điền App Privacy theo `quyen-rieng-tu.md`, xếp hạng độ tuổi theo nội dung thật.
- [ ] **Step 2:** `eas build --platform ios --profile production`, rồi `eas submit`. Expected: bản build có trong TestFlight.
- [ ] **Step 3: [Chủ dự án]** Thử TestFlight ít nhất ba ngày, rồi nộp duyệt kèm `ghi-chu-duyet.md`.
- [ ] **Step 4:** Rủi ro đã biết: Apple có thể hỏi vì sao phải đăng nhập mới đọc được (quy định 5.1.1(v)). Trả lời bằng ghi chú duyệt: tiến độ, tủ truyện và kiểm soát nội dung theo tài khoản. Nếu vẫn bị từ chối, dừng và để chủ dự án chọn có mở xem không cần đăng nhập hay không; đó là thay đổi quyết định 2026-12-13, không tự làm.
