# Tác giả, hồ sơ, cộng đồng (Nhóm B): kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm đủ Nhóm B của `docs/superpowers/specs/2026-12-19-hoan-thien-p0-p1-design.md` (sửa hồ sơ và ảnh đại diện, tác giả xóa truyện và chương, tag tự do, báo lỗi chương; B5 đã có, chỉ kiểm lại) và việc còn sót của Nhóm A: tài khoản điều hành viên trong seed cùng một test e2e cho màn "Kiểm duyệt".

**Architecture:** Như Nhóm A: trang Server Component gọi `src/server/services/*`, thành phần tương tác gọi `/api/v1/*`, cả hai qua `Repo`. Mỗi hàm Repo mới có ở mock và Postgres, parity ở `tests/db/parity.test.ts`; service test chạy trên cả hai repo qua `pnpm test:db`. Ghi đồng thời đặt điều kiện trong chính câu SQL hoặc khóa hàng, test ở `tests/db/committed/`.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

## Global Constraints

- `/api/v1` chỉ thêm: endpoint mới (`PATCH /me`, `DELETE /author/stories/{id}`, `DELETE /author/chapters/{id}`, `GET /tags`, `POST /stories/{slug}/chapters/{n}/reports`, `GET /author/stories/{id}/chapter-reports`, `POST /author/chapters/{id}/reports/close`), trường mới (`StoryDetail.tags`, `StoryInput.tags`, `AdminReport.chapterN`), tham số mới (`tag` của `/stories`), giá trị mới (`avatar` cho `kind` của presign, `chapter` cho `AdminReport.kind`). App di động chưa có màn quản trị nên `chapter` không làm hỏng app cũ.
- Mọi tầng qua `Repo`; JSON từ mạng chỉ định hình bằng zod ở `apiFetch` và route handler.
- Primitive shadcn, icon Phosphor, màu từ token theme, focus-visible, vùng chạm ≥ 44px, nút icon có `aria-label`. File dưới khoảng 500 dòng: method mock mới vào module riêng (`src/server/mock/profile.ts`, `tags.ts`, `chapter-reports.ts`), không phình `src/server/mock/repo.ts`.
- TDD, e2e là hợp đồng, mỗi task một commit, không `--no-verify`, chỉ stage file mình sửa.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder

**Tài khoản điều hành viên (việc sót Nhóm A)**
- Seed đổi độc giả Phương Linh (`u-phuong-linh`, `phuong-linh@example.com`) thành `mod`; số người dùng không đổi nên các spec đếm người dùng giữ nguyên. Không lấy Tuấn Kiệt vì `tests/db/committed/applications.test.ts` cần một độc giả chưa có đơn. Thêm email vào `DEV_LOGINS` (mật khẩu dev như các tài khoản khác).
- Mock: cookie vai trò nhận thêm `mod` (người dùng vẫn là `u1` như mọi vai trò mock), `RoleSwitcher` có nút "Điều hành viên". e2e: `ROLES` thêm `mod`, global-setup đăng nhập 4 tài khoản (lần thứ 4 chờ hết cửa sổ giới hạn của Better Auth, `signInSeed` đã tự chờ).
- `tests/e2e/mod.spec.ts` chạy ở nhóm chạy sau cùng (`MODERATION`): độc giả đăng và báo cáo một bình luận, điều hành viên mở `/quan-tri` thấy tiêu đề "Kiểm duyệt", bảng Báo cáo, không có ô số liệu và bảng khiếu nại, bấm "Bỏ qua" thì dòng biến mất; afterEach ẩn bình luận như `reports.spec`.

**B1 Hồ sơ**
- Cột mới `user.avatar_key` (ảnh tự tải); `user.image` của Better Auth giữ ảnh Google và không bị ghi. Ảnh hiển thị = `avatar_key` (qua `mediaUrl`) nếu có, không thì `image`. "Gỡ ảnh" đặt `avatar_key` về null nên tài khoản Google quay về ảnh Google.
- Loại tải lên `avatar`: WebP, tối đa 100KB, khóa `avatar/{uuid}.webp`. Trình duyệt cắt vuông giữa rồi thu/phóng đúng 256×256. Server đo WebP khi gắn và từ chối khác 256×256 (`Ảnh đại diện phải là ảnh vuông 256×256`, tệp bị đánh dấu mồ côi). Presign `avatar` mở cho mọi người đã đăng nhập (các loại khác vẫn cần tác giả), người trả là chính người tải, không kiểm hạn mức; `storageUsed(ownerId)` không cộng `avatar` (không tính vào hạn mức tác giả), tổng hệ thống vẫn cộng vào ảnh. Bị chặn cùng các loại khác khi R2/Worker tới 90%. Worker media và chính sách bucket dev nhận tiền tố `avatar/`.
- Repo `updateProfile(userId, { name?, avatarKey? })`: một transaction, gắn khóa mới và giải phóng khóa cũ (`releaseKeys` kiểm cả `user.avatar_key`). `UserRow` thêm `avatarUrl`.
- `PATCH /api/v1/me` thân `{ name?: string; avatarKey?: string | null }` trả `Me`. Tên 2–50 ký tự sau trim. Tên mới không đổi bút danh trên truyện đã đăng (`stories.author_name`), vì bút danh là của truyện.
- Trang `/toi/ho-so` (link "Sửa hồ sơ" ở màn Tôi): ô tên, ảnh hiện tại, chọn ảnh mới, "Lưu", "Gỡ ảnh". Component `UserAvatar` (ảnh tròn, không có ảnh thì chữ cái đầu) dùng ở bình luận, đánh giá, header, màn Tôi.
- Postgres đọc tên và ảnh ở bình luận/đánh giá từ bảng user (đã có), giờ ưu tiên `avatar_key`. Mock: dòng bình luận/đánh giá lấy tên và ảnh hiện tại của người dùng mock lúc đọc (nếu có trong danh sách người dùng mock), để đổi ảnh hiện ngay như Postgres. `getViewer` mock trả `avatarUrl` của `u1`.

