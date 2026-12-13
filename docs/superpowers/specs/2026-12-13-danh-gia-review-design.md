# Đánh giá sao và review truyện (P1)

Ngày 2026-12-13. Chủ dự án chọn cách A (review gắn với điểm sao) và "đọc ít nhất 1 chương mới được chấm"; các điểm còn lại theo đề xuất trong hội thoại, chủ dự án đồng ý ("theo đề xuất").

## Vì sao

P1 là giữ chân người dùng. Spec nền tảng mục 7.G ghi "đánh giá sao, review" nhưng chưa có chi tiết. Hiện tại:
- `stories.rating` là số nạp sẵn từ seed; không có bảng điểm, không có API chấm (spec backend mục 223: "chỉ chỉnh được bằng SQL").
- Số đó vẫn hiện ở ô "Đánh giá" tab Thông tin, sắp xếp "Đánh giá cao" ở Khám phá và dòng truyện ở khu tác giả, nên người dùng đang thấy một số không ai chấm.
- Bình luận đã có (trả lời, thích, báo cáo) nhưng lẫn chuyện trò với nhận xét về cả truyện.

Chưa có người dùng thật, nên bỏ số giả được mà không mất gì.

## Mục tiêu

- Người đã đăng nhập và **đã đọc hoặc nghe ít nhất 1 chương** của truyện (có dòng `reading_progress` cho truyện đó với `read` hoặc `listen` khác null) chấm **1–5 sao**, kèm **nhận xét không bắt buộc**, tối đa 2000 ký tự (như bình luận).
- **Mỗi người một review cho mỗi truyện.** Chấm lại là sửa review cũ. Xóa được.
- **Tác giả không chấm truyện của mình** (`story.author.id` là người đang đăng nhập).
- **Báo cáo review** như báo cáo bình luận (một lần mỗi người mỗi review, lý do 1–500 ký tự). Chỉ lưu; xử lý báo cáo thuộc dự án kiểm duyệt sau.
- **Số sao của truyện** là trung bình cộng các review, hiện một chữ số thập phân. Không có review: hiện "Chưa có" thay cho số.
- **"Đánh giá cao"** ở Khám phá: truyện có từ 3 lượt chấm xếp trước, trong nhóm theo `rating` giảm dần rồi `views`; truyện dưới 3 lượt xếp sau, cùng thứ tự. Để một lượt 5 sao không đẩy truyện lên đầu.
- **Trên trang truyện, tab Thông tin, dưới phần giới thiệu:** khối "Đánh giá" như phác thảo dưới; 3 review mới nhất; link "Xem tất cả N đánh giá" khi N > 3.
- **Trang riêng `/truyen/[slug]/danh-gia`:** toàn bộ review, mới nhất trước, tải thêm khi cuộn (như danh sách bình luận).
- Seed bỏ số sao giả, sinh review mẫu (cả mock và Postgres), số sao truyện tính từ review đó.

```
Đánh giá  ★ 4.3 · 12 lượt
[☆☆☆☆☆ Chấm điểm của bạn]      ← chưa chấm: nút mở form; đã chấm: review của bạn + Sửa / Xóa
──────────────
Minh An · ★★★★★ · 2 ngày trước          Báo cáo
Truyện hay, nhịp nhanh…
──────────────
… (3 review mới nhất, không tính review của bạn đã hiện ở trên)
Xem tất cả 12 đánh giá ›
```

Người chưa đọc chương nào thấy nút bị thay bằng dòng "Đọc ít nhất 1 chương để chấm điểm." Tác giả của truyện không thấy nút.

## Không làm

- Không Thích, không Trả lời review: review không thành luồng chuyện trò. Ai muốn bàn thì bình luận.
- Không thông báo cho tác giả khi có review mới.
- Không cho tác giả phản hồi review.
- Không xử lý báo cáo (ẩn review, khóa người dùng): để dự án kiểm duyệt.
- Không chấm theo chương; chỉ chấm cả truyện.
- Không trung bình có trọng số (Bayes); ngưỡng 3 lượt là đủ cho số truyện hiện có.

## Ràng buộc

- `/api/v1` chỉ thêm: endpoint mới, trường mới. `StorySummary.rating` giữ kiểu `number`, nghĩa đổi thành "trung bình review, 0 khi chưa có".
- Mọi tầng đi qua `Repo` (`src/server/repo.ts`); mock và Postgres phải cho cùng kết quả (`tests/db/parity.test.ts` và service test chạy trên cả hai).
- Test đỏ trước, e2e là hợp đồng, mỗi task một commit (AGENTS.md).

