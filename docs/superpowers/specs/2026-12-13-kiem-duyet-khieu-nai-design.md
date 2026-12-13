# Kiểm duyệt báo cáo và khiếu nại bản quyền (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec. Làm sau "đăng ký tác giả và duyệt truyện" (dùng chung trạng thái `moderation` của truyện và thông báo `system`).

## Vì sao

Spec 7.J P1: "kiểm duyệt bình luận, xử lý báo cáo, khiếu nại bản quyền". Người dùng đã báo cáo được bình luận (`comment_reports`) và review (`review_reports`), nhưng không ai đọc các báo cáo đó. Chủ quyền tác phẩm cũng chưa có đường nào yêu cầu gỡ truyện đăng lại trái phép.

## Mục tiêu

**Xử lý báo cáo**
- Bảng "Báo cáo" ở `/quan-tri`: mỗi dòng là một nội dung bị báo cáo (bình luận hoặc review), gộp mọi báo cáo của nội dung đó: loại, nội dung (cắt 200 ký tự), người viết, truyện, số lượt báo cáo, lần báo cáo gần nhất. Sắp xếp theo số lượt báo cáo rồi thời gian.
- Hai việc: **Ẩn nội dung** (xóa bình luận/review; bình luận gốc bị xóa thì trả lời đi theo như cascade hiện có; số bình luận và số sao truyện tính lại) và **Bỏ qua** (xóa các báo cáo, nội dung giữ nguyên).
- Tùy chọn khi ẩn: **Khóa bình luận của người viết 7 ngày** (cột `user.muted_until`). Người bị khóa gửi bình luận/review nhận 403 "Bạn tạm thời không bình luận được tới …".

**Khiếu nại bản quyền**
- Trang truyện có link nhỏ "Báo vi phạm bản quyền" (cuối tab Thông tin). Form: họ tên, email liên hệ, mô tả, link bằng chứng (không bắt buộc), ô xác nhận "Tôi là chủ sở hữu hoặc được ủy quyền". Cần đăng nhập (toàn site đã có bức tường đăng nhập).
- Bảng "Khiếu nại bản quyền" ở `/quan-tri`: truyện, người gửi, nội dung, ngày; nút **Gỡ truyện** (đặt `moderation = 'rejected'` với lý do "Gỡ do khiếu nại bản quyền", truyện biến mất khỏi site như truyện bị từ chối, gửi thông báo `system` cho tác giả) và **Bác bỏ**. Cả hai đánh dấu đơn đã xử lý, ghi người xử lý.

## Không làm

- Không ẩn tự động khi đủ N báo cáo (dễ bị lạm dụng hàng loạt).
- Không gửi email cho người khiếu nại; họ không có kênh trả lời trong P1 ngoài email admin tự liên hệ.
- Không lọc từ khóa thô tục tự động.
- Không nhật ký thao tác admin (P2).

## Ràng buộc

- `/api/v1` chỉ thêm. Mọi endpoint admin kiểm role `admin` như các endpoint admin hiện có.
- Ẩn = xóa thật (cascade), không thêm cờ `hidden` vào mọi truy vấn đọc.
- Giới hạn tốc độ cho form khiếu nại như bình luận.

## Các cách đã cân nhắc

1. **Bảng báo cáo hiện có + bảng `copyright_claims`, xử lý bằng xóa thật.** Ít thay đổi ở đường đọc. **Chọn.**
2. Cờ `hidden` trên bình luận/review để khôi phục được: an toàn hơn khi admin bấm nhầm nhưng mọi truy vấn đọc và đếm phải lọc thêm.
3. Hàng đợi chung `moderation_items`: đã bỏ ở spec duyệt truyện.

## Đã chốt

- `copyright_claims`: `id`, `story_id` (cascade), `user_id` (set null), `name`, `email`, `description` (10–2000), `evidence_url` null, `status` (`open|removed|dismissed`), `created_at`, `decided_at`, `decided_by`.
- `user.muted_until` timestamp null.
- API (thêm): `GET /admin/reports` (`Paginated`, gộp theo nội dung), `POST /admin/reports/{kind}/{id}/hide` body `{ mute?: boolean }`, `POST /admin/reports/{kind}/{id}/dismiss` (`kind` = `comment|review`); `POST /stories/{slug}/copyright-claims`; `GET /admin/copyright-claims?status=open`, `POST /admin/copyright-claims/{id}/remove`, `.../dismiss`.
- Ô số liệu ở `/quan-tri` thêm "Chờ xử lý" = đơn tác giả + truyện chờ duyệt + nội dung bị báo cáo + khiếu nại mở.

## Để builder tự quyết

- Bố cục bảng trong `/quan-tri`, nối với các bảng do spec duyệt truyện thêm vào.
- Hộp xác nhận trước Ẩn / Gỡ truyện.
- Cập nhật spec API.
