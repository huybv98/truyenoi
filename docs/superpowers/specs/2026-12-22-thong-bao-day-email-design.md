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
- **Tiền:** push không mất tiền. Code email làm ngay, nhưng chưa có `SMTP_URL`/`MAIL_FROM` thì phần email ẩn. Resend Free: 100 email/ngày, 3.000/tháng, dùng chung với đặt lại mật khẩu; gửi cho người dùng thật cần tên miền riêng (có phí), chủ dự án mua sau. Lúc đó chỉ đặt biến môi trường, không sửa code.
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
| Server thiếu khóa VAPID | Ẩn dòng |
| iPhone/iPad, chưa mở từ màn hình chính | Không có công tắc: "Trên iPhone, hãy bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở Truyện Ơi từ đó để bật." |
| Trình duyệt không hỗ trợ | "Trình duyệt này không hỗ trợ thông báo đẩy." |
| Người dùng đã chặn quyền | Công tắc khóa: "Bạn đã chặn thông báo. Mở cài đặt trang của trình duyệt để cho phép." |
| Khác | Công tắc; chỉ xin quyền khi người dùng gạt sang Bật |

Dòng email: ẩn khi chưa cấu hình SMTP (chế độ dữ liệu giả thì luôn hiện để xem được giao diện). Tài khoản có `emailVerified = false` thì công tắc khóa, kèm "Email chưa được xác minh. Đặt lại mật khẩu qua email một lần để xác minh." và link `/quen-mat-khau`.

Vì sao không thêm thư xác minh riêng: `emailVerified` còn cho phép liên kết Google. Kẻ đăng ký trước bằng email của người khác có thể khiến chủ email bấm link xác minh, rồi giữ quyền vào tài khoản. Đặt lại mật khẩu an toàn vì nó hủy mọi phiên và đổi mật khẩu.

"Nhận về" ẩn khi cả hai dòng trên đều ẩn. Bỏ chọn hết là hợp lệ: không gửi gì. Công tắc và ô chọn chỉ đổi sau khi server lưu xong; lỗi thì báo toast.

### 5.2 Dữ liệu

- Bảng `push_subscriptions`: `endpoint` (khóa chính), `user_id` (xóa theo user), `p256dh`, `auth`, `created_at`; index theo `user_id`. Tối đa 10 thiết bị mỗi người, thêm nữa thì xóa cái cũ nhất. Endpoint đã có mà người khác đăng ký thì chuyển sang người mới.
- `user.muted_kinds` (mảng text, mặc định rỗng): loại đã bỏ chọn. Loại thêm sau này mặc định được nhận.
- `user.digest_at` (timestamp, null được): null là tắt email; có giá trị là đã gửi xong mọi thông báo tới lúc đó. Bật thì đặt bằng giờ hiện tại, nên không gửi lại thông báo cũ.
- `notifications.pushed` (boolean): false là chờ gửi push. Dòng có sẵn lúc migrate là true, dòng mới mặc định false. Index một phần trên `pushed = false`.

Không thêm trường vào `Me`.

### 5.3 API (chỉ thêm)

| Endpoint | Việc |
|---|---|
| `GET /api/v1/me/notify-settings` | `{ kinds: Notification['kind'][], emailDigest: boolean, emailVerified: boolean }`; `kinds` là các loại đang nhận |
| `PUT /api/v1/me/notify-settings` | thân `{ kinds?, emailDigest? }`, trả như GET. Bật email khi chưa xác minh: 409 |
| `PUT /api/v1/me/push` | thân `{ endpoint, keys: { p256dh, auth } }`, 204. Giới hạn 20 lần/giờ/người |
| `DELETE /api/v1/me/push` | thân `{ endpoint }`, 204; chỉ xóa dòng của chính mình, không có thì vẫn 204 |
| `POST /api/v1/email/unsubscribe` | query `u`, `t`; không cần đăng nhập; 204, sai chữ ký thì 400 |

