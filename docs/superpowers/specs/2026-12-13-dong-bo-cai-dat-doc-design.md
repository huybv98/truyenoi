# Đồng bộ cài đặt đọc theo tài khoản (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec.

## Vì sao

Spec 6.6: "Cài đặt đọc lưu trên máy (P0); đồng bộ theo tài khoản ở P1." Hiện cài đặt chữ (`truyen-reader-text`) và tranh lưu ở `localStorage` (`src/components/reader/readerSettings.ts`). Người đọc trên cả điện thoại lẫn máy tính phải chỉnh lại cỡ chữ, nền, kiểu đọc tranh ở từng máy.

## Mục tiêu

- Cài đặt đọc chữ và đọc tranh (gồm kiểu đọc và hướng đọc của spec lật trang, nếu đã có) lưu theo tài khoản.
- Mở trình đọc ở máy khác thấy cài đặt mới nhất.
- Vẫn chạy khi mạng lỗi hoặc API lỗi: `localStorage` là bản tại chỗ, server là bản đồng bộ.
- Quy tắc gộp: **bản sửa sau cùng thắng**, so theo thời điểm sửa (`updatedAt`) lưu kèm cài đặt ở cả hai nơi.
  - Khi vào trình đọc: server render với cài đặt của tài khoản (không nháy từ mặc định sang cài đặt thật như hiện nay). Client so `updatedAt` với bản máy; bản máy mới hơn (sửa lúc mất mạng) thì gửi lên.
  - Khi đổi cài đặt: lưu máy ngay, gửi lên server sau 1 giây không đổi nữa (gộp các lần kéo thanh cỡ chữ).
- Theme sáng/tối và màu nhấn **không** thuộc phần này (giữ như hiện tại).

## Không làm

- Không đồng bộ tức thời giữa hai máy đang mở cùng lúc.
- Không đồng bộ cài đặt nghe (tốc độ, hẹn giờ).
- Không cài đặt riêng theo từng truyện.

## Ràng buộc

- `/api/v1` chỉ thêm: `GET /me` thêm `readerSettings: { text?, comic?, updatedAt } | null`; `PUT /me/reader-settings` nhận cùng dạng, server kiểm bằng zod (giá trị lạ thì bỏ trường đó, như `parseSettings`), trả bản đã lưu. Không giới hạn tốc độ thêm ngoài mức chung, như `PUT /me/progress`.
- Server bỏ qua bản gửi lên có `updatedAt` cũ hơn bản đang lưu (trả bản đang lưu), để máy cũ không ghi đè.
- Sửa 2026-12-19: so riêng từng phần. Tài khoản lưu thêm `textUpdatedAt`, `comicUpdatedAt`; sửa truyện tranh không còn làm bản chữ đang chờ gửi trông cũ hơn (trước đó bị ghi đè hoặc không bao giờ được gửi). Client cũ gửi `updatedAt` vẫn chạy: phần gửi lên lấy giờ đó.
- Đi qua `Repo`, mock và Postgres như nhau.

## Đã chốt

- Cột `user.reader_settings` jsonb null (không thêm bảng).
- Cùng một hàm kiểm dữ liệu (`parseSettings` và bản tranh) dùng cho `localStorage`, phản hồi API và body request.

## Để builder tự quyết

- Cách đưa cài đặt của tài khoản vào trình đọc lúc render server (prop từ layout `(reader)`, hay hydrate store `useSyncExternalStore`), miễn không có nháy.
- Gộp với cột `show_adult` của spec 18+ hay để riêng.
- Cập nhật spec API.
