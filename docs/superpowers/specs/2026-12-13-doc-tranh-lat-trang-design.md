# Trình đọc tranh: lật trang, zoom, đọc phải sang trái (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec.

## Vì sao

Spec 7.C P1: "lật trang, zoom, đọc phải→trái". Trình đọc tranh hiện chỉ cuộn dọc (hợp với webtoon). Manga và truyện tranh in được vẽ theo trang, đọc từng trang một và thường từ phải sang trái; trên điện thoại chữ trong khung thoại nhỏ, cần phóng to. Bảng cài đặt đang có nút "Lật trang · Sắp có" bị khóa.

## Mục tiêu

- Bảng "Cài đặt đọc" của truyện tranh: **Kiểu đọc** Cuộn dọc / Lật trang (bỏ "Sắp có"); khi Lật trang thì thêm **Hướng đọc** Trái → phải / Phải → trái. Lưu cùng chỗ với các cài đặt tranh khác (`readerSettings.ts`).
- **Lật trang:** mỗi lần một ảnh, vừa khung màn hình (`object-contain`), nền theo màu nền đã chọn.
  - Chuyển trang: chạm nửa trái/phải màn hình, vuốt ngang, phím ← →, PageUp/PageDown, Space. Hướng đọc phải sang trái đảo chiều chạm, vuốt và mũi tên (phím ← là trang sau).
  - Dải giữa màn (1/3 giữa) chạm thì bật/tắt thanh công cụ như hiện tại.
  - Hiện "Trang i / N" ở thanh dưới; thanh trượt chọn trang (`slider` có sẵn).
  - Qua trang cuối thì sang chương sau (giữ hành vi tải trước chương sau hiện có); lùi khỏi trang đầu thì về chương trước, mở ở trang cuối.
  - Tải trước 2 trang kế tiếp.
  - Nhớ vị trí đọc theo chương như cuộn dọc (tiến độ đọc gửi lên như hiện tại).
- **Zoom** (chỉ ở chế độ Lật trang): chụm hai ngón, chạm đúp để phóng 2× tại điểm chạm / thu về; khi đang phóng thì kéo để xem, vuốt không lật trang; con lăn + Ctrl trên web. Đổi trang thì về 1×. Ở chế độ Cuộn dọc giữ zoom của trình duyệt (không chặn `user-scalable`).
- Truyện có `prefers-reduced-motion`: chuyển trang không có hiệu ứng trượt.

## Không làm

- Không chế độ hai trang cạnh nhau (spread) trên web.
- Không lưu hướng đọc theo từng truyện; là cài đặt chung của người đọc. (Truyện không có thông tin "manga/webtoon".)
- Không thêm thư viện zoom; dùng Pointer Events + CSS transform.

## Ràng buộc

- Không đổi API.
- Vùng chạm, phím tắt và `aria-label` theo AGENTS.md; nút trang trước/sau có cho trình đọc màn hình (ẩn khỏi mắt được, nhưng phải bấm được bằng bàn phím).
- Test e2e hiện có của trình đọc tranh (cuộn dọc) giữ nguyên là hợp đồng.

## Các cách đã cân nhắc

1. **Component `ComicPager` mới cạnh danh sách cuộn hiện có trong `ComicReader`, chọn theo cài đặt.** Không đụng đường cuộn dọc đang chạy tốt. **Chọn.**
2. Biến danh sách cuộn thành cuộn ngang có `scroll-snap`: ít code, nhưng zoom và đảo hướng khó điều khiển, và tiến độ đọc theo trang khó lấy.
3. Thư viện carousel/zoom: thêm dependency cho việc làm được bằng vài chục dòng.

## Để builder tự quyết

- Chia file (`ComicPager.tsx`, hook `usePinchZoom`…), giữ mỗi file dưới khoảng 500 dòng.
- Hiệu ứng chuyển trang (trượt ngắn hay không hiệu ứng).
- Có hiện gợi ý "Chạm cạnh màn hình để lật trang" lần đầu không.