## Các cách đã cân nhắc

Khác nhau ở chỗ số sao trung bình nằm ở đâu.
1. **Bảng `reviews` riêng, `stories.rating` và cột mới `stories.rating_count` lưu sẵn**, tính lại trong cùng transaction mỗi khi review được thêm, sửa, xóa. Giống `followers`, `comment_count` đang làm. Đọc trang và sắp xếp Khám phá không tốn thêm truy vấn. **Chọn cách này.**
2. Bảng `reviews`, tính trung bình lúc đọc. Không có số lưu sẵn để lệch, nhưng sắp xếp "Đánh giá cao" phải gộp toàn bộ review ở mỗi truy vấn Khám phá.
3. Chỉ chấm sao, nhận xét đi qua bình luận (cách B). Chủ dự án không chọn: spec ghi riêng "đánh giá sao" và "review".

## Đã chốt

- **Dữ liệu:**
  - `reviews`: `id`, `story_id` (cascade), `user_id` (cascade), `stars` (1–5, có `check`), `body` (text, chuỗi rỗng khi không nhận xét), `created_at`, `updated_at`; duy nhất `(story_id, user_id)`; index `(story_id, updated_at)`.
  - `review_reports`: như `comment_reports` (`review_id`, `user_id`, `reason`, `created_at`, khóa chính hai cột đầu).
  - `stories.rating_count` integer not null default 0.
  - Migration đặt `rating = 0` cho mọi truyện (bỏ số giả).
  - Tính lại `rating`, `rating_count` bằng cách gộp lại từ `reviews` của truyện đó (không cộng trừ dần), trong cùng transaction với lần ghi.
- **API (thêm), theo kiểu bình luận:**
  - `GET /stories/{slug}/reviews?page` → `Paginated<Review>`, mới nhất trước theo `updated_at`, 20 mỗi trang.
  - `PUT /me/reviews/{slug}` body `{ stars, body? }` → `Review`. Tạo hoặc sửa. 401 chưa đăng nhập; 403 khi là tác giả của truyện hoặc chưa đọc chương nào (thông báo tiếng Việt khác nhau); 400 khi `stars` không phải số nguyên 1–5 hoặc `body` quá 2000 ký tự (sau `trim`); 404 truyện không có. Giới hạn tốc độ như `POST` bình luận.
  - `DELETE /me/reviews/{slug}` → 204; không có review cũng 204.
  - `POST /reviews/{id}/report` body `{ reason }` → 204, như báo cáo bình luận.
  - `Review = { id, user: { id, name, avatarUrl }, stars, body, createdAt, updatedAt }`.
  - `StorySummary` thêm `ratingCount: number`. `StoryDetail.viewer` thêm `review: Review | null` và `canReview: boolean` (false khi là tác giả hoặc chưa đọc chương nào).
- **Giao diện:**
  - Ô thống kê "Đánh giá": `★ 4.3` khi có, "Chưa có" khi `ratingCount = 0`. Cũng áp cho `StoryListItem` kiểu sắp xếp `rating` và dòng truyện ở khu tác giả.
  - Form chấm: 5 nút sao (mỗi nút có `aria-label` "N sao", vùng chạm ≥ 44px trên màn cảm ứng, dùng được bằng bàn phím) và ô nhận xét. Nút gửi khóa khi chưa chọn sao.
  - Khách bấm chấm điểm thì sang đăng nhập rồi quay lại, như bình luận.
  - Xóa review hỏi xác nhận trước.

## Để builder tự quyết

- Form chấm mở trong `Dialog`/`Sheet` có sẵn ở `src/components/ui/` hay nở ra ngay trong khối; icon sao từ `@phosphor-icons/react`.
- Tên hàm `Repo`, tên file service, chia component.
- Cách sinh review mẫu trong seed (số lượng, người chấm), miễn là có truyện trên và dưới ngưỡng 3 lượt để e2e kiểm sắp xếp.
- Khi người dùng bị xóa, review của họ bị xóa theo (cascade) nhưng số sao truyện không tính lại ngay. Builder quyết có tính lại trong `cron/cleanup` hay chấp nhận lệch tới lần ghi review tiếp theo; ghi lại lựa chọn.
- Cập nhật spec API (thêm mục reviews, `ratingCount`, `viewer.review`, `viewer.canReview`) và bỏ dòng "Không có endpoint chấm điểm" ở spec backend mục 223.
