# Hẹn giờ đăng chương và nhập hàng loạt (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec.

## Vì sao

Spec 7.H P1: "nháp, hẹn giờ đăng, nhập hàng loạt (zip ảnh, txt/docx)". Nháp và nhập một chương từ txt/docx đã xong (`2026-12-13-luu-nhap-nhap-tep-design.md`). Còn thiếu:
- Tác giả muốn soạn trước nhiều chương rồi cho ra đều đặn mà không phải canh giờ bấm "Đăng".
- Truyện tranh nhiều trang phải kéo thả từng ảnh; người dịch thường có sẵn một tệp zip mỗi chương.
- Truyện chữ chuyển từ nơi khác sang có hàng trăm chương trong một tệp; tạo từng chương bằng tay quá lâu.

## Mục tiêu

**Hẹn giờ đăng**
- Form chương (chỉ chương nháp hoặc mới) có thêm "Hẹn giờ đăng": chọn ngày giờ (giờ Việt Nam, phải sau hiện tại ít nhất 5 phút, tối đa 90 ngày). Nút chính đổi thành "Hẹn đăng". Chương ở trạng thái mới `scheduled`.
- Khu tác giả hiện "Hẹn đăng lúc HH:mm dd/MM" trên dòng chương; tác giả hủy hẹn (về nháp) hoặc đổi giờ được.
- Tới giờ, chương thành `published` với `published_at` = giờ hẹn, cập nhật `chapter_count`, `updated_at` của truyện và tạo thông báo cho người theo dõi, y như bấm "Đăng".
- **Cách kích hoạt:** mỗi lần server đọc dữ liệu truyện công khai (trang chủ, Khám phá, trang truyện, chương), gọi `publishDueChapters()` tối đa một lần mỗi 60 giây mỗi tiến trình; thêm một lượt trong `cron/cleanup` hằng ngày. Tức chương lên site ở lượt truy cập đầu tiên sau giờ hẹn. Không thêm cron dày hơn: Vercel Hobby chỉ cho cron mỗi ngày, và hỏi DB định kỳ làm Neon không ngủ được (quy tắc 0đ).

**Nhập zip ảnh (truyện tranh)**
- Form chương tranh có nút "Nhập từ zip": giải nén trên trình duyệt, lấy tệp ảnh (jpg, jpeg, png, webp, gif), bỏ thư mục `__MACOSX` và tệp ẩn, sắp theo tên tự nhiên (`2.jpg` trước `10.jpg`), rồi đi qua đúng đường nén WebP + tải lên hiện có của `PageUploader` (giữ giới hạn số trang và hạn mức).
- Zip > 200 MB hoặc không có ảnh nào: báo lỗi, không tải gì.

**Nhập nhiều chương (truyện chữ)**
- Trang mới trong khu tác giả: "Nhập nhiều chương" của một truyện chữ. Chọn một hoặc nhiều tệp `.txt`/`.docx`.
- Mỗi tệp được cắt thành chương theo dòng tiêu đề `Chương N` (cùng quy tắc nhận tiêu đề với nhập một chương, `chapterFile.ts`); tệp không có tiêu đề nào thành một chương.
- Bảng xem trước: số chương, tên, số chữ, cảnh báo trùng số với chương đã có hoặc trùng nhau. Bỏ chọn được từng dòng.
- Bấm "Tạo N chương nháp": tạo lần lượt từng chương ở trạng thái nháp, thanh tiến độ, dòng lỗi giữ lại để thử lại. Tối đa 500 chương mỗi lần.

## Không làm

- Không hẹn giờ cho chương đã đăng (gỡ đăng không có trong P1).
- Không đăng hàng loạt ngay; nhập nhiều chương chỉ tạo nháp, tác giả đăng hoặc hẹn từng chương (hoặc dùng nút "Đăng tất cả nháp" — không làm trong P1).
- Không giải nén zip ở server.
- Không nhập nhiều chương truyện tranh từ một zip nhiều thư mục.

## Ràng buộc

- `/api/v1` chỉ thêm: `status` của chương thêm giá trị `scheduled`; app cũ chỉ thấy chương `published` ở các endpoint công khai nên không bị ảnh hưởng. Endpoint tác giả trả thêm `scheduledAt`.
- Thư viện giải nén: một dependency nhỏ chạy trên trình duyệt (ví dụ `fflate`), nạp động chỉ khi bấm "Nhập từ zip".
- Tạo nhiều chương dùng endpoint tạo chương hiện có, không thêm endpoint hàng loạt (giữ giới hạn tốc độ và kiểm tra có sẵn).

## Các cách đã cân nhắc (hẹn giờ)

1. **Đăng khi có lượt truy cập + cron ngày làm lưới an toàn.** 0đ, không thêm hạ tầng; chương trễ tới lượt truy cập đầu tiên sau giờ hẹn. **Chọn.**
2. Chương `published` với `published_at` tương lai, mọi truy vấn lọc `published_at <= now()`: không cần tác vụ nào, nhưng `chapter_count`, thông báo và "Mới cập nhật" đều là số lưu sẵn, sẽ sai.
3. Cron Cloudflare Worker mỗi 5 phút gọi endpoint đăng: đúng giờ, nhưng đánh thức Neon liên tục, vượt giờ chạy miễn phí.

## Đã chốt

- `chapters.status` thêm `scheduled`; cột `scheduled_at` timestamp null; index `(status, scheduled_at)`.
- API (thêm): `POST /author/chapters/{id}/schedule` body `{ at }` → chương; `DELETE /author/chapters/{id}/schedule` → về nháp.
- `publishDueChapters()` đặt trong `Repo`, chạy trong transaction, khóa hàng (`for update skip locked`) để hai request song song không đăng hai lần.

## Để builder tự quyết

- Ô chọn ngày giờ: `input type="datetime-local"` hay `Popover` có sẵn; miễn hiển thị giờ Việt Nam và đủ vùng chạm.
- Chỗ gọi `publishDueChapters()` (service dùng chung `findStoryRow`/trang chủ…) và cách giữ mốc 60 giây.
- Bố cục trang "Nhập nhiều chương", đường dẫn (`/tac-gia/truyen/[id]/nhap`).
- Cập nhật spec API và spec nền tảng 6.12.
