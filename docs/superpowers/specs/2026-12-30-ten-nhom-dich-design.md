# Tên tác giả cá nhân hoặc nhóm, cảnh báo truyện trùng tên (P2)

Ngày: 2026-12-30. Trạng thái: chủ dự án duyệt 2026-12-30. Thay cho mục "nhóm nhiều thành viên" trong spec nền tảng (`2026-12-09-truyen-platform-design.md`, mục 7.H).

## 1. Mục đích

Nhóm dịch muốn truyện hiện dưới tên nhóm. Hiện tại tên ở mục "Tác giả" luôn là tên hiển thị của tài khoản lúc tạo truyện, và không sửa được.

Chủ dự án chốt: mỗi truyện vẫn do một tài khoản đăng và quản lý. "Nhóm" chỉ là cách ghi tên. Hai truyện trùng tên, kể cả trùng nội dung, được phép cùng tồn tại; hệ thống chỉ cảnh báo.

## 2. Làm gì

**Tên tác giả khi tạo và sửa truyện**
- Form có mục "Tác giả" gồm lựa chọn Cá nhân / Nhóm và ô tên (2–50 ký tự).
- Chọn Nhóm thì người đọc thấy chữ "Nhóm" đứng trước tên: nhập "Mây Trắng", hiện "Nhóm Mây Trắng". Chọn Cá nhân thì hiện đúng tên đã nhập.
- Người dùng lỡ gõ sẵn "Nhóm Mây Trắng" khi đã chọn Nhóm thì không bị thành "Nhóm Nhóm Mây Trắng".
- Tên này hiện ở mọi chỗ đang hiện tác giả, trên web và app: trang truyện, danh sách, tìm kiếm, khu quản trị.

**Bút danh theo tài khoản (tên mặc định)**
- Màn Sửa hồ sơ (`/toi/ho-so`) của tác giả và quản trị viên có thêm mục "Bút danh", cũng gồm Cá nhân / Nhóm và ô tên.
- Tạo truyện mới thì form điền sẵn tên này. Chưa đặt thì điền tên hiển thị của tài khoản, như hiện nay.
- Duyệt đơn "Đăng ký làm tác giả" thì bút danh trong đơn được chép sang hồ sơ, nếu hồ sơ chưa có. Người được duyệt từ trước thì migration `0027` chép một lần, lấy từ đơn được duyệt gần nhất, cũng chỉ khi hồ sơ chưa có.
- Đổi bút danh không đổi truyện đã tạo. Muốn đổi thì sửa ở từng truyện.

**Cảnh báo trùng tên khi tạo truyện**
- Bấm "Tạo truyện" mà đã có truyện cùng tên và cùng loại (chữ hoặc tranh) thì form hiện cảnh báo, liệt kê tối đa 5 truyện kèm tên tác giả và link mở ở tab mới. Nút đổi thành "Vẫn tạo"; bấm lần nữa thì tạo.
- So tên không phân biệt dấu, hoa thường và khoảng trắng thừa.
- Chỉ liệt kê truyện người đó được xem: truyện đã duyệt và truyện của chính họ. Truyện của người khác đang chờ duyệt không bị lộ.
- Lỗi khi kiểm tra không được chặn việc tạo truyện.

**Bỏ gộp truyện**
- Xóa chức năng gộp ở giao diện, API và cơ sở dữ liệu.
- Bảng "Truyện có thể bị trùng" ở `/quan-tri` chỉ còn để xem, có thêm tên tác giả của cả hai truyện, không còn nút nào. Xóa truyện vẫn làm được ở `/quan-tri/truyen`, nơi phải gõ đúng tên truyện để xác nhận.

## 3. Không làm

- Nhiều tài khoản cùng quản lý một truyện, mời thành viên, vai trò trong nhóm, trang riêng của nhóm.
- Bắt tên nhóm không được trùng, hoặc xác minh ai được dùng tên nào. Người khác có thể gõ tên một nhóm có sẵn; xử lý bằng khâu duyệt truyện, nút báo cáo và khiếu nại bản quyền đang có.
- Ô riêng cho tác giả gốc của truyện dịch. Người đăng ghi trong phần Giới thiệu nếu muốn.
- Chọn tên tác giả cho từng chương. Tên thuộc về truyện, mọi chương dùng chung.
- Cảnh báo khi đổi tên truyện đã có, và phát hiện truyện cùng nội dung nhưng khác tên.
- Sửa app di động: app chưa có khu tác giả, và phần hiển thị không cần đổi.

**Không được xảy ra:** truyện đang có bị đổi tên tác giả khi nâng cấp; cảnh báo làm mất nội dung đã nhập trong form.

## 4. Các cách đã cân nhắc

| Cách ghi chữ "Nhóm" | Được | Mất |
| --- | --- | --- |
| **A. Lưu luôn tên đầy đủ "Nhóm Mây Trắng" (chọn)** | Mọi màn hình, tìm kiếm và app bản cũ hiện đúng ngay. Không thêm cột vào bảng truyện. Dữ liệu mẫu đã theo kiểu này | Form phải tách chữ "Nhóm" ra khi mở lại. Người chọn Cá nhân mà gõ "Nhóm Mây" thì lần sau form hiện là Nhóm; tên người đọc thấy vẫn y hệt |
| B. Thêm cột loại tác giả, ghép chữ lúc hiển thị | Lọc được riêng truyện của nhóm | Phải sửa mọi chỗ hiện tên trên web và app; app bản cũ thiếu chữ "Nhóm" |
| C. Nhóm là một đối tượng riêng có thành viên | Nhiều người cùng quản lý | Chủ dự án không cần |

Nếu sau này cần lọc theo nhóm thì vẫn thêm được cột và điền từ chữ "Nhóm" đứng đầu.

## 5. Ràng buộc

- `/api/v1` chỉ thêm: `StoryInput.author` và `ProfileInput.author` không bắt buộc; `GET /author/same-title` là endpoint mới. Không gửi `author` khi tạo thì dùng tên mặc định, khi sửa thì giữ nguyên.
- Ngoại lệ duy nhất: gỡ `POST /admin/stories/{id}/merge`. App di động chưa bao giờ gọi endpoint này, nên không có bản cũ nào hỏng.
- Hai migration: `0026` thêm cột `user.author_name` cho phép trống, `0027` chép bút danh của tác giả đã duyệt. Phải chạy trước khi deploy.

## 6. Điều cần biết

- Ô "Tác giả" ở trang quản trị đếm số tên khác nhau trên các truyện. Một tài khoản đăng dưới ba tên sẽ được đếm là ba.
- Tên người đọc audio được ghi lúc tải tệp lên, nên không đổi theo khi sửa tên tác giả của truyện.
- Cả nhóm dùng chung một tài khoản thì không biết ai sửa gì, và người có mật khẩu có thể xóa tài khoản cùng mọi truyện. Nên để một người giữ tài khoản.
