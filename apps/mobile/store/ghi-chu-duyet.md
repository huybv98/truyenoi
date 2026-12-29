# Ghi chú cho người duyệt app

Người duyệt của Google và Apple đọc tiếng Anh, nên phần để chép là phần tiếng Anh ở dưới. Phần tiếng Việt ngay sau đây có cùng nội dung, để bạn kiểm lại.

**Chép vào đâu**

- Google Play: App content, mục Sign-in details, ô ghi chú thêm (Any other instructions). Email và mật khẩu của tài khoản thử điền vào hai ô riêng ở đó. Ô ghi chú không nhận hết thì chép bản ngắn.
- App Store: App Review Information, ô Notes (tối đa 4.000 byte). Email và mật khẩu điền vào Sign-in required.

**Chuẩn bị trước khi nộp**

- **[CHƯA CHỐT]** Tạo trên site thật một tài khoản độc giả chỉ để người duyệt dùng. Không ghi mật khẩu vào tệp này hay chỗ nào trong git. Giữ tài khoản hoạt động cả sau khi app đã lên kho, vì mỗi bản mới có thể được duyệt lại.
- Để tắt "Hiện truyện 18+" ở tài khoản đó.
- Để sẵn vài bình luận và nhận xét của người khác ở một truyện, để người duyệt thử được báo cáo và chặn. Cần ít nhất một truyện chữ, một truyện tranh và một truyện audio.
- Người duyệt có thể thử xóa chính tài khoản này. Trước mỗi lần nộp, đăng nhập thử; mất rồi thì tạo lại.
- Bản nộp có mã đăng nhập Google hoặc Apple (README của app, mục "Đăng nhập Google và Apple") thì chép thêm đoạn ở mục "Thêm khi có đăng nhập Google, Apple" vào ngay sau phần SIGN-IN. Không có mã thì không chép: người duyệt sẽ tìm nút không có.
- **[CHƯA CHỐT]** Thay `[CONTACT EMAIL]` bằng email liên hệ và `[DOMAIN]` bằng tên miền trong phần tiếng Anh.

## Tiếng Việt

**App làm gì.** Truyện Ơi là app đọc truyện chữ, truyện tranh và nghe truyện audio bằng tiếng Việt. Giao diện chỉ có tiếng Việt, nên ghi chú này để tên nút trong ngoặc kép. App không bán gì và không có quảng cáo.

**Đăng nhập.** Dùng tài khoản thử đã điền ở ô bên cạnh. Cũng có thể tạo tài khoản mới ngay trong app ("Đăng ký"): tên, email và mật khẩu, không phải xác minh email.

**Vì sao cần tài khoản.** Chỗ đang đọc, chỗ đang nghe, tủ truyện, cài đặt đọc và danh sách người đã chặn đều nằm ở tài khoản và dùng chung với trang web. Việc hiện truyện 18+ cũng do từng tài khoản chọn. Số chương mở được trong một phút và một giờ được tính theo tài khoản, để truyện của tác giả không bị sao chép hàng loạt.

**Nội dung do người dùng đăng.** Truyện do tác giả đăng trên trang web, và quản trị viên duyệt trước khi hiện ra. Người đọc viết bình luận và nhận xét trong app. Khi đăng ký, người dùng đồng ý với điều khoản, trong đó có quy định nội dung.

- Báo cáo bình luận: mở một truyện, bấm "Bình luận", bấm nút ba chấm ("Tùy chọn") dưới bình luận của người khác, chọn "Báo cáo". Nhận xét ở trang truyện (phần "Đánh giá") cũng có nút này.
- Báo cáo người viết: cũng ở nút ba chấm đó, chọn "Báo cáo người này", chọn một lý do, bấm "Gửi báo cáo".
- Báo cáo truyện: ở trang truyện, cuối thẻ "Thông tin", bấm "Báo cáo truyện", chọn một lý do, bấm "Gửi báo cáo".
- Báo cáo tới người kiểm duyệt; họ ẩn được bình luận và nhận xét, khóa được quyền bình luận của một người. Quản trị viên gỡ được truyện và khóa hẳn được một tài khoản: người đó ra khỏi mọi máy và không đăng nhập lại được. Người bị báo cáo không biết ai đã báo.
- Chặn người viết: cũng ở nút đó, chọn "Chặn" kèm tên người viết rồi xác nhận. Bình luận và nhận xét của người đó biến mất. Bỏ chặn: thẻ "Tôi", "Người đã chặn".
- Báo vi phạm bản quyền: cạnh nút "Báo cáo truyện", "Báo vi phạm bản quyền".
- Liên hệ: `[CONTACT EMAIL]`.

**Xóa tài khoản.** Thẻ "Tôi", "Sửa hồ sơ", kéo xuống cuối, "Xóa tài khoản", gõ email của tài khoản, "Xóa vĩnh viễn". Tài khoản bị xóa ngay. Hướng dẫn trên web: `https://TÊN-MIỀN/thong-tin/xoa-tai-khoan`.

**Truyện 18+.** Ẩn sẵn với mọi tài khoản. App không có công tắc nào để hiện. Người dùng chỉ bật được trên trang web, và phải xác nhận đủ 18 tuổi. Mở đường dẫn tới một truyện 18+ khi chưa bật thì app hiện màn chặn. Tài khoản thử đang để tắt.