`endpoint` phải là `https`, cổng mặc định, và host thuộc danh sách dịch vụ push: `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`. Khác thì 400. Kiểm cả độ dài: endpoint tối đa 1.000 ký tự, khóa đúng cỡ của chuẩn (65 và 16 byte sau khi giải base64url).

### 5.4 Gửi push

Bảng `notifications` là hàng đợi, nên mọi chỗ đang tạo thông báo giữ nguyên trong transaction.

1. Sau khi transaction xong, service gọi `deliverSoon()`, hàm này dùng `after()` để chạy `deliverPushes()` sau khi đã trả lời. Các chỗ gọi: đăng chương, đăng chương hẹn giờ (khi có chương vừa lên), trả lời bình luận, và mọi thông báo hệ thống (duyệt, từ chối, khôi phục, gỡ truyện, đơn tác giả, báo lỗi chương). Cron hằng ngày gọi thẳng `deliverPushes()` ở cuối, sau `checkUsageAlerts`, để gửi phần còn sót.
2. `deliverPushes()` nhận từng lô 100 dòng `pushed = false`, đổi sang true ngay lúc nhận (`for update skip locked`), rồi mới gửi. Mỗi thông báo được gửi nhiều nhất một lần: mất một push chấp nhận được vì chuông vẫn còn, còn gửi trùng thì phiền.
3. Bỏ qua, nhưng vẫn đánh dấu: thông báo đã đọc, loại đã bỏ chọn, người không có thiết bị, dòng tạo quá 48 giờ (để lúc mới bật VAPID không gửi dồn).
4. Gửi 20 cái một lúc, mỗi cái chờ tối đa 5 giây, cả lượt tối đa 20 giây. Phần chưa nhận vẫn chờ lượt sau.
5. Dịch vụ push trả 404 hoặc 410 thì xóa thiết bị đó. Lỗi khác thì ghi log (không ghi endpoint đầy đủ) và bỏ qua.
6. Thiếu khóa VAPID hoặc ở chế độ dữ liệu giả thì `deliverPushes()` không làm gì.

Dùng thư viện `web-push` (MPL-2.0) để mã hóa và ký, không tự viết mật mã. Đây là dependency mới duy nhất, cùng `@types/web-push`.

