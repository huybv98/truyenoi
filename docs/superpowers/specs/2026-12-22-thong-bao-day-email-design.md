# Thông báo đẩy và email tóm tắt (P2)

Ngày: 2026-12-22. Thuộc P2 trong spec nền tảng (`2026-12-09-truyen-platform-design.md`, mục 7: "P2: thông báo đẩy (push), email"). Thống kê tác giả và nhóm dịch là hai phần sau, có spec riêng.

## 1. Mục đích

Hiện người dùng chỉ biết có chương mới, trả lời bình luận hay thông báo hệ thống khi mở site và nhìn chuông. Mục tiêu: báo tới thiết bị ngay khi có việc, và cho người không dùng được push một email tóm tắt mỗi ngày, để họ quay lại đọc.

Thành công là: người theo dõi truyện bật thông báo, đóng site, tác giả đăng chương, thiết bị hiện "… vừa có chương 12.", chạm vào là mở đúng chương.

## 2. Mục tiêu, không làm, không được xảy ra

Mục tiêu:
- Push cho cả ba loại thông báo đang có (`new_chapter`, `reply`, `system`), bật tắt theo thiết bị.
- Email tóm tắt tối đa một lần mỗi ngày, bật tắt theo tài khoản, có link hủy nhận.
- Chọn loại thông báo muốn nhận, áp dụng cho cả push và email. Chuông trên site luôn đủ mọi loại.

Không làm:
- Email ngay cho từng thông báo, email quảng cáo, giờ yên lặng, tắt riêng từng truyện.
- Đọc offline, push cho app Expo (P3).
- Thêm loại thông báo mới.

Không được xảy ra:
- Gửi thông báo cho người không tự bật; site tự bật hộp xin quyền.
- Lộ tên truyện 18+ trên màn hình khóa hoặc trong email.
- Người khác dùng chung máy nhận thông báo của tài khoản đã đăng xuất.
- Email tóm tắt dùng hết hạn mức làm hỏng email đặt lại mật khẩu.
- Đăng chương bị chậm hoặc bị lỗi vì gửi push hỏng.
- Server bị lợi dụng để gọi tới địa chỉ tùy ý qua endpoint do trình duyệt gửi lên.

## 3. Ràng buộc

- Luật `AGENTS.md`; giả và Postgres như nhau; 0đ: không dịch vụ trả tiền, không cron thường xuyên (chỉ cron hằng ngày sẵn có, 19:00 UTC, tức 2 giờ sáng giờ Việt Nam).
- **Tiền:** cả push và email đều làm được với 0đ. Email cần một dịch vụ SMTP. Resend Free (100 email/ngày) đòi tên miền riêng, có phí; Brevo với địa chỉ gửi đã xác minh hoặc Gmail với mật khẩu ứng dụng thì không cần tên miền (README, bước deploy 6). Chưa có `SMTP_URL`/`MAIL_FROM` thì phần email ẩn; có rồi thì chạy, không sửa code. Hạn mức gửi dùng chung với đặt lại mật khẩu.
- iPhone/iPad: push cần iOS 16.4 trở lên và site đã thêm vào màn hình chính.
- Thông báo được ghi trong transaction, mỗi người nhận một dòng. Không gọi mạng trong transaction.
- `after()` của Next là cố gắng hết sức: không thử lại, dừng khi hết thời gian của hàm.

## 4. Các cách đã cân nhắc

| Cách | Ưu | Nhược |
|---|---|---|
| **A. Push ngay + email tóm tắt mỗi ngày** | Nhanh, và ai không dùng push vẫn có email | Phải giới hạn số email mỗi ngày |
| B. Chỉ push | Nhỏ nhất | iPhone không cài site thì không nhận gì |
| C. Push + email ngay từng thông báo | Đủ nhất | Hết 100 email rất nhanh, hỏng cả đặt lại mật khẩu |

**Đã chọn: A**, phần cần tiền để sau (chủ dự án, 2026-12-22: việc nào của email làm được trước thì làm trước).

## 5. Thiết kế

### 5.1 Giao diện

Khung "Thông báo" ở màn Tôi (`/toi`), ngay trên khung "Nội dung", cùng kiểu với `AdultSetting`:

```
Thông báo
  Thông báo trên thiết bị này                    [ Tắt ]
  Báo ngay khi có chương mới, kể cả khi đã đóng site.
  Email tóm tắt mỗi ngày                         [ Tắt ]
  Gửi tới ten@email.com khi có thông báo chưa đọc.
  Nhận về
  ☑ Chương mới   ☑ Trả lời bình luận   ☑ Hệ thống
```

Dòng push:

