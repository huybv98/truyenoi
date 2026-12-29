# Khóa hẳn tài khoản

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Quản trị viên khóa được một tài khoản cho tới khi mở lại. Người bị khóa ra khỏi mọi máy và không đăng nhập lại được bằng bất kỳ cách nào.

**Vì sao:** Apple (App Review 1.2) và Google Play đòi loại được người dùng vi phạm. Hiện chỉ khóa bình luận được 7 ngày, trong khi trang điều khoản và trang an toàn trẻ em đã nói tới "khóa tài khoản". Chủ dự án đồng ý làm ngày 2026-12-29.

**Architecture:** Một cột `user.banned_at`. Khóa thì ghi cột đó và xóa mọi phiên trong cùng một giao dịch. Chặn ở hai chỗ: lúc Better Auth tạo phiên, và ở `backendViewer`, nơi vai trò đã được đọc lại ở mỗi request.

**Cách khác đã xét:** plugin admin của Better Auth có sẵn khóa, nhưng mang theo vai trò, mạo danh và đường API riêng, chồng lên phần quản trị đã có. Kéo dài `muted_until` thì không ngăn đăng nhập.

## Global Constraints

- Chỉ `admin` khóa và mở. Không khóa được chính mình hoặc một `admin` khác; muốn khóa thì hạ vai trò trước. Điều kiện vai trò nằm trong câu lệnh ghi, không chỉ kiểm trước đó.
- `/api/v1` chỉ thêm. App bản cũ gặp tài khoản bị khóa thì vẫn báo được lỗi, không treo.
- Câu báo bị khóa chỉ hiện với người đã qua được bước kiểm mật khẩu hoặc Google, Apple. Người gõ sai mật khẩu nhận câu như cũ.
- Câu báo: "Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên." Mã lỗi `ACCOUNT_BANNED`, 403.
- Người bị khóa không biết ai đã báo cáo hay ai đã khóa.
- Migration chỉ thêm một cột cho phép null; code cũ chạy được với nó.

## Review Focus

- Đăng nhập đang chạy đúng lúc bị khóa: phiên tạo ra không dùng được.
- Đặt lại mật khẩu khi đang bị khóa: không mở khóa, không vào được.
- Đăng nhập Google bằng trình duyệt khi bị khóa: trang đăng nhập hiện đúng câu báo, không hiện trang lỗi tiếng Anh.
- Email tóm tắt và thông báo đẩy: không gửi cho người bị khóa.
- Người bị khóa đang mở app hoặc web: lần gọi sau đưa về màn đăng nhập, không lặp vô tận.

## Để lại có chủ ý

- Bình luận, đánh giá và truyện của người bị khóa vẫn còn. Ẩn hoặc gỡ từng mục như hiện nay.
- Không có thời hạn, lý do, nhật ký hay email báo cho người bị khóa.
- Người bị khóa vẫn có thể lập tài khoản mới bằng email khác.

### Task 1: Khóa và mở khóa tài khoản

- [ ] Cột `banned_at timestamptz null` ở `user`, migration 0025. `AdminUser.bannedAt: string | null`, schema mặc định null như `mutedUntil`. Có ở cả repo Postgres và repo giả.
- [ ] `PUT /api/v1/admin/users/{id}/ban` khóa, `DELETE` cùng đường dẫn mở khóa, cả hai trả 204 và gọi lại lần hai vẫn 204. 403 khi không phải admin hoặc là chính mình; 409 "Hãy hạ vai trò quản trị viên trước khi khóa" khi là admin; 404 khi không có người đó.
- [ ] Khóa: trong một giao dịch, ghi `banned_at`, xóa mọi phiên (đăng ký thông báo đẩy đi theo), xóa các báo cáo còn mở về người đó. Khóa dòng `user` trước, cùng thứ tự với `muteReported` và `deleteAccount`.
- [ ] Better Auth: không tạo phiên cho người bị khóa, ở mọi cách đăng nhập (mật khẩu, Google qua trình duyệt, Google và Apple bằng `idToken`). `backendViewer` trả null cho người bị khóa.
- [ ] Email tóm tắt bỏ qua người bị khóa.
- [ ] Web, bảng Người dùng: "Khóa tài khoản" có hộp xác nhận nói rõ hậu quả, "Mở khóa", và nhãn "Đã khóa từ …". Không hiện nút ở chính mình và ở admin. Hàng đợi báo cáo, loại người dùng: thêm nút "Khóa tài khoản" chỉ cho admin, xong thì dòng đó biến mất.
- [ ] Câu báo ở form đăng nhập của web và app: thêm mã `ACCOUNT_BANNED` vào chỗ dịch lỗi dùng chung; app hiện câu này cả khi đăng nhập bằng Google và Apple.
- [ ] Tài liệu: spec API; trang hướng dẫn xóa tài khoản thêm một câu cho người bị khóa (liên hệ quản trị viên để xóa); `apps/mobile/store/ghi-chu-duyet.md`; `docs/kiem-tra-app-android.md` một mục; danh sách quyết định bỏ dòng còn mở.
- [ ] Commit `feat(admin): khóa và mở khóa tài khoản`; phần app có thể là commit riêng `feat(mobile): báo khi tài khoản bị khóa`.
