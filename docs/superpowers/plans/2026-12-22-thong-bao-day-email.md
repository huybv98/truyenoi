# Thông báo đẩy và email tóm tắt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Báo chương mới, trả lời bình luận và thông báo hệ thống tới thiết bị ngay cả khi đã đóng site, kèm một email tóm tắt mỗi ngày cho người tự bật.

**Architecture:** Bảng `notifications` là hàng đợi: cột `pushed` đánh dấu dòng chờ gửi, các chỗ tạo thông báo không đổi. Sau khi ghi xong, service gọi `deliverSoon()` (dùng `after()` của Next) để nhận từng lô và gửi bằng `web-push`; `publishDue()` và cron gửi phần còn sót. Email tóm tắt chạy cuối cron hằng ngày, đọc cùng bảng.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Drizzle + Postgres, zod, `web-push`, nodemailer, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-thong-bao-day-email-design.md`

## Global Constraints

- Luật trong `AGENTS.md`. `/api/v1` chỉ thêm. Mọi truy cập dữ liệu qua `Repo`; thêm hàm vào `Repo` thì có ở cả `src/server/db/repo` và `src/server/mock`.
- Dependency mới duy nhất: `web-push@^3.6.7` và dev `@types/web-push@^3.6.4` (bản 4 chưa có kiểu tương ứng). Import động, để chế độ dữ liệu giả không nạp.
- Không gọi mạng trong transaction. Gửi push lỗi không bao giờ làm hỏng request gây ra nó.
- Hằng số: lô 20; mỗi push chờ 5 giây; ngân sách lượt 8 giây; bỏ dòng quá 48 giờ; 10 thiết bị/người; `PUT /me/push` 60 lần/giờ; email mặc định 70/ngày; cron ngừng gửi email ở giây 45; mỗi email chờ 10 giây; 20 dòng mỗi email.
- Câu chung (nguyên văn): "Truyện bạn theo dõi vừa có chương mới.", "Có người trả lời bình luận của bạn.", "Bạn có thông báo mới từ Truyện Ơi."
- Không ghi endpoint đầy đủ, email hay token vào log.
- Mỗi task ít nhất một commit theo quy tắc commit; không `--no-verify`. Chạy pnpm/vitest từ PowerShell ở `D:\Project\my-project\truyenoi`. Test DB cần `docker compose up -d --wait`.

## Review Focus

1. Bật email khi đang bật sẵn: `digest_at` giữ nguyên, không mất thông báo đang chờ tóm tắt (Task 1).
2. Một người có hai thiết bị, một cái trả 410 và một cái chậm: cái còn lại vẫn nhận, chỉ cái 410 bị xóa (Task 3).
3. Đăng xuất rồi đăng nhập lại trên cùng tab: thiết bị được gắn lại với phiên mới; đăng nhập tài khoản khác thì bị hủy (Task 5).
4. Người dùng đóng hộp xin quyền mà không chọn: công tắc về Tắt, không báo lỗi, bật lại được (Task 6).
5. Cron chạy hai lần trong một ngày: không ai nhận hai email giống nhau, tổng không vượt giới hạn (Task 7).

## File Structure

| File | Trách nhiệm |
|---|---|
| `src/server/db/schema.ts`, `drizzle/0020_*.sql` | cột và bảng mới |
| `src/server/db/repo/push.ts`, `src/server/db/repo/digest.ts` | truy vấn Postgres |
| `src/server/mock/push.ts` | bản giả của cả hai |
| `src/server/services/notify-settings.ts` | đọc và lưu cài đặt |
| `src/server/services/push.ts` | thiết bị, `deliverPushes`, `deliverSoon` |
| `src/server/push-send.ts` | chỗ duy nhất gọi `web-push` |
| `src/server/services/digest.ts` | lượt email |
| `src/server/unsubscribe.ts` | ký và kiểm link hủy |
| `src/lib/notice-text.ts` | chữ và link an toàn (5.5) |
| `src/lib/push-client.ts` | đăng ký, hủy, đồng bộ ở trình duyệt |
| `src/components/me/NotifySettings.tsx`, `src/components/shell/PushSync.tsx` | giao diện |
| `public/sw.js` | `push`, `notificationclick` |

---

### Task 1: Dữ liệu và cài đặt thông báo

**Files:**
- Modify: `src/server/db/schema.ts`, `src/server/repo.ts`, `src/server/db/repo/index.ts`, `src/server/mock/{repo,state}.ts`, `src/lib/api/{types,schemas}.ts`
- Create: migration qua `pnpm db:generate`, `src/server/db/repo/push.ts`, `src/server/mock/push.ts`, `src/server/services/notify-settings.ts`, `src/app/api/v1/me/notify-settings/route.ts`
- Test: `tests/unit/services/notify-settings.test.ts` (chạy cả giả và Postgres), `tests/db/schema.test.ts`

**Interfaces:**
- Produces, `types.ts`: `interface NotifySettings { kinds: Notification['kind'][]; emailDigest: boolean; emailVerified: boolean }`, `interface NotifySettingsInput { kinds?: Notification['kind'][]; emailDigest?: boolean }`; schema `notifySettingsSchema`, `notifySettingsInputSchema`.
- Produces, `Repo`: `getNotifySettings(userId: string): Promise<{ mutedKinds: Notification['kind'][]; digestAt: string | null; emailVerified: boolean } | null>`; `saveNotifySettings(userId: string, p: { mutedKinds?: Notification['kind'][]; digestAt?: string | null }): Promise<void>`.
- Produces, service: `getNotifySettings(viewer: Me | null): Promise<NotifySettings>`, `saveNotifySettings(viewer: Me | null, input: NotifySettingsInput): Promise<NotifySettings>`.

- [ ] **Step 1: Test thất bại** trong `notify-settings.test.ts`:

```ts
it('mặc định nhận mọi loại, email tắt', ...)            // kinds toEqual ['new_chapter','reply','system'], emailDigest false
it('bỏ một loại rồi bật lại', ...)                       // save { kinds: ['reply'] } → ['reply']; save cả ba → cả ba; kinds [] hợp lệ
it('chỉ gửi emailDigest thì kinds giữ nguyên', ...)
it('bật email khi đang bật: digestAt giữ nguyên', ...)   // repo.getNotifySettings().digestAt bằng nhau sau hai lần bật
it('tắt rồi bật: digestAt là giờ bật', ...)
it('email chưa xác minh: bật bị 409, tắt vẫn được', ...) // spy getNotifySettings trả emailVerified false
it('khách: 401', ...)
```

Trong `schema.test.ts`: dòng `notifications` chèn không nêu `pushed` thì `pushed = false`.

- [ ] **Step 2:** `pnpm vitest run tests/unit/services/notify-settings.test.ts`. Expected: FAIL, không tìm thấy module.
- [ ] **Step 3: Schema.** `user.mutedKinds: text().array().notNull().default([])`; `user.digestAt: timestamp({ withTimezone: true })`; `notifications.pushed: boolean().notNull().default(false)` và `index().on(t.createdAt).where(sql\`not pushed\`)`; bảng `pushSubscriptions` ('push_subscriptions'): `endpoint` PK, `userId` và `sessionId` not null, `references … onDelete: 'cascade'`, `p256dh`, `auth`, `createdAt`; index `userId`, index `sessionId`. Chạy `pnpm db:generate`, rồi sửa tay migration để dòng cũ không bị gửi: thêm cột với `DEFAULT true NOT NULL`, câu kế `ALTER COLUMN "pushed" SET DEFAULT false`.
- [ ] **Step 4: Repo, service, route.** Mock giữ trong `State`: `notify: Map<string, { mutedKinds; digestAt }>`, `emailVerified` luôn true. `kinds` trả theo thứ tự cố định `new_chapter, reply, system`. Lỗi 409: `AppError('EMAIL_UNVERIFIED', 409, 'Email chưa được xác minh')`. Route `GET`, `PUT` theo mẫu `me/settings/route.ts`.
- [ ] **Step 5:** Chạy lại Step 2, rồi `pnpm test:db`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(notify): cài đặt loại thông báo và email tóm tắt`.

### Task 2: Đăng ký thiết bị

**Files:**
- Modify: `src/server/repo.ts`, `src/server/db/repo/push.ts`, `src/server/mock/push.ts`, `src/server/session.ts`, `src/lib/api/schemas.ts`
- Create: `src/server/services/push.ts`, `src/app/api/v1/me/push/route.ts`
- Test: `tests/unit/push-endpoint.test.ts`, `tests/db/push.test.ts`, `tests/unit/api/authed-routes.test.ts`

**Interfaces:**
- Produces, schema: `pushSubscriptionSchema` (`{ endpoint, keys: { p256dh, auth } }`), `pushEndpointSchema` (`{ endpoint }`); hàm `isPushEndpoint(url: string): boolean` đặt cạnh schema.
- Produces, `Repo`: `savePushSubscription(s: { endpoint: string; userId: string; sessionId: string; p256dh: string; auth: string; now: string }): Promise<void>` (upsert theo endpoint, `createdAt = now`, rồi giữ 10 dòng mới nhất của người đó); `deletePushSubscription(endpoint: string): Promise<void>`.
- Produces, `session.ts`: `viewerSessionId(): Promise<string | null>` (Better Auth `getSession().session.id`; chế độ giả trả `'mock'` khi có vai trò).
- Produces, service: `savePush(viewer: Me | null, sessionId: string | null, input): Promise<void>`, `deletePush(viewer: Me | null, endpoint: string): Promise<void>`.

- [ ] **Step 1: Test thất bại.** `isPushEndpoint` đúng với `https://fcm.googleapis.com/fcm/send/x`, `https://updates.push.services.mozilla.com/wpush/v2/x`, `https://web.push.apple.com/x`, `https://wns2-sg2p.notify.windows.com/w/?token=x`; sai với `http://fcm.googleapis.com/x`, `https://fcm.googleapis.com:8443/x`, `https://fcm.googleapis.com.evil.com/x`, `https://evilpush.apple.com/x`, `https://user@fcm.googleapis.com/x`, `https://localhost/x`, `https://169.254.169.254/x`, chuỗi 1.001 ký tự, chuỗi không phải URL. Schema từ chối `p256dh` không đủ 65 byte và `auth` không đủ 16 byte.

`tests/db/push.test.ts` (tự chèn dòng `session`):

```ts
it('đăng ký lại cùng endpoint: một dòng, chuyển sang người và phiên mới', ...)
it('thiết bị thứ 11 đẩy cái cũ nhất ra', ...)
it('xóa phiên thì mất thiết bị của phiên đó, không mất của phiên khác', ...)
it('xóa theo endpoint, không có thì không lỗi', ...)
```

`authed-routes.test.ts`: khách gọi `PUT` và `DELETE /me/push` nhận 401.

- [ ] **Step 2:** Chạy ba file (file DB bằng `pnpm test:db tests/db/push.test.ts`). Expected: FAIL.
- [ ] **Step 3: Cài đặt.** So host bằng `===` hoặc `endsWith('.' + suffix)` trên `URL.hostname`. Route gọi `rateLimit(\`push:${me.id}\`, 60, 3600)`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Commit** `feat(push): lưu thiết bị nhận thông báo đẩy`.

### Task 3: Chữ an toàn và lượt gửi push

**Files:**
- Create: `src/lib/notice-text.ts`, `src/server/push-send.ts`
- Modify: `package.json`, `src/server/env.ts`, `src/server/repo.ts`, `src/server/db/repo/push.ts`, `src/server/mock/push.ts`, `src/server/services/push.ts`
- Test: `tests/unit/notice-text.test.ts`, `tests/unit/env.test.ts`, `tests/db/push.test.ts`, `tests/db/committed/push-claim.test.ts`

**Interfaces:**
- Produces, `notice-text.ts`: `interface NoticeSource { kind: Notification['kind']; text: string; href: string; storyVisible: boolean }`; `noticeText(n: NoticeSource): { text: string; emailHref: string }`. `storyVisible` đúng chỉ khi `href` trỏ tới truyện còn tồn tại và không 18+.
- Produces, `Repo`: `interface PendingPush { id: string; kind; text: string; href: string; storyId: string | null; storyVisible: boolean; targets: { endpoint: string; p256dh: string; auth: string }[] }`; `claimPushes(limit: number, since: string): Promise<PendingPush[]>`. Bản giả trả `[]`, kèm comment lý do.
- Produces, `env.ts`: `vapid?: { publicKey: string; privateKey: string }`.
- Produces, `push-send.ts`: `type PushResult = 'ok' | 'gone' | 'failed'`; `sendPush(target, payload: string): Promise<PushResult>`.
- Produces, service: `deliverPushes(o?: { budgetMs?: number; send?: typeof sendPush }): Promise<void>`; `pushPublicKey(): string | null` (null ở chế độ giả hoặc thiếu khóa).
- Payload JSON: `{ id, body, href, tag }`; `tag` là `story:{storyId}` với `new_chapter` có `storyId`, còn lại `notice:{id}`.

- [ ] **Step 1: Test thất bại.** `noticeText`: truyện thường giữ nguyên chữ và `href`; `storyVisible: false` cho ba câu chung đúng loại và `emailHref: '/thong-bao'`. `parseServerEnv`: thiếu một trong hai khóa thì `vapid` undefined.

`tests/db/push.test.ts`, với `send` giả ghi lại lời gọi:

```ts
it('gửi tới mọi thiết bị của người nhận, đúng payload', ...)
it('truyện 18+, truyện đã xóa, href /tac-gia: payload không chứa tên truyện trong body và tag', ...)
it('bỏ qua và đánh dấu: đã đọc, loại đã tắt, không có thiết bị, quá 48 giờ', ...) // send không được gọi, pushed = true cả bốn
it('gone xóa đúng thiết bị đó, failed thì giữ; thiết bị kia vẫn nhận', ...)
it('send ném lỗi: deliverPushes không ném, các dòng khác vẫn gửi', ...)
it('hết ngân sách thì phần còn lại vẫn pushed = false', ...)   // 25 dòng, budgetMs 0 → đúng 20 dòng được nhận
it('thiếu VAPID và không truyền send: không đổi dòng nào', ...)
```

`committed/push-claim.test.ts`: hai `deliverPushes` chạy song song trên 30 thông báo thì mỗi id gửi đúng một lần; dọn dữ liệu sau test.

- [ ] **Step 2:** Chạy các file. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** `pnpm add web-push@^3.6.7`, `pnpm add -D @types/web-push@^3.6.4`. `claimPushes` là một transaction: (a) đánh dấu mọi dòng thuộc nhóm bỏ qua; (b) nhận `limit` dòng cũ nhất. Cả hai chọn id bằng `for update skip locked` theo `created_at, id`, để hai lượt không khóa chéo nhau. Truyện tìm bằng `split_part(href, '/', 3)` khi `href like '/truyen/%'`. Vòng lặp luôn nhận ít nhất một lô rồi mới xét ngân sách. `sendPush`: `TTL` 86.400, `timeout` 5.000, 404/410 là `gone`, lỗi khác ghi log host và mã lỗi rồi trả `failed`. Subject: `SITE_URL` nếu là https, ngược lại `mailto:dev@example.com`.
- [ ] **Step 4:** Chạy lại, rồi `pnpm build` để chắc `web-push` đóng gói được (lỗi thì thêm vào `serverExternalPackages`). Expected: PASS.
- [ ] **Step 5: Commit** `feat(push): gửi thông báo đẩy theo lô, giấu tên truyện 18+`.

### Task 4: Nối vào các chỗ tạo thông báo

**Files:**
- Modify: `src/server/services/{push,shared,author,comments,admin,admin-stories,applications,chapter-reports,claims}.ts`, `src/app/api/cron/cleanup/route.ts`
- Test: `tests/unit/deliver-soon.test.ts`, `tests/unit/api/cron-cleanup.test.ts`, `tests/db/push.test.ts`

**Interfaces:**
- Consumes: `deliverPushes`, `pushPublicKey`.
- Produces: `deliverSoon(): void`, không bao giờ ném; không làm gì khi `pushPublicKey()` null.

- [ ] **Step 1: Test thất bại.** `deliver-soon.test.ts` (giả `next/server`): có khóa thì `after` được gọi một lần với hàm chạy `deliverPushes`; `after` ném (gọi ngoài request) thì `deliverSoon` không ném; `deliverPushes` bị từ chối thì lỗi được ghi log, không thoát ra ngoài. Bảng `it.each`: từng service ở trên gọi `deliverSoon` đúng một lần khi thành công và không gọi khi thao tác bị từ chối; `publishDue` gọi cả khi không có chương nào tới giờ. `cron-cleanup.test.ts`: `deliverPushes` chạy sau `checkUsageAlerts`.
- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Gọi `deliverSoon()` ngay sau lời gọi repo thành công. `push.ts` không import `shared.ts` (test `import-cycles` canh).
- [ ] **Step 4:** `pnpm test`, `pnpm test:db`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(push): báo ngay sau khi đăng chương, trả lời và duyệt`.

### Task 5: Service worker và đăng ký ở trình duyệt

**Files:**
- Modify: `public/sw.js`, `src/app/(site)/layout.tsx`
- Create: `src/lib/push-client.ts`, `src/components/shell/PushSync.tsx`
- Test: `tests/unit/sw.test.ts`, `tests/unit/push-client.test.ts`

**Interfaces:**
- Consumes: payload ở Task 3; `PUT`/`DELETE /api/v1/me/push`; `PUT /api/v1/me/notifications/{id}/read` (đã có).
- Produces, `push-client.ts`: `type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'`; `readPushState(userId: string): Promise<PushState>`; `enablePush(publicKey: string, userId: string): Promise<PushState>`; `disablePush(): Promise<void>`; `syncPush(userId: string): Promise<void>`. Khóa `localStorage`: `push-user`.
- Produces: `<PushSync userId={string} />`, trả null.

- [ ] **Step 1: Test thất bại.** `sw.test.ts` chạy nội dung file bằng `node:vm` với `self` giả:

```ts
it('push: hiện "Truyện Ơi" với body, tag, icon /icons/icon-192.png', ...)
it('push hỏng hoặc rỗng: vẫn hiện "Bạn có thông báo mới từ Truyện Ơi."', ...)
it('chạm: đóng, đánh dấu đã đọc, điều hướng cửa sổ đang mở rồi focus', ...)
it('chạm khi không có cửa sổ: openWindow(href)', ...)
it('đánh dấu đã đọc lỗi thì vẫn mở trang', ...)
it('href khác origin, "//evil.com", "javascript:": mở /thong-bao', ...)
it('không đăng ký fetch', ...)
```

`push-client.test.ts`: iPhone không standalone là `ios-install`; iPadOS báo `MacIntel` với `maxTouchPoints > 1` cũng vậy; thiếu `PushManager` là `unsupported`; quyền `default` sau khi hỏi là `off` và không gọi API; `PUT` lỗi thì `unsubscribe()` rồi ném; `syncPush` đúng tài khoản gọi `PUT` một lần dù component gắn lại nhiều lần; khác tài khoản thì `unsubscribe()`, `DELETE`, xóa `push-user`; chưa từng đăng ký thì không gọi gì.

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Biến mức module nhớ `userId` đã đồng bộ, tự mất khi tải lại trang (đăng xuất và đăng nhập đều tải lại). `navigate()` bị từ chối thì dùng `openWindow`. `PushSync` đặt cạnh `SessionRefresh`, chỉ khi không ở chế độ giả. Sửa comment đầu `sw.js` cho đúng việc mới.
- [ ] **Step 4:** Chạy lại và `pnpm e2e tests/e2e/pwa.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(push): service worker nhận thông báo và mở đúng trang`.

### Task 6: Khung "Thông báo" ở màn Tôi

**Files:**
- Create: `src/components/me/NotifySettings.tsx`
- Modify: `src/app/(site)/toi/page.tsx`
- Test: `tests/unit/components/notify-settings.test.tsx`, `tests/unit/toi-page.test.tsx`, `tests/e2e/notifications.spec.ts`

**Interfaces:**
- Consumes: `getNotifySettings` (Task 1), `pushPublicKey` (Task 3), `push-client` (Task 5).
- Produces: `<NotifySettings userId email initial={NotifySettings} pushKey={string | null} emailAvailable={boolean} />`; `emailAvailable` là chế độ giả hoặc có `serverEnv().smtp`.

- [ ] **Step 1: Test thất bại.** Component: năm tình trạng ở bảng 5.1 hiện đúng chữ trong spec; `pushKey` null thì không có dòng push; `emailAvailable` false thì không có dòng email; cả hai ẩn thì không hiện khung; email chưa xác minh thì công tắc khóa và có link `/quen-mat-khau`; lưu lỗi thì công tắc và ô chọn giữ trạng thái cũ, có toast; đóng hộp xin quyền thì công tắc Tắt, không toast; không gọi `Notification.requestPermission` lúc mở trang.

E2e (dữ liệu giả): ở `/toi` bật "Email tóm tắt mỗi ngày", bỏ "Hệ thống", tải lại, cả hai còn nguyên; cuối test trả lại như cũ.

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo `AdultSetting.tsx`: tiêu đề "Thông báo", cả hàng là vùng chạm ≥ 44px, dùng `Switch`, `Checkbox`, `Label` có sẵn. Tình trạng push chưa đọc xong thì công tắc khóa, giữ chỗ để không nhảy trang.
- [ ] **Step 4:** Chạy lại, thêm `tests/e2e/app-fit.spec.ts` và `tests/unit/touch-targets.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(notify): khung Thông báo ở màn Tôi`.

### Task 7: Email tóm tắt hằng ngày

**Files:**
- Create: `src/server/db/repo/digest.ts`, `src/server/services/digest.ts`, `src/server/unsubscribe.ts`
- Modify: `src/server/{mail,env,repo}.ts`, `src/server/db/repo/index.ts`, `src/server/mock/push.ts`, `src/app/api/cron/cleanup/route.ts`
- Test: `tests/unit/mail.test.ts`, `tests/unit/unsubscribe.test.ts`, `tests/db/digest.test.ts`, `tests/unit/api/cron-cleanup.test.ts`

**Interfaces:**
- Consumes: `noticeText` (Task 3), `hitRateLimit` (đã có).
- Produces, `Repo`: `interface DigestRow { userId: string; email: string; total: number; items: NoticeSource[] }` (tối đa 20 mục, mới nhất trước); `listDigests(limit: number, now: string): Promise<DigestRow[]>`; `finishDigest(userId: string, at: string): Promise<void>` (không bật lại người vừa tắt).
- Produces, `mail.ts`: `sendMail(m: { to; subject; text; headers?: Record<string, string> })`, `isRecipientRejected(e: unknown): boolean` (nodemailer `code === 'EENVELOPE'` và `command === 'RCPT TO'`).
- Produces, `unsubscribe.ts`: `unsubscribeToken(userId: string): string`, `isUnsubscribeToken(userId: string, token: string): boolean`; khóa là HMAC-SHA256 của `'email-unsubscribe'` bằng `BETTER_AUTH_SECRET`, so bằng `timingSafeEqual`.
- Produces, `env.ts`: `digestDailyMax: number` từ `DIGEST_DAILY_MAX`, mặc định 70, số nguyên ≥ 0, sai thì báo như biến hỏng khác.
- Produces, service: `sendDigests(now: string, deadline: number): Promise<void>`; `deadline` là mốc `Date.now()`.

- [ ] **Step 1: Test thất bại.** `tests/db/digest.test.ts`, giả `sendMail`:

```ts
it('chỉ người đã bật, đã xác minh, có thông báo chưa đọc, đúng loại, trong (digest_at, now]', ...)
it('tiêu đề "Bạn có N thông báo mới trên Truyện Ơi", 20 dòng mới nhất, "và N thông báo khác", link hủy, hai header', ...)
it('truyện 18+: thư không chứa tên truyện và slug', ...)
it('digest_at cũ nhất đi trước, dừng ở DIGEST_DAILY_MAX', ...)
it('chạy hai lần cùng ngày: không ai nhận lại, tổng không vượt giới hạn', ...)
it('địa chỉ bị từ chối: digest_at tiến lên, người sau vẫn nhận', ...)
it('lỗi kết nối: digest_at giữ nguyên, dừng lượt', ...)
it('quá deadline: không gửi thêm', ...)
it('thiếu SMTP: không gửi, không đổi digest_at', ...)
it('tắt email giữa lượt: finishDigest không bật lại', ...)
```

`unsubscribe.test.ts`: token đúng; token của người khác, chuỗi rỗng, chuỗi khác độ dài đều sai và không ném. `cron-cleanup.test.ts`: `sendDigests` chạy cuối, `deadline` là lúc bắt đầu cộng 45 giây; nó lỗi thì cron vẫn trả kết quả.

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Trước lượt đọc số đã gửi bằng `hitRateLimit('digest', 86_400, now, 0)`; mỗi thư thành công cộng 1. Gửi lần lượt, mỗi thư đua với 10 giây; quá giờ tính như lỗi kết nối. Link dùng `siteUrl`. Header: `List-Unsubscribe: <{siteUrl}/api/v1/email/unsubscribe?u=…&t=…>`, `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Commit** `feat(notify): email tóm tắt hằng ngày`.

### Task 8: Hủy nhận email

**Files:**
- Create: `src/app/api/v1/email/unsubscribe/route.ts`, `src/app/(info)/huy-email/page.tsx`, `src/components/info/UnsubscribeButton.tsx`
- Modify: `src/proxy.ts` (`PUBLIC` thêm `/huy-email`), `src/server/services/notify-settings.ts`
- Test: `tests/unit/api/unsubscribe.test.ts`, `tests/unit/proxy.test.ts`, `tests/e2e/info.spec.ts`

**Interfaces:**
- Consumes: `isUnsubscribeToken` (Task 7), `saveNotifySettings` của `Repo` (Task 1).
- Produces: `unsubscribeEmail(userId: string, token: string): Promise<void>`; token sai: `AppError('VALIDATION_ERROR', 400, 'Liên kết hủy không hợp lệ')`. Ở chế độ giả mọi token đều sai.

- [ ] **Step 1: Test thất bại.** Route: token đúng thì 204 và `digestAt` null, gọi lần hai vẫn 204; thân form `List-Unsubscribe=One-Click` không có `Origin` vẫn 204; token sai hoặc thiếu tham số là 400, không đổi gì. Proxy: khách mở `/huy-email` không bị chuyển hướng, `/huy-email-khac` thì có. E2e: khách mở `/huy-email?u=x&t=sai`, thấy nút "Hủy nhận email", mở trang không tự gọi API, bấm thì thấy "Liên kết hủy không hợp lệ".
- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Trang `noindex`, `referrer: 'no-referrer'`. Thành công hiện "Đã hủy. Bạn có thể bật lại ở màn Tôi."
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Commit** `feat(notify): link hủy nhận email tóm tắt`.

### Task 9: Tài liệu, thử tay, kiểm toàn bộ

**Files:**
- Modify: `src/lib/info-pages.ts`, `docs/superpowers/specs/2026-12-10-truyen-api-design.md`, `docs/superpowers/specs/2026-12-09-truyen-platform-design.md` (màn Tôi, mục P2), `docs/superpowers/specs/2026-12-13-pwa-18-design.md` (dòng "không push"), `.env.example`, `README.md`, `docker-compose.prod.yml`
- Test: `tests/unit/info-pages.test.ts`

- [ ] **Step 1: Test thất bại:** trang bảo mật nhắc "thông báo đẩy" cùng Google, Mozilla, Apple, Microsoft; trang hướng dẫn có cách bật, kể cả "Thêm vào MH chính" trên iPhone.
- [ ] **Step 2: Viết** chính sách, hướng dẫn, spec API (5 endpoint, 2 kiểu), biến `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `DIGEST_DAILY_MAX` ở ba nơi cấu hình, lệnh `pnpm exec web-push generate-vapid-keys`.
- [ ] **Step 3: Thử tay** trên Chrome, `MOCK=0`, khóa VAPID dev trong `.env` (không commit): bật, đóng tab, tác giả đăng chương, thông báo hiện, chạm mở đúng chương; đăng xuất rồi đăng chương nữa thì không còn thông báo. Ghi kết quả thật; bước nào không thử được thì nói rõ.
- [ ] **Step 4: Kiểm toàn bộ:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:db`, `pnpm e2e`, `pnpm db:seed` rồi e2e với `MOCK=0`. Expected: tất cả PASS.
- [ ] **Step 5: Commit** `docs(notify): chính sách, hướng dẫn và cấu hình thông báo đẩy`.
