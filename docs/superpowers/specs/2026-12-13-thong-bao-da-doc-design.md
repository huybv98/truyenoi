# Thông báo: đã đọc / chưa đọc và số trên chuông (P1)

Ngày 2026-12-13. Thiết kế ngắn, chủ dự án đã chọn từng điểm trong hội thoại.

## Vì sao

P1 là giữ chân người dùng. Người theo dõi truyện cần biết khi có chương mới để quay lại đọc. Phần tạo thông báo đã có: đăng chương tạo `new_chapter` cho mọi người theo dõi (link tới chương), trả lời bình luận tạo `reply`. Còn thiếu hai thứ:
- Không có cách nào để thông báo thành "đã đọc", nên mọi thông báo chưa đọc mãi.
- Chuông không báo có gì mới; phải tự mở màn Thông báo mới biết.

## Mục tiêu

- Chuông ở header (app và web) hiện **số thông báo chưa đọc**. Không có thì không hiện gì; từ 10 trở lên hiện "9+". Tên cho trình đọc màn hình: "Thông báo, N chưa đọc".
- Màn Thông báo: **bấm một dòng** thì dòng đó thành đã đọc rồi mở link. Nút **"Đánh dấu đã đọc hết"** chỉ hiện khi còn dòng chưa đọc.
- **Đọc chương bằng đường nào cũng tính:** khi tiến độ đọc (hoặc nghe) của một truyện được lưu ở chương N, mọi thông báo `new_chapter` của truyện đó có số chương ≤ N thành đã đọc. Tính cả khi tiến độ không tăng (đọc lại chương cũ), và ≤ N chứ không chỉ đúng N, vì tiến độ gửi gộp mỗi 2 giây nên cuộn nhanh qua nhiều chương chỉ gửi chương cuối.
- Mock nhớ trạng thái đã đọc riêng cho từng người, để e2e kiểm được.

## Không làm

- Không gộp nhiều chương của một truyện thành một dòng; giữ một dòng mỗi chương (chủ dự án chọn). Xem lại nếu người dùng thấy phiền.
- Không cập nhật số trên chuông theo thời gian thực, không hỏi lại định kỳ.
- Không thông báo đẩy, không email (P2).
- Không đánh dấu `reply` đã đọc khi mở trang bình luận; `reply` chỉ đọc bằng cách bấm dòng hoặc "đọc hết".

## Ràng buộc

- `/api/v1` chỉ thêm: endpoint mới và trường mới, không đổi cái có sẵn (app bản cũ còn gọi).
- 0đ ở P1: không thêm request định kỳ làm Neon thức thêm.

## Các cách đã cân nhắc

Khác nhau ở chỗ số trên chuông lấy từ đâu và cập nhật khi nào.
1. **Server đếm khi vẽ layout `(site)`** rồi truyền xuống header, như layout đang truyền người dùng và thể loại. Có số ngay khi trang hiện, không request thêm. Số cũ đi trong lúc lướt các trang thường, cho tới lần tải hoặc làm mới sau. **Chủ dự án chọn cách này.**
2. Trình duyệt hỏi số chưa đọc mỗi lần chuyển trang. Luôn mới nhưng thêm request mỗi trang, làm DB ít được ngủ, chuông hiện số trễ.
3. Cách 1 cộng hỏi lại khi quay về tab. Mới hơn một chút, thêm code và request.

Chọn 1 vì thông báo chỉ sinh ra khi tác giả đăng chương, nên trễ tới lần tải sau là chấp nhận được, và giữ được quy tắc 0đ.

## Đã chốt

- **API (thêm):**
  - `GET /me/notifications` thêm trường `unreadCount` (đếm mọi thông báo chưa đọc, không chỉ trang đang xem).
  - `PUT /me/notifications/{id}/read` → 204. Thông báo không có hoặc của người khác → 404. Gọi lại nhiều lần vẫn 204.
  - `PUT /me/notifications/read` → 204, đánh dấu tất cả của người đang đăng nhập.
  - Không giới hạn tốc độ, giống `PUT /me/progress` và `PUT /me/follows`.
- **Số trên chuông:** layout `(site)` lấy số chưa đọc cùng lúc với người dùng và thể loại, truyền qua `SiteChrome` vào `Header`. Sau khi bấm dòng hoặc "đọc hết" thì làm mới để số giảm ngay. Đi từ trình đọc ra trang thường thì layout được vẽ lại nên số tự đúng.
- **Màn Thông báo:** giữ kiểu dòng chưa đọc như hiện tại (chữ đậm, chấm màu nhấn, "Chưa đọc" cho trình đọc màn hình).
- **Đọc chương:** thêm vào `saveProgress`, chạy trước bước "tiến độ không lùi".

## Để builder tự quyết

- Cách biết số chương của một thông báo `new_chapter` (đọc từ `href` `/truyen/{slug}/chuong/{n}` hay thêm cột), tên hàm `Repo`, migration nếu có.
- Bấm dòng: gọi `PUT` rồi mới chuyển trang hay chuyển trang ngay với `keepalive`; cách làm mới số trên chuông sau đó.
- Màu và vị trí của số trên chuông, miễn là lấy từ token theme, đọc được ở cả sáng và tối, không làm nút chuông nhỏ hơn 44px trên màn cảm ứng.
- Dữ liệu mock: đổi `href` của thông báo `new_chapter` mẫu sang dạng `/truyen/{slug}/chuong/{n}` cho giống backend.
- Cập nhật spec API (mục `/me/notifications`) và bỏ dòng "Không có endpoint đánh dấu thông báo đã đọc" ở spec backend.
