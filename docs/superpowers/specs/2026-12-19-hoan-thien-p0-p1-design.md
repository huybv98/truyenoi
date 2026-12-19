# Hoàn thiện P0 và P1 còn thiếu

Ngày 2026-12-19. Chủ dự án yêu cầu "làm hết và hoàn thiện các chức năng, không có lỗi ở bất kỳ chức năng nào" trước khi đẩy lên thật, và giao toàn quyền chi tiết. Danh sách thiếu lấy từ lượt so spec nền tảng (`2026-12-09-truyen-platform-design.md` mục 6, 7) với code tại `809f7fa`. Mọi điểm dưới là quyết định của người viết spec; P2/P3 ngoài phạm vi.

Ràng buộc chung cho mọi nhóm: AGENTS.md; `/api/v1` chỉ thêm; mock và Postgres như nhau; quy tắc 0đ (không thêm dịch vụ trả tiền, không request định kỳ); mỗi nhóm một kế hoạch riêng trong `docs/superpowers/plans/`, mỗi task một commit; cập nhật spec API và spec nền tảng khi đổi.

## Nhóm A. Quản trị

1. **Trang quản lý truyện** `/quan-tri/truyen`: mọi truyện (mọi trạng thái duyệt), tìm theo tên/tác giả, lọc trạng thái duyệt và 18+, 30 dòng mỗi trang. Mỗi dòng: bìa nhỏ, tên (link trang truyện), tác giả, số chương, trạng thái duyệt, nhãn 18+, BTV đề cử. Thao tác: Sửa (mở trang sửa của khu tác giả, admin đã có quyền), Quản lý chương (trang chương của khu tác giả), bật/tắt 18+, bật/tắt BTV đề cử, đặt/gỡ ảnh banner, Xóa (hộp xác nhận gõ đúng tên truyện; giải phóng tệp như xóa ở bảng trùng), Khôi phục truyện bị gỡ (đặt `approved`, xóa ghi chú, thông báo `system` cho tác giả).
2. **Banner trang chủ:** loại tải lên mới `banner` (WebP, tối đa 1MB, tỉ lệ 3:1, nén trên trình duyệt như bìa, tính vào hạn mức ảnh của chủ truyện). Băng chuyền trang chủ ưu tiên truyện có banner và được BTV đề cử, phần còn lại như hiện tại.
3. **Quản lý thể loại** `/quan-tri/the-loai`: thêm, đổi tên, đổi thứ tự, xóa. Slug sinh từ tên không dấu, không đổi khi đổi tên. Không xóa được thể loại đang có truyện (409, báo số truyện).
4. **Bảng người dùng:** ô tìm theo tên/email (API đã nhận `q`); cột "Khóa bình luận đến …" và nút "Gỡ khóa" (endpoint mới, admin).
5. **Phân trang** cho bốn hàng đợi ở `/quan-tri` (đơn tác giả, truyện chờ duyệt, báo cáo, khiếu nại): 20 dòng, nút trang trước/sau, giữ thứ tự hiện có.
6. **Trang thống kê** `/quan-tri/thong-ke`: 30 ngày gần nhất theo ngày giờ Việt Nam — người dùng mới, truyện mới, chương đăng, bình luận, đánh giá, lượt đọc (từ `story_daily_views`); dạng bảng kèm thanh ngang CSS (không thêm thư viện biểu đồ), và 10 truyện đọc nhiều nhất 7 ngày. Link từ ô số liệu ở `/quan-tri`.
7. **Quyền mod:** mod xử lý được hàng đợi báo cáo (ẩn, bỏ qua, khóa bình luận, gỡ khóa), báo lỗi chương và duyệt truyện. Không được: đổi vai trò, hạn mức, khiếu nại bản quyền, xóa truyện, thể loại, banner. Màn Tôi hiện mục "Kiểm duyệt" cho mod, dẫn tới `/quan-tri` chỉ với các bảng mod được dùng.

## Nhóm B. Tác giả, hồ sơ, cộng đồng