Biến môi trường mới, một nhóm không bắt buộc: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`. README ghi lệnh tạo khóa. Subject của VAPID là `SITE_URL` khi là https; máy dev chạy http thì dùng một địa chỉ `mailto:` giữ chỗ. Khóa công khai do trang server truyền xuống, không đóng cứng lúc build.

### 5.5 Nội dung và quyền riêng tư

Một hàm dùng chung cho push và email quyết định chữ hiện ra:
- `href` trỏ tới một truyện (`/truyen/{slug}…`) còn tồn tại và không gắn 18+: dùng nguyên `text`.
- Mọi trường hợp khác (truyện 18+, truyện đã xóa, `href` không chứa slug như `/tac-gia`): dùng câu chung theo loại: "Truyện bạn theo dõi vừa có chương mới.", "Có người trả lời bình luận của bạn.", "Bạn có thông báo mới từ Truyện Ơi."

Payload push: tiêu đề "Truyện Ơi", nội dung, `href`, id thông báo, và `tag`. `tag` của chương mới theo từng truyện, nên đăng dồn 10 chương chỉ còn một thông báo mới nhất trên máy; loại khác dùng id thông báo. `tag` không chứa slug hay tên truyện.

### 5.6 Service worker và đăng xuất

- `public/sw.js` thêm `push` (luôn hiện một thông báo, kể cả payload hỏng) và `notificationclick`: đóng thông báo, đánh dấu đã đọc bằng endpoint sẵn có, rồi đưa cửa sổ đang mở của site tới `href` hoặc mở cửa sổ mới. Chỉ mở đường dẫn cùng origin. Vẫn không có `fetch` handler và không cache.
- Đăng xuất: trước khi gọi `signOut`, gọi `DELETE /me/push` và hủy đăng ký ở trình duyệt. Hai bước này lỗi hoặc quá 2 giây thì vẫn đăng xuất.
- Phiên hết hạn rồi người khác đăng nhập trên cùng máy: lúc bật, trình duyệt lưu id tài khoản vào `localStorage`. Khi mở site với tài khoản khác id đó thì hủy đăng ký cũ ở trình duyệt; dịch vụ push trả 410 ở lần gửi sau và server xóa dòng.
- Đặt lại mật khẩu xóa mọi thiết bị push của tài khoản, cùng lúc với việc hủy mọi phiên.
- Mở màn Tôi khi trình duyệt còn đăng ký của đúng tài khoản thì gửi lại `PUT /me/push`, để tự sửa khi server đã mất dòng.

### 5.7 Email tóm tắt

- Chạy trong cron hằng ngày, sau bước push, tối đa 20 giây.
- Chọn người có `digest_at` khác null, `email_verified` đúng và có ít nhất một thông báo chưa đọc, thuộc loại đang nhận, tạo sau `digest_at`. Người có `digest_at` cũ nhất đi trước, nên ai bị hoãn hôm nay thì được ưu tiên hôm sau.
- Tối đa `DIGEST_DAILY_MAX` email mỗi lượt, mặc định 70, chừa 30 cho đặt lại mật khẩu.
- Gửi lần lượt. Gửi được mới cập nhật `digest_at` bằng giờ của lượt chạy. Ba lần lỗi liền nhau thì dừng lượt.
- Tiêu đề: "Bạn có N thông báo mới trên Truyện Ơi". Thân là chữ thuần: tối đa 20 dòng mới nhất, mỗi dòng gồm chữ (theo 5.5) và link; còn nữa thì "và N thông báo khác"; cuối thư có link hủy nhận.
- Hủy nhận: link mở trang công khai `/huy-email?u=…&t=…` có nút "Hủy nhận email" gọi endpoint ở 5.3. Không hủy ngay khi mở link, vì bộ quét thư tự mở link. `t` là HMAC của id người dùng, khóa dẫn xuất từ `BETTER_AUTH_SECRET`. Thư có header `List-Unsubscribe` và `List-Unsubscribe-Post` để nút hủy của Gmail dùng được.

### 5.8 Tài liệu kèm theo

Chính sách bảo mật thêm: địa chỉ push của thiết bị khi bật thông báo, và việc gửi qua dịch vụ push của trình duyệt (Google, Mozilla, Apple, Microsoft). Trang hướng dẫn thêm cách bật, kể cả trên iPhone. Cập nhật spec API, `.env.example`, README.

## 6. Kiểm tra

- Unit và DB: từng tình trạng ở 5.1; danh sách host; chuyển endpoint sang người khác; giới hạn 10 thiết bị; hai lượt gửi song song không gửi trùng; từng lý do bỏ qua; 410 xóa thiết bị; truyện 18+ và truyện đã xóa không lộ tên; thứ tự và giới hạn email; email lỗi không đổi `digest_at`; chữ ký hủy nhận sai.
- Service worker: chạy `public/sw.js` với `self` giả, kiểm `push` và `notificationclick`.
- E2e: khung cài đặt lưu được sau khi tải lại; `/huy-email` mở được khi chưa đăng nhập; đăng xuất vẫn chạy khi hủy push lỗi.
- Thử tay trên Chrome ở `localhost` với khóa VAPID dev: bật, đóng tab, đăng chương, nhận thông báo, chạm vào mở đúng chương. iPhone và email thật chỉ thử được khi đã deploy.

## 7. Để người làm quyết

Tên file và hàm ngoài những tên đã ghi, cách chia module, cách lấy tình trạng công tắc mà không nháy lúc tải trang, chữ nhỏ trên giao diện nếu cần ngắn hơn.