| Tình trạng | Hiện |
|---|---|
| Server thiếu khóa VAPID, hoặc chế độ dữ liệu giả | Ẩn dòng |
| iPhone/iPad, chưa mở từ màn hình chính | Không có công tắc: "Trên iPhone, hãy bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở Truyện Ơi từ đó để bật." |
| Trình duyệt không hỗ trợ | "Trình duyệt này không hỗ trợ thông báo đẩy." |
| Người dùng đã chặn quyền | Công tắc khóa: "Bạn đã chặn thông báo. Mở cài đặt trang của trình duyệt để cho phép." |
| Khác | Công tắc; chỉ xin quyền khi người dùng gạt sang Bật |

Dòng email: ẩn khi chưa cấu hình SMTP (chế độ dữ liệu giả thì luôn hiện để xem được giao diện). Tài khoản có `emailVerified = false` thì công tắc khóa, kèm "Email chưa được xác minh. Đặt lại mật khẩu qua email một lần để xác minh." và link `/quen-mat-khau`.

Vì sao không thêm thư xác minh riêng: `emailVerified` còn cho phép liên kết Google. Kẻ đăng ký trước bằng email của người khác có thể khiến chủ email bấm link xác minh, rồi giữ quyền vào tài khoản. Đặt lại mật khẩu an toàn vì nó hủy mọi phiên và đổi mật khẩu.

"Nhận về" ẩn khi cả hai dòng trên đều ẩn. Bỏ chọn hết là hợp lệ: không gửi gì. Công tắc và ô chọn chỉ đổi sau khi server lưu xong; lỗi thì báo toast.

### 5.2 Dữ liệu

- Bảng `push_subscriptions`: `endpoint` (khóa chính), `user_id` (xóa theo user), `session_id` (tham chiếu `session`, xóa theo phiên), `p256dh`, `auth`, `created_at`; index theo `user_id` và `session_id`. Gắn với phiên để đăng xuất và đặt lại mật khẩu tự xóa thiết bị ngay ở server, không phụ thuộc trình duyệt. Tối đa 10 thiết bị mỗi người, thêm nữa thì xóa cái cũ nhất. Endpoint đã có thì cập nhật sang người và phiên vừa gửi.
- `user.muted_kinds` (mảng text, mặc định rỗng): loại đã bỏ chọn. Loại thêm sau này mặc định được nhận.
- `user.digest_at` (timestamp, null được): null là tắt email; có giá trị là đã gửi xong mọi thông báo tới lúc đó. Bật thì đặt bằng giờ hiện tại, nên không gửi lại thông báo cũ.
- `notifications.pushed` (boolean): false là chờ gửi push. Dòng có sẵn lúc migrate là true, dòng mới mặc định false. Index một phần trên `pushed = false`.

Không thêm trường vào `Me`.

### 5.3 API (chỉ thêm)

| Endpoint | Việc |
|---|---|
| `GET /api/v1/me/notify-settings` | `{ kinds: Notification['kind'][], emailDigest: boolean, emailVerified: boolean }`; `kinds` là các loại đang nhận |
| `PUT /api/v1/me/notify-settings` | thân `{ kinds?, emailDigest? }`, trả như GET. Bật email khi chưa xác minh: 409 |
| `PUT /api/v1/me/push` | thân `{ endpoint, keys: { p256dh, auth } }`, 204. Giới hạn 60 lần/giờ/người |
| `DELETE /api/v1/me/push` | thân `{ endpoint }`, 204; cần đăng nhập, xóa theo endpoint (5.6), không có thì vẫn 204 |
| `POST /api/v1/email/unsubscribe` | query `u`, `t`; không cần đăng nhập; 204, sai chữ ký thì 400 |

`endpoint` phải là `https`, cổng mặc định, và host thuộc danh sách dịch vụ push: `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`. Khác thì 400. Kiểm cả độ dài: endpoint tối đa 1.000 ký tự, khóa đúng cỡ của chuẩn (65 và 16 byte sau khi giải base64url).

### 5.4 Gửi push

Bảng `notifications` là hàng đợi, nên mọi chỗ đang tạo thông báo giữ nguyên trong transaction.