1. **Hồ sơ:** màn Tôi có "Sửa hồ sơ": tên hiển thị (2–50 ký tự) và ảnh đại diện. Ảnh: loại tải lên mới `avatar` (WebP 256×256, tối đa 100KB, nén và cắt vuông giữa trên trình duyệt), không tính vào hạn mức tác giả; đổi ảnh thì ảnh cũ được giải phóng. Có "Gỡ ảnh". Tài khoản Google chưa đặt ảnh riêng dùng ảnh Google. Avatar hiện ở bình luận, đánh giá, header.
2. **Tác giả xóa truyện và chương:** `DELETE /author/stories/{id}` và `DELETE /author/chapters/{id}` (chủ truyện hoặc admin). Xóa truyện: hộp xác nhận gõ đúng tên. Xóa chương: hỏi xác nhận; tính lại `chapter_count`; thông báo `new_chapter` của chương đó bị xóa theo. Tệp (bìa, banner, trang, audio) được giải phóng khỏi hạn mức.
3. **Tag:** tác giả gắn tối đa 10 tag tự do cho truyện (1–30 ký tự, chuẩn hóa chữ thường, gợi ý tag có sẵn khi gõ). Trang truyện hiện tag dưới thể loại, bấm ra `/kham-pha?tag=…`. Khám phá lọc theo một tag. Bảng `tags` (slug không dấu, tên) và `story_tags`. Seed vài tag.
4. **Báo lỗi chương:** trong trình đọc (chữ, tranh, nghe) có "Báo lỗi chương" trong bảng công cụ: chọn lý do (Sai chính tả, Thiếu hoặc lặp nội dung, Sai thứ tự chương, Ảnh hoặc audio lỗi, Khác) và ghi chú không bắt buộc (≤500). Một báo cáo mở mỗi người mỗi chương; giới hạn tốc độ như báo cáo bình luận. Chủ truyện nhận thông báo `system` (gộp: tối đa một thông báo mỗi chương mỗi ngày) và thấy danh sách "Báo lỗi" trên trang quản lý truyện, bấm "Đã sửa" để đóng. Admin và mod thấy chúng trong bảng Báo cáo (loại "Chương") và đóng được.
5. **Gợi ý đánh giá cho tác giả:** chủ truyện không thấy khối chấm điểm và dòng "Đọc ít nhất 1 chương…" (thêm `viewer.isOwner`).

## Nhóm C. Khám phá, trình đọc, trang thông tin

1. **Gợi ý khi gõ:** nút tìm ở header mở ô tìm (web: thả xuống dưới header; app: màn tìm phủ toàn màn) với gợi ý sau 250ms: tối đa 5 truyện (bìa nhỏ, tên) và 3 tác giả; Enter hoặc "Xem tất cả kết quả" mở `/kham-pha?q=`. Điều khiển bằng bàn phím theo mẫu combobox ARIA. Dùng `GET /stories?q=&pageSize=5` và `GET /authors?q=` có sẵn.
2. **Bình luận cuối chương:** dưới điều hướng cuối chương, hiện 3 bình luận mới nhất của chương, ô viết bình luận chương và link "Xem tất cả N bình luận". Dùng lại component bình luận có sẵn.
3. **Nhớ vị trí trong chương:** lưu tỉ lệ cuộn (0–1, hai chữ số) của chương đang đọc cùng tiến độ đọc (`PUT /me/progress` thêm trường không bắt buộc `offset`; khách lưu trên máy). Mở "Đọc tiếp" đúng chương thì cuộn tới đó; mở chương bằng đường khác thì đầu chương. Truyện tranh chế độ lật trang lưu số trang thay tỉ lệ.
4. **Trang thông tin ở footer:** Hướng dẫn, Câu hỏi thường gặp, Liên hệ, Điều khoản sử dụng, Chính sách bảo mật, Bản quyền và khiếu nại, Quy định nội dung — trang tĩnh `/thong-tin/[trang]` viết bằng tiếng Việt, đúng với cách site đang chạy (đăng nhập, 18+, khiếu nại qua nút trên trang truyện, quy trình gỡ). Email liên hệ lấy từ biến `CONTACT_EMAIL` (thêm vào `.env.example`, README). Đầu mỗi trang pháp lý ghi "Bản nháp, chủ dự án cần rà lại trước khi ra mắt". Các trang này không cần đăng nhập.
5. **Thống kê truy cập:** chèn script Cloudflare Web Analytics khi có `NEXT_PUBLIC_CF_BEACON_TOKEN`; không có thì không chèn gì. Ghi bước lấy token vào README mục deploy.

## Nhóm D. Chống cào và chống spam

1. **Chống cào:** giới hạn tốc độ đọc nội dung chương theo người dùng (trang chương, trang nghe, `GET /stories/{slug}/chapters/{n}`, audio): 60 chương mỗi phút, 600 mỗi giờ; vượt thì trang báo "Bạn đọc quá nhanh, thử lại sau ít phút" (429 ở API). Khách gọi API công khai: 120 request mỗi phút mỗi IP cho `GET /api/v1/*`. Dùng `rateLimit` có sẵn. Prefetch chương sau không bị tính hai lần cho cùng một chương trong 10 phút.
2. **Chống spam:** bình luận và nhận xét đánh giá bị từ chối khi trùng nguyên văn bình luận của chính người đó trong 10 phút, hoặc có quá 2 đường link (400, thông báo tiếng Việt).

## Không làm

- P2/P3: thanh toán, VIP, email, push, đăng nhập Facebook, theo dõi tác giả, đọc offline, app.
- Nhật ký thao tác admin (P2).
- Sửa, xóa bình luận của chính mình (spec không yêu cầu).
- Biểu đồ tương tác, xuất số liệu.

## Thứ tự

Sửa lỗi rà soát (`docs/superpowers/2026-12-19-loi-ra-soat.md`) trước, rồi A → B → C → D. Mỗi nhóm kiểm đủ `lint`, `typecheck`, `test`, `test:db`, `build`, e2e giả và e2e `MOCK=0` sau seed.

## Để builder tự quyết

Bố cục cụ thể các trang mới (dùng primitive có sẵn), tên hàm Repo, cách chia file, dữ liệu seed, chữ phụ trên giao diện.
