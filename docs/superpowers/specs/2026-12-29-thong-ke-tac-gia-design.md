# Thống kê cho tác giả (P2)

Ngày: 2026-12-29. Trạng thái: chủ dự án duyệt 2026-12-30. Thuộc P2 trong spec nền tảng (`2026-12-09-truyen-platform-design.md`, mục 7.H: "thống kê lượt xem và doanh thu").

## 1. Mục đích

Khu tác giả hiện chỉ có tổng lượt đọc từ trước tới nay. Tác giả không biết truyện đang lên hay xuống, chương vừa đăng có kéo người đọc về không, và người đọc bỏ dở ở đâu.

Thành công là: tác giả mở một trang và trả lời được ba câu đó cho từng truyện của mình.

## 2. Làm gì

**Trang `/tac-gia/thong-ke`** (mọi truyện của tôi):
- Bảng 30 ngày gần nhất theo giờ Việt Nam, mới nhất ở trên. Cột: Lượt đọc, Theo dõi mới, Chương đăng, Bình luận, Đánh giá.
- Bảng từng truyện: lượt đọc 7 ngày, 30 ngày, tổng, số người theo dõi, điểm đánh giá. Truyện được đọc nhiều nhất trong 30 ngày đứng đầu. Tên truyện mở trang thống kê của truyện đó.

**Trang `/tac-gia/truyen/{id}/thong-ke`** (một truyện):
- Cùng bảng 30 ngày, chỉ tính truyện này.
- Khung "Dừng đọc giữa chừng": bao nhiêu người đã đọc, bao nhiêu người đang ở chương mới nhất, và tối đa 10 chương có nhiều người dừng lại nhất.

**Thế nào là dừng đọc:** 14 ngày qua không đọc hay nghe truyện này, trong khi chương sau chỗ họ dừng đã đăng từ hơn 14 ngày trước. Người đã đọc hết và đang chờ chương mới không bị tính là bỏ dở. Vị trí của một người là số lớn hơn giữa chương đang đọc và chương đang nghe.

**Ai xem được:** tác giả xem truyện của mình. Quản trị viên xem được mọi truyện, như ở trang quản lý truyện.

## 3. Không làm

- Doanh thu: chưa có ví xu và chương VIP nên chưa có số nào để hiện.
- Màn thống kê trong app di động: app chưa có khu tác giả.
- Endpoint `/api/v1` mới: chỉ trang server đọc số liệu, giống trang thống kê của quản trị. Thêm khi app cần.
- Số liệu cũ hơn 30 ngày: hệ thống chỉ giữ lượt đọc theo ngày trong 35 ngày để cơ sở dữ liệu miễn phí (0,5 GB) không đầy.
- Xuất tệp, biểu đồ đường, so sánh với kỳ trước.

**Không được xảy ra:** tác giả thấy tên người đọc cụ thể nào đã đọc tới đâu; tác giả xem được số của truyện người khác.

## 4. Các cách đã cân nhắc

Lượt đọc theo ngày đã có sẵn (`story_daily_views`). Chỗ phải chọn là cách biết người đọc bỏ dở ở đâu.

| Cách | Được | Mất |
| --- | --- | --- |
| **A. Tính từ tiến độ đọc đã lưu (chọn)** | Đếm theo người, không đếm trùng. Có số ngay từ ngày đầu. Không đổi cơ sở dữ liệu, không làm chậm việc mở chương | Không biết từng chương có bao nhiêu lượt mở |
| B. Đếm lượt mở từng chương | Có "chương nào được mở nhiều nhất" | Số bị lệch: trình đọc tải sẵn chương sau, và mỗi lần tải đều tính một lượt, kể cả khi người đọc không đọc chương đó. Thêm một lần ghi mỗi lần mở chương. Bắt đầu từ 0 |
| C. Ghi lại từng lần đọc | Phân tích được mọi thứ | Làm đầy cơ sở dữ liệu miễn phí. Spec xếp hạng đã loại cách này |

## 5. Giới hạn của số liệu

Trang phải nói rõ hai điều đầu cho tác giả.

- Lượt đọc giữ cách đếm hiện có: mỗi lần mở chương là một lượt, kể cả mở lại và chương sau được tải sẵn. Nhờ vậy số ở đây khớp với số ở trang truyện và bảng xếp hạng.
- "Theo dõi mới" chỉ gồm người còn theo dõi. Ai bỏ theo dõi thì biến mất khỏi ngày họ bấm.
- Vị trí là chương xa nhất một người từng mở. Đọc lại chương cũ không đổi vị trí và không tính là đọc tiếp, vì hệ thống chỉ lưu tiến độ đi tới. Người lỡ mở một chương xa cũng được tính ở chương đó.
- Khung "Dừng đọc giữa chừng" chỉ tính người đã đăng nhập. Web và app đều bắt đăng nhập mới đọc được; lượt gọi API không đăng nhập vẫn vào lượt đọc nhưng không vào khung này.
- Chính tác giả đọc truyện của mình cũng được tính.

## 6. Quyền riêng tư

Đây là lần đầu tiến độ đọc của người đọc được dùng cho người khác xem, dù chỉ dưới dạng số đếm. Chính sách bảo mật và tài liệu khai báo của Google Play thêm một câu nói rõ điều này.