**B2 Xóa truyện và chương**
- `DELETE /author/stories/{id}` và `DELETE /author/chapters/{id}` 204, chủ truyện hoặc admin (`requireStoryAccess`). Truyện dùng `deleteStory` có sẵn (đã giải phóng bìa, banner, trang, audio).
- Repo `deleteChapter(id)`: một transaction, khóa truyện, xóa chương (trang, audio, báo lỗi theo FK), tính lại `chapterCount`, `hasAudio`, xóa thông báo `new_chapter` có href `/truyen/{slug}/chuong/{n}` của chương đó, giải phóng tệp. Thông báo của chương đã đổi số sau khi đăng không khớp href nên ở lại (chấp nhận, hiếm). Bình luận theo chương giữ nguyên (vẫn thuộc truyện). Tiến độ đọc lớn hơn số chương mới giữ nguyên (đọc tiếp tới chương gần nhất như khi số chương có khoảng trống).
- Xóa trong lúc chương đang được hẹn giờ đăng: `publishDueChapters` khóa hàng `skip locked`, xóa khóa truyện; chương đã xóa không còn để đăng. Test committed: xóa và đăng cùng lúc, `chapterCount` khớp chương còn lại.
- UI: trang quản lý truyện có nút "Xóa truyện" (Dialog gõ đúng tên, so sau trim; xong về `/tac-gia`) và nút "Xóa" mỗi chương (Dialog xác nhận). Hộp xóa truyện tách thành `DeleteStoryDialog` dùng chung với bảng quản trị.

**B3 Tag**
- Bảng `tags(slug pk, name)` và `story_tags(story_id fk cascade, tag_slug fk, pk)`. Tên chuẩn hóa: trim, gộp khoảng trắng, chữ thường; slug = `slugify(tên)`. Hai tên cùng slug là một tag (giữ tên lưu đầu tiên). 1–30 ký tự, tối đa 10 tag, slug rỗng thì lỗi.
- `StoryInput.tags?: string[]` (không gửi = giữ nguyên khi sửa, rỗng khi tạo). `StoryDetail.tags: Tag[]` theo thứ tự tác giả nhập. Repo `storyTags(storyId)`, `setStoryTags(storyId, tags)`, `searchTags(nq, limit)` (khớp slug chứa, nhiều truyện trước, chỉ tag đang có truyện).
- `GET /api/v1/tags?q=` trả tối đa 10 tag. Form truyện có ô tag: gõ rồi Enter hoặc dấu phẩy để thêm, gợi ý sau 250ms, chip có nút gỡ (`aria-label`).
- Trang truyện hiện tag dưới thể loại, link `/kham-pha?tag={slug}`. `StoryQuery.tag` (một slug) lọc ở `queryStories`; khám phá hiện chip "#tên" gỡ được.
- Tag không còn truyện nào vẫn nằm trong bảng (gợi ý bỏ qua nó). Seed 6 tag trên vài truyện mock.

