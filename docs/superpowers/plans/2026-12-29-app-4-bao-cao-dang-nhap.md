# Kế hoạch 4: báo cáo truyện và người dùng, đăng nhập Google và Apple

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Người đọc báo cáo được cả truyện và người dùng (Google Play và Apple đòi), và app có sẵn đăng nhập Google, Apple, chờ khóa của chủ dự án.

**Architecture:** Báo cáo mới dùng hàng đợi có sẵn của trang quản trị, thêm hai loại `story` và `user`. Google và Apple đăng nhập bằng `idToken` do máy cấp, không qua trình duyệt. Thiếu khóa thì nút không hiện.

**Tech Stack:** như kế hoạch 3; thêm `@react-native-google-signin/google-signin`, `expo-apple-authentication`, `expo-crypto`.

**Spec:** `docs/superpowers/specs/2026-12-22-app-di-dong-design.md` mục 4; Task 3 của `2026-12-22-app-3-push-phat-hanh.md`.

Chủ dự án 2026-12-29: làm hết phần code được; phần cần tài khoản, cài đặt hoặc thử trên máy để sau.

## Global Constraints

- `/api/v1` chỉ thêm. Ai không hỏi loại mới thì không nhận loại mới.
- Người báo cáo không bao giờ bị lộ cho người bị báo cáo hay tác giả.
- Web và app dùng chung nhãn, lý do, độ dài từ `packages/api`.
- Không khóa, mã client hay mật khẩu nào trong git. Thiếu khóa thì tính năng tắt, mọi thứ khác chạy như cũ.
- Không đổi quyết định cũ: `/expo-authorization-proxy` vẫn bị chặn (login CSRF).
- iOS hiện cả Google và Apple, hoặc không hiện cái nào (Apple 4.8).

## Review Focus

- Báo cáo hai lần: lần hai trả lời như lần đầu, không tạo dòng mới.
- Báo cáo chính mình, hoặc truyện của chính mình: bị từ chối, giao diện không hiện nút.
- Truyện hoặc người bị xóa khi báo cáo còn mở: hàng đợi không vỡ.
- Người dùng bấm hủy ở hộp chọn tài khoản Google hoặc Apple: không báo lỗi.
- Email Google hoặc Apple trùng tài khoản mật khẩu chưa xác nhận: bị từ chối với câu báo có sẵn, trên app cũng vậy.

### Task 1: Báo cáo truyện và người dùng, server và web

- [ ] `packages/api`: `ReportKind` thêm `'story' | 'user'`; `AdminReport.story` là `null` ở loại `user`. Tệp `content-report.ts` giữ lý do, nhãn, `NOTE_MAX` dùng lại:
  - truyện: `sexual` "Nội dung khiêu dâm", `rating` "Truyện 18+ không gắn nhãn", `violence` "Bạo lực, thù ghét", `illegal` "Vi phạm pháp luật", `spam` "Spam, quảng cáo", `other` "Khác";
  - người: `harass` "Quấy rối, xúc phạm", `spam` "Spam, quảng cáo", `profile` "Tên hoặc ảnh không phù hợp", `impersonate` "Giả mạo người khác", `other` "Khác".
- [ ] Bảng `story_reports`, `user_reports` theo mẫu `chapter_reports`: khóa chính (đối tượng, người báo), check lý do, `note`, xóa theo cascade ở cả hai phía. Người bị báo và người báo là hai cột khác nhau.
- [ ] `POST /api/v1/stories/{slug}/report` và `POST /api/v1/users/{id}/report`, thân `{ reason, note? }`, trả 204. Cần đăng nhập; giới hạn tốc độ như báo cáo bình luận. Có ở cả repo Postgres và repo giả.
- [ ] Hàng đợi quản trị: hai loại mới chỉ tới người hỏi `kinds`. Truyện: "Bỏ qua" và gỡ truyện bằng đúng cơ chế gỡ hiện có, đúng quyền hiện có. Người: "Bỏ qua" và khóa bình luận `MUTE_DAYS` ngày. Số "việc chờ" ở tổng quan tính cả hai.
- [ ] Web: "Báo cáo truyện" cạnh "Báo vi phạm bản quyền" ở trang truyện; "Báo cáo người này" ở menu của bình luận và đánh giá.
- [ ] Commit `feat(report): báo cáo truyện và người dùng`.
- [ ] Riêng một commit: `ChapterComments.tsx` báo "Chưa có bình luận" khi tải lỗi. Phải báo không tải được, có nút thử lại. `fix(reader): …`

### Task 2: Báo cáo truyện và người dùng, app

- [ ] Như web, bằng thành phần native có sẵn (`ReportSheet` là mẫu; dùng chung phần chọn lý do nếu gọn hơn).
- [ ] `store/*.md`: bỏ quyết định còn mở về báo cáo, ghi chú duyệt nói đúng cách báo cáo. Thêm bước vào `docs/kiem-tra-app-android.md`.
- [ ] Commit `feat(mobile): báo cáo truyện và người dùng`.

### Task 3: Đăng nhập Apple và Google bằng idToken, server

- [ ] Như Task 3 của kế hoạch 3, phần `apps/web`. Google: `idToken` của app có `aud` là `GOOGLE_CLIENT_ID` của web, nên không thêm biến.
- [ ] README, `.env.example`: việc chủ dự án phải làm để có khóa.
- [ ] Commit `feat(auth): nhận đăng nhập Apple và Google từ app`.

### Task 4: Đăng nhập Google và Apple, app

- [ ] Android: Google. iOS: Google và Apple. Mã client công khai lấy từ `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` và `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; thiếu thì không có nút, không có plugin native tương ứng.
- [ ] Các test màn đăng nhập và xóa tài khoản của Task 3, kế hoạch 3.
- [ ] README của app, hồ sơ cửa hàng (mục dữ liệu, đăng nhập), danh sách thử.
- [ ] Commit `feat(mobile): đăng nhập Google và Apple`.

Sau cùng: review tổng, chạy toàn bộ kiểm tra, build lại hai APK.