1. Sau khi transaction xong, service gọi `deliverSoon()`, hàm này dùng `after()` để chạy `deliverPushes()` sau khi đã trả lời. Các chỗ gọi: đăng chương, trả lời bình luận, và mọi thông báo hệ thống (duyệt, từ chối, khôi phục, gỡ truyện, đơn tác giả, báo lỗi chương). `publishDue()` (tối đa mỗi phút một lần khi có người đọc) luôn gọi, dù có chương vừa lên hay không, để gửi tiếp phần còn chờ. Cron hằng ngày gọi thẳng `deliverPushes()` sau `checkUsageAlerts`.
2. `deliverPushes()` nhận từng lô 20 dòng `pushed = false`, đổi sang true ngay lúc nhận (`for update skip locked`), rồi mới gửi song song. Mỗi thông báo được gửi nhiều nhất một lần: mất một push chấp nhận được vì chuông vẫn còn, còn gửi trùng thì phiền. Lô nhỏ để hàm bị ngắt giữa chừng thì mất ít.
3. Bỏ qua, nhưng vẫn đánh dấu: thông báo đã đọc, loại đã bỏ chọn, người không có thiết bị, dòng tạo quá 48 giờ (để lúc mới bật VAPID không gửi dồn). Các dòng này được loại bằng một câu lệnh trước khi nhận lô, không chiếm chỗ trong lô.
4. Mỗi cái chờ tối đa 5 giây. Sau 8 giây thì không nhận lô mới, vừa cho cả gói Vercel cũ giới hạn 10 giây trong đa số trường hợp. Phần chưa nhận chờ lượt sau. Hệ quả chấp nhận: truyện có hàng nghìn người theo dõi thì người cuối nhận chậm vài phút, hoặc lâu hơn khi site vắng.
5. Dịch vụ push trả 404 hoặc 410 thì xóa thiết bị đó. Lỗi khác thì ghi log (không ghi endpoint đầy đủ) và bỏ qua.
6. Thiếu khóa VAPID hoặc ở chế độ dữ liệu giả thì `deliverPushes()` không gửi gì cho trình duyệt.
7. App trên điện thoại (thêm 2026-12-26): cùng hàng đợi này, gửi qua Expo khi có `EXPO_ACCESS_TOKEN`, độc lập với khóa VAPID (`apps/web/src/server/expo-push.ts`, kế hoạch `plans/2026-12-22-app-3-push-phat-hanh.md`).

Dùng thư viện `web-push` (MPL-2.0) để mã hóa và ký, không tự viết mật mã. Đây là dependency mới duy nhất, cùng `@types/web-push`.