**Phát audio khi khóa màn hình.** Thẻ "Truyện audio", mở một truyện, bấm nút ở cuối màn hình ("Nghe từ đầu", hoặc "Nghe tiếp chương N" nếu tài khoản đã nghe truyện đó), bấm nút phát rồi khóa máy. Tiếng vẫn chạy, và màn hình khóa có nút dừng, lùi 15 giây và chương sau.

**Thông báo đẩy.** Mặc định tắt. App chỉ hỏi quyền khi người dùng bật "Thông báo trên thiết bị này" ở thẻ "Tôi".

## English (copy this)

```text
WHAT THE APP DOES
Truyện Ơi is a reader for Vietnamese stories: text, comics and audio. The interface is in Vietnamese only, so button names are quoted below with a translation. The app sells nothing and shows no ads.

SIGN-IN
Use the demo account given in the sign-in fields. You can also create an account in the app: "Đăng ký" (Sign up) asks for a name, an email and a password. No email verification is needed.

WHY AN ACCOUNT IS REQUIRED
The place in each story, the library, the reading settings and the list of blocked users belong to the account and are shared with our website. Whether 18+ stories are shown is also a choice of each account. The number of chapters that can be opened per minute and per hour is counted per account, to protect authors against mass copying.

USER-GENERATED CONTENT
Authors publish stories on our website, and an administrator approves each new story before it is visible. Readers write comments and reviews in the app. By signing up, users accept the terms of use, which include the content rules.
- Report a comment: open a story, tap "Bình luận" (Comments), tap the three dots under another user's comment, then "Báo cáo" (Report). Reviews on the story page ("Đánh giá") have the same button.
- Report a user: same three dots, then "Báo cáo người này" (Report this person), pick a reason, "Gửi báo cáo" (Send).
- Report a story: story page > "Thông tin" (Information) tab > "Báo cáo truyện" (Report the story) at the end, pick a reason, "Gửi báo cáo".
- Moderators can hide comments and reviews and stop a user from commenting. Administrators can take a story down and ban an account: the user is signed out on every device and cannot sign in again. The reported user is not told who reported.
- Block the writer: same three dots, then "Chặn [name]" (Block), and confirm. That user's comments and reviews disappear. To unblock: "Tôi" (Me) tab > "Người đã chặn" (Blocked users).
- Copyright claim: "Báo vi phạm bản quyền" (Report a copyright violation), beside "Báo cáo truyện".
- Contact: [CONTACT EMAIL]

DELETE THE ACCOUNT
"Tôi" (Me) tab > "Sửa hồ sơ" (Edit profile) > scroll to the end > "Xóa tài khoản" (Delete account) > type the account's email > "Xóa vĩnh viễn" (Delete forever). The account is deleted at once. Web page: https://[DOMAIN]/thong-tin/xoa-tai-khoan

18+ STORIES
Hidden by default for every account. The app has no switch to show them. A user can turn them on only on our website, after confirming that they are 18 or older. If a link leads to an 18+ story while this is off, the app shows a blocking screen. It is off in the demo account.

BACKGROUND AUDIO
"Truyện audio" (Audio) tab > open a story > tap the button at the bottom, "Nghe từ đầu" (Listen from the start) or "Nghe tiếp chương N" (Go on with chapter N) > tap play > lock the phone. The sound goes on, and the lock screen has pause, back 15 seconds and next chapter.

PUSH NOTIFICATIONS
Off by default. The app asks for permission only when the user turns on "Thông báo trên thiết bị này" (Notifications on this device) in the "Tôi" (Me) tab.
```

### Thêm khi có đăng nhập Google, Apple

Nội dung tiếng Việt: có thể đăng nhập bằng Google (iPhone: cả Apple) thay cho mật khẩu; tài khoản thử không cần tới. Người dùng Apple xóa tài khoản trên iPhone thì Apple hỏi xác nhận một lần nữa, để app gỡ luôn liên kết ở Apple; đóng khung đó thì tài khoản không bị xóa. Apple không xác nhận được vì lý do khác thì app báo, và bấm "Xóa vĩnh viễn" lần nữa sẽ xóa tài khoản mà không gỡ liên kết ở Apple.

Android:

```text
"Tiếp tục với Google" (Continue with Google) is an optional way to sign in. The demo account does not need it.
```

iPhone:

```text
Sign in with Apple and "Tiếp tục với Google" (Continue with Google) are optional ways to sign in. The demo account does not need them. When a user who signed in with Apple deletes the account, Apple's sheet appears once more: the app needs it to revoke the Apple token. Closing that sheet keeps the account. If Apple cannot confirm for another reason, the app says so, and a second tap on "Xóa vĩnh viễn" (Delete permanently) deletes the account without revoking the token.
```

### Bản ngắn cho Google Play

```text
The whole app needs an account. Use the demo account in the fields above, or tap "Đăng ký" to create one (no email verification). Open a story > "Bình luận" (Comments) > three dots under a comment: "Báo cáo" (Report it), "Báo cáo người này" (Report its writer), "Chặn" (Block). Report a story: "Báo cáo truyện" at the end of its page. Delete the account: "Tôi" tab > "Sửa hồ sơ" > "Xóa tài khoản". 18+ stories are hidden and can only be turned on on our website.
```
