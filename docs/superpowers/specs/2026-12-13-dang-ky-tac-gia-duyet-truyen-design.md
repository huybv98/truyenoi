# Đăng ký tác giả công khai và duyệt truyện (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec.

## Vì sao

Spec nền tảng mục 2 và 7.H, 7.J: "Ở P0 chỉ người được admin cấp quyền tác giả mới đăng được truyện. Đăng ký tác giả công khai mở từ P1, cùng lúc với duyệt truyện và kiểm duyệt." Hiện admin cấp quyền bằng tay trong bảng Người dùng (`/quan-tri`), người đọc không có cách nào xin. Khi mở cho ai cũng xin được thì truyện mới phải qua duyệt trước khi lên site, để tránh truyện vi phạm, rác hoặc đăng lại truyện của người khác.

## Mục tiêu

**Đăng ký tác giả**
- Ở màn Tôi, người đọc (role `reader`) thấy mục "Đăng ký làm tác giả". Form: bút danh (2–50 ký tự), giới thiệu ngắn (10–1000 ký tự), link tác phẩm mẫu (không bắt buộc, phải là URL http/https). Gửi xong thấy trạng thái "Đang chờ duyệt".
- Mỗi người chỉ có một đơn đang chờ. Bị từ chối thì thấy lý do và được gửi lại sau 7 ngày.
- Admin có bảng "Đơn đăng ký tác giả" ở `/quan-tri`: tên, email, bút danh, giới thiệu, link, ngày gửi; nút **Duyệt** (đổi role thành `author`, tên hiển thị không đổi; từ 2026-12-30 bút danh được chép sang hồ sơ nếu hồ sơ chưa có) và **Từ chối** (bắt buộc nhập lý do).
- Kết quả gửi thông báo cho người xin (thêm loại thông báo `system`, link tới `/toi` hoặc `/tac-gia`).

**Duyệt truyện**
- Truyện có thêm trạng thái duyệt: `pending` / `approved` / `rejected`.
- Truyện tác giả tạo mới bắt đầu `pending`. Truyện của admin tạo thì `approved` ngay. Truyện đã có trước migration là `approved`.
- Truyện `pending` hoặc `rejected`: không hiện ở trang chủ, Khám phá, tìm kiếm, sitemap, liên quan; trang truyện và chương trả 404 với người khác; tác giả vẫn soạn chương, đăng chương bình thường trong khu tác giả, và xem trước được.
- Khu tác giả hiện nhãn "Chờ duyệt" / "Bị từ chối: lý do" trên dòng truyện. Truyện bị từ chối mà tác giả sửa thì tự quay về `pending`.
- Admin có bảng "Truyện chờ duyệt": tên, tác giả, thể loại, số chương, ngày tạo, link xem; nút **Duyệt** và **Từ chối** (bắt buộc lý do). Kết quả gửi thông báo `system` cho tác giả.
- Đăng chương của truyện chưa duyệt không tạo thông báo cho người theo dõi (truyện chưa ai theo dõi được); khi truyện được duyệt cũng không gửi bù.

## Không làm

- Không duyệt từng chương. Truyện đã duyệt thì chương đăng thẳng.
- Không có role `mod` làm gì mới: mod vẫn chưa có quyền (allowlist hiện tại giữ nguyên). Chỉ admin duyệt.
- Không email; chỉ thông báo trên web.
- Không xác minh danh tính tác giả.

## Ràng buộc

- `/api/v1` chỉ thêm. `AuthorStory` thêm `moderation`, `moderationNote`; các endpoint cũ giữ hành vi với truyện `approved`.
- Mọi danh sách công khai lọc `approved` ở tầng `Repo` (mock và Postgres giống nhau), không lọc ở component.
- Test e2e hiện có tạo truyện bằng tài khoản tác giả rồi xem công khai sẽ đổi hợp đồng: chỗ nào cần truyện hiện công khai thì e2e phải cho admin duyệt (qua API) trước. Ghi lại từng test bị đổi.

## Các cách đã cân nhắc

1. **Cột `moderation` trên `stories` + bảng `author_applications`.** Ít bảng, lọc bằng một điều kiện. **Chọn.**
2. Hàng đợi duyệt chung cho mọi loại (đơn, truyện, báo cáo) trong một bảng `moderation_items`: gọn giao diện admin nhưng trộn nhiều kiểu dữ liệu, khó ràng buộc bằng schema.
3. Không duyệt truyện, chỉ duyệt tác giả: ít việc nhưng spec yêu cầu "duyệt truyện".

## Đã chốt

- `author_applications`: `id`, `user_id` (cascade), `pen_name`, `intro`, `sample_url` null, `status` (`pending|approved|rejected`), `note` null, `created_at`, `decided_at` null, `decided_by` null. Một đơn `pending` mỗi người (unique index có điều kiện).
- `stories.moderation` text not null default `'approved'` có check; `stories.moderation_note` null. Migration để mọi truyện cũ là `approved`; code tạo truyện đặt `pending` khi người tạo không phải admin.
- API (thêm):
  - `GET /me/author-application` → đơn gần nhất hoặc `null`. `POST /me/author-application` → tạo; 409 khi có đơn chờ, 409 khi bị từ chối chưa đủ 7 ngày, 409 khi đã là tác giả/admin. Giới hạn tốc độ như bình luận.
  - `GET /admin/author-applications?status=pending` → `Paginated`. `POST /admin/author-applications/{id}/approve`, `.../reject` body `{ note }`.
  - `GET /admin/stories?moderation=pending` → `Paginated`. `POST /admin/stories/{id}/approve`, `.../reject` body `{ note }`.
- Thông báo `system`: thêm giá trị vào enum loại thông báo (migration), hiện bằng icon riêng trong màn Thông báo.

## Để builder tự quyết

- Bố cục hai bảng mới trong `/quan-tri` (thêm tab hay xếp dưới các bảng cũ), miễn trên điện thoại cuộn ngang trong khung như bảng hiện có.
- Chỗ đặt form đăng ký trong màn Tôi (mục mở ra, hay trang con `/toi/dang-ky-tac-gia`).
- Cách e2e duyệt truyện vừa tạo (gọi API admin hay hàm tiện ích trong `tests/e2e`).
- Cập nhật spec API và spec nền tảng 6.13.