Biến môi trường mới, một nhóm không bắt buộc: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`. README ghi lệnh tạo khóa. Subject của VAPID là `SITE_URL` khi là https; máy dev chạy http thì dùng một địa chỉ `mailto:` giữ chỗ. Khóa công khai do trang server truyền xuống, không đóng cứng lúc build.

### 5.5 Nội dung và quyền riêng tư

Một hàm dùng chung cho push và email quyết định chữ hiện ra:
- `href` trỏ tới một truyện (`/truyen/{slug}…`) còn tồn tại và không gắn 18+: dùng nguyên `text`.
- Mọi trường hợp khác (truyện 18+, truyện đã xóa, `href` không chứa slug như `/tac-gia`): dùng câu chung theo loại: "Truyện bạn theo dõi vừa có chương mới.", "Có người trả lời bình luận của bạn.", "Bạn có thông báo mới từ Truyện Ơi."
- Hàm trả cả chữ và link. Email in link ra thành chữ, mà slug chứa tên truyện, nên khi dùng câu chung thì link trong email là `/thong-bao`. Push không hiện link nên giữ `href` thật.

Payload push: tiêu đề "Truyện Ơi", nội dung, `href`, id thông báo, và `tag`. `tag` của chương mới theo từng truyện, nên đăng dồn 10 chương chỉ còn một thông báo mới nhất trên máy; loại khác dùng id thông báo. `tag` không chứa slug hay tên truyện.

Push tới app (thêm 2026-12-26) khác ở chỗ Expo, Google và Apple đọc được nội dung. Khi dùng câu chung, `href` là `/thong-bao` như email, và `tag` của mọi chương mới là `story:hidden`, vì API công khai trả id truyện cùng với tên.

### 5.6 Service worker và đăng xuất

- `public/sw.js` thêm `push` (luôn hiện một thông báo, kể cả payload hỏng) và `notificationclick`: đóng thông báo, đánh dấu đã đọc bằng endpoint sẵn có, rồi đưa cửa sổ đang mở của site tới `href` hoặc mở cửa sổ mới. Chỉ mở đường dẫn cùng origin. Vẫn không có `fetch` handler và không cache.
- Đăng xuất hoặc đặt lại mật khẩu: Better Auth xóa phiên, dòng push bị xóa theo ngay. Không phải sửa nút Đăng xuất.
- Phiên hết hạn mà người dùng không đăng xuất: vẫn nhận thông báo. Đây là chủ ý, vì phiên chỉ kéo dài 7 ngày sau lần mở site cuối, đúng nhóm người cần được nhắc quay lại. Nhiều nhất 30 ngày sau khi hết hạn: cron hằng ngày xóa phiên hết hạn lâu hơn thế, dòng push mất theo (thêm 2026-12-26). Nhờ vậy máy đăng xuất lúc mất mạng không nhận thông báo của người đó mãi.
- Lúc bật, trình duyệt lưu id tài khoản vào `localStorage`. Mỗi lần tải trang khi đã đăng nhập (không tính chuyển trang trong site): đúng id đó thì gửi lại `PUT /me/push` để gắn với phiên hiện tại, nên đăng nhập lại không phải bật lại; khác id thì hủy đăng ký ở trình duyệt và gửi `DELETE /me/push`.
- `DELETE /me/push` vì vậy xóa theo endpoint của bất kỳ ai: endpoint là chuỗi bí mật chỉ trình duyệt đó biết.

### 5.7 Email tóm tắt

- Chạy cuối cron hằng ngày. Cron có 60 giây: tới giây thứ 45 kể từ lúc cron bắt đầu thì không gửi thêm email, mỗi email chờ tối đa 10 giây.
- Chọn người có `digest_at` khác null, `email_verified` đúng và có ít nhất một thông báo chưa đọc, thuộc loại đang nhận, tạo sau `digest_at`. Người có `digest_at` cũ nhất đi trước, nên ai bị hoãn hôm nay thì được ưu tiên hôm sau.
- Tối đa `DIGEST_DAILY_MAX` email mỗi ngày (theo ngày UTC, đếm trong bảng `rate_limits`, nên cron chạy trùng cũng không vượt), mặc định 70, chừa 30 cho đặt lại mật khẩu ở dịch vụ chỉ cho 100.
- Gửi lần lượt. Gửi được thì cập nhật `digest_at` bằng giờ của lượt chạy ngay, trước khi gửi thư kế. Máy chủ từ chối địa chỉ nhận thì cũng cập nhật (người đó mất bản tóm tắt hôm nay), để địa chỉ hỏng không đứng mãi đầu hàng và chặn mọi người. Quá 10 giây mà máy chủ thư chưa trả lời thì thư có thể đã đi: cũng cập nhật `digest_at`, để hôm sau không gửi trùng, rồi dừng lượt. Lỗi khác (kết nối, đăng nhập, hết hạn mức) thì giữ nguyên `digest_at` và dừng lượt; không kết nối được trong 8 giây là lỗi kết nối.
- Cả lượt dùng một kết nối SMTP, đóng khi lượt kết thúc, kể cả khi lỗi (thêm 2026-12-29).
- Tiêu đề: "Bạn có N thông báo mới trên Truyện Ơi". Thân là chữ thuần: tối đa 20 dòng mới nhất, mỗi dòng gồm chữ (theo 5.5) và link; còn nữa thì "và N thông báo khác"; cuối thư có link hủy nhận.
- Hủy nhận: link mở trang công khai `/huy-email?u=…&t=…` có nút "Hủy nhận email" gọi endpoint ở 5.3. Không hủy ngay khi mở link, vì bộ quét thư tự mở link. `t` là HMAC của id người dùng, khóa dẫn xuất từ `BETTER_AUTH_SECRET`. Thư có header `List-Unsubscribe` và `List-Unsubscribe-Post` để nút hủy của Gmail dùng được.

### 5.8 Tài liệu kèm theo

Chính sách bảo mật thêm: địa chỉ push của thiết bị khi bật thông báo, và việc gửi qua dịch vụ push của trình duyệt (Google, Mozilla, Apple, Microsoft). Trang hướng dẫn thêm cách bật, kể cả trên iPhone. Cập nhật spec API, `.env.example`, README.

## 6. Kiểm tra

- Unit và DB: từng tình trạng ở 5.1; danh sách host; chuyển endpoint sang người khác; giới hạn 10 thiết bị; hai lượt gửi song song không gửi trùng; từng lý do bỏ qua; 410 xóa thiết bị; truyện 18+ và truyện đã xóa không lộ tên; thứ tự và giới hạn email; địa chỉ bị từ chối thì xuống cuối hàng, lỗi máy chủ thì giữ nguyên và dừng; link email của truyện 18+ không chứa slug; xóa phiên thì mất thiết bị; chữ ký hủy nhận sai.
- Service worker: chạy `public/sw.js` với `self` giả, kiểm `push` và `notificationclick`.
- E2e: khung cài đặt lưu được sau khi tải lại; `/huy-email` mở được khi chưa đăng nhập. Dòng push không có trong e2e (ẩn khi thiếu khóa), kiểm bằng component test.
- Thử tay trên Chrome ở `localhost` với khóa VAPID dev: bật, đóng tab, đăng chương, nhận thông báo, chạm vào mở đúng chương. iPhone và email thật chỉ thử được khi đã deploy.

## 7. Để người làm quyết

Tên file và hàm ngoài những tên đã ghi, cách chia module, cách lấy tình trạng công tắc mà không nháy lúc tải trang, chữ nhỏ trên giao diện nếu cần ngắn hơn.
