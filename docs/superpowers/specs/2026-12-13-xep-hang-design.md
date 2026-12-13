# Bảng xếp hạng ngày / tuần / tháng (P1)

Ngày 2026-12-13. Chủ dự án giao toàn quyền chi tiết ("làm luôn, xong hết thì báo"); mọi điểm dưới là quyết định của người viết spec, ghi rõ để chủ dự án đọc lại.

## Vì sao

Spec nền tảng 7.E: "P1: bảng xếp hạng ngày/tuần/tháng". Hiện danh sách "Bảng xếp hạng" (`listHref('rank')`, `src/lib/story-query.ts`) chỉ là `sort=views` theo tổng lượt đọc từ trước tới nay, nên truyện cũ luôn đứng đầu, truyện mới đang hot không lên được. Người đọc cần thấy truyện nào đang được đọc nhiều *gần đây*.

## Mục tiêu

- Đếm lượt đọc theo ngày cho từng truyện, bên cạnh `stories.views` tổng.
- Danh sách xếp theo lượt đọc có thêm lựa chọn **Ngày / Tuần / Tháng / Tất cả**:
  - Ngày: hôm nay (giờ Việt Nam, `Asia/Ho_Chi_Minh`).
  - Tuần: 7 ngày gần nhất tính cả hôm nay. Tháng: 30 ngày gần nhất tính cả hôm nay. Tất cả: như hiện nay.
  - Bằng lượt thì xếp theo `views` tổng, rồi thứ tự ổn định hiện có.
- Danh sách "Bảng xếp hạng" mặc định **Tuần**. Lựa chọn nằm trên URL (`period=day|week|month`), như mọi bộ lọc khác (spec 6.4: "Toàn bộ bộ lọc nằm trên URL").
- Ở danh sách đang xếp theo lượt đọc, dòng truyện hiện lượt đọc của khoảng đã chọn (ví dụ "1,2K lượt đọc tuần này"); "Tất cả" giữ như cũ.
- Mock đếm theo ngày giống backend để e2e kiểm được.

## Không làm

- Không xếp hạng theo đề cử, theo bình luận hay theo điểm (P2 có phiếu đề cử).
- Không chống buff lượt đọc ngoài cơ chế đếm hiện có (mỗi lần mở chương +1 như `incrementViews` đang làm).
- Không có trang `/xep-hang` riêng: dùng chung màn danh sách như spec 6.4.

## Ràng buộc

- `/api/v1` chỉ thêm: tham số `period` không bắt buộc cho `GET /stories`; `StorySummary` thêm `periodViews?: number` chỉ có khi có `period`.
- 0đ: thêm một câu `insert … on conflict do update` cạnh `incrementViews`, không thêm request định kỳ.
- Đi qua `Repo`; mock và Postgres cho cùng kết quả.

## Các cách đã cân nhắc

1. **Bảng `story_daily_views (story_id, day date, views)`**, cộng cùng lúc với `stories.views`; xếp hạng = tổng theo khoảng ngày. Gọn, truy vấn có index, dữ liệu cũ dọn được. **Chọn.**
2. Lưu từng lượt đọc (một dòng mỗi lượt) rồi đếm: chính xác theo giờ nhưng phình DB nhanh, chạm 0,5 GB của Neon.
3. Ba cột `views_day/week/month` trên `stories`, reset bằng cron: Vercel Hobby chỉ cho cron mỗi ngày, cửa sổ trượt 7/30 ngày không làm được.

## Đã chốt

- Bảng `story_daily_views`: khóa chính `(story_id, day)`, cascade theo truyện. `day` tính bằng giờ Việt Nam ở server.
- `cron/cleanup` xóa dòng cũ hơn 35 ngày.
- `GET /stories?sort=views&period=week` → các truyện có tổng lượt trong khoảng; truyện 0 lượt trong khoảng vẫn có trong danh sách, xếp sau (tổng 0) theo `views` tổng. `period` đi với sort khác `views` thì bị bỏ qua.
- Giao diện: một `Segmented` "Ngày · Tuần · Tháng · Tất cả" ở đầu danh sách khi `sort=views`. Khi gộp truyện (admin merge), lượt theo ngày của truyện nguồn cộng vào truyện đích.
- Seed sinh lượt đọc theo ngày cho 30 ngày gần nhất, sao cho thứ tự Ngày, Tuần, Tháng, Tất cả khác nhau (e2e kiểm được).

## Để builder tự quyết

- Chỗ đặt `Segmented` trong màn danh sách (gần chỗ chọn sắp xếp), chữ hiển thị lượt theo khoảng.
- Cách tính "hôm nay" (biểu thức SQL `(now() at time zone 'Asia/Ho_Chi_Minh')::date` hay tính ở Node rồi truyền vào), miễn mock và Postgres cùng một quy tắc.
- Cập nhật spec API (`GET /stories` thêm `period`, `periodViews`).