**B4 Báo lỗi chương**
- Bảng `chapter_reports(chapter_id fk cascade, user_id fk cascade, reason, note, created_at, pk(chapter_id, user_id))`. "Đóng" xóa các dòng của chương (như "Bỏ qua" báo cáo bình luận), nên người đó báo lại được sau khi tác giả sửa. Báo lần hai khi còn mở: 409 `Bạn đã báo lỗi chương này, tác giả đang xử lý`.
- Lý do là mã cố định: `typo` Sai chính tả, `missing` Thiếu hoặc lặp nội dung, `order` Sai thứ tự chương, `media` Ảnh hoặc audio lỗi, `other` Khác; ghi chú ≤500. Giới hạn tốc độ 10/giờ như báo cáo bình luận (`report-chapter:{userId}`).
- `POST /api/v1/stories/{slug}/chapters/{n}/reports` 204; chỉ chương đã đăng. Repo `insertChapterReport` trong một transaction khóa hàng chương, rồi gửi thông báo `system` cho chủ truyện nếu từ đầu ngày Việt Nam chưa có thông báo cùng href (`/tac-gia/truyen/{storyId}?baoloi={chapterId}`): hai báo cáo cùng lúc chỉ ra một thông báo. Chủ truyện tự báo lỗi truyện mình thì không thông báo.
- Trang quản lý truyện: khối "Báo lỗi" liệt kê chương có báo lỗi mở (số báo cáo, các lý do và ghi chú mới nhất), nút "Đã sửa" gọi `POST /author/chapters/{id}/reports/close`. `GET /author/stories/{id}/chapter-reports` cho app.
- `/quan-tri` bảng Báo cáo: loại "Chương", nội dung "Chương n: tên", người viết là tác giả truyện, link tới chương. Hàng chương chỉ có nút "Đã sửa" (gọi `dismiss`); `hide` với `chapter` trả 400. Admin và mod đều xử lý được. Ô "Chờ xử lý" cộng số chương có báo lỗi mở.
- Trình đọc chữ và tranh: công cụ "Báo lỗi" mở bảng có form. Trang nghe: nút "Báo lỗi chương" mở Dialog cùng form.

**B5** `viewer.isOwner` đã có (commit `845475c`); chỉ chạy lại test có sẵn.

## Test hiện có bị đổi

Ghi ở mỗi commit nếu có; mục tiêu là không đổi kỳ vọng e2e nào.

## Tasks

### Task 1: Tài khoản điều hành viên
- [ ] Unit test seed (mod có trong DEV_LOGINS), session mock nhận `mod`. e2e `tests/e2e/mod.spec.ts`.
- [ ] Commit `feat(seed): tài khoản điều hành viên cho dev và e2e`.

### Task 2: Sửa hồ sơ và ảnh đại diện
- [ ] Unit test `validateUpload('avatar')`, `avatarCrop`; service test (cả hai repo) `updateProfile` (tên, ảnh, gỡ ảnh, ảnh cũ giải phóng, 256×256); `tests/db/uploads.test.ts` avatar không tính hạn mức; route test presign avatar cho độc giả. e2e đổi tên hiển thị.
- [ ] Migration (`user.avatar_key`, check `uploads.kind`). Commit `feat(profile): sửa tên hiển thị và ảnh đại diện`.

### Task 3: Tác giả xóa truyện và chương
- [ ] Service test (cả hai repo): quyền, `chapterCount`, thông báo chương bị xóa, tệp giải phóng; parity `deleteChapter`; committed xóa khi đang đăng. e2e xóa chương và truyện.
- [ ] Commit `feat(author): tác giả xóa truyện và chương`.

### Task 4: Tag
- [ ] Unit test chuẩn hóa tag; service test (cả hai repo) lưu, giới hạn, tìm, lọc; parity. e2e gắn tag, trang truyện, lọc khám phá.
- [ ] Migration, seed. Commit `feat(tags): tag tự do cho truyện và lọc ở khám phá`.

### Task 5: Báo lỗi chương
- [ ] Service test (cả hai repo): lý do, 409 lần hai, thông báo gộp theo ngày, đóng, hàng đợi quản trị; parity; committed hai báo cáo cùng lúc một thông báo. Route test mod đóng được. e2e báo lỗi từ trình đọc, tác giả đóng.
- [ ] Migration. Commit `feat(reports): báo lỗi chương`.

### Task 6: Cập nhật spec
- [ ] `2026-12-10-truyen-api-design.md`, `2026-12-09-truyen-platform-design.md`. Commit `docs: cập nhật spec API và nền tảng cho hồ sơ, tag và báo lỗi chương`.

## Ghi chú khi làm

- Báo lỗi chương ở màn nghe mở bằng `ReaderPanel` (cùng khung với Mục lục của màn nghe) thay cho `Dialog`, để màn nghe chỉ có một kiểu bảng nổi.
- Trong hàng đợi quản trị, "người viết" của dòng chương là tác giả theo bút danh (`stories.author_id/author_name`), không phải tài khoản chủ truyện; repo trả lý do dạng `code` hoặc `code: ghi chú`, service đổi `code` sang nhãn tiếng Việt.
- Giới hạn 10 báo lỗi/giờ nằm trong service (mock không giới hạn, như mọi `rateLimit`), test chỉ chạy ở `pnpm test:db`.
- B5 (`viewer.isOwner`) đã có từ trước; kiểm bằng test hiện có (`tests/unit/components/reviews.test.tsx`), không đổi code.

## Review Focus

- Ảnh đại diện không bị tính vào hạn mức tác giả, ảnh cũ được giải phóng, presign avatar không mở các loại khác cho độc giả.
- Xóa chương tính lại đúng `chapterCount` khi đăng cùng lúc.
- Một thông báo báo lỗi mỗi chương mỗi ngày khi nhiều người báo cùng lúc.
