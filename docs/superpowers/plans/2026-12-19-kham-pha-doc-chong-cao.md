# Khám phá, trình đọc, trang thông tin, chống cào và spam (Nhóm C, D): kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm đủ Nhóm C và Nhóm D của `docs/superpowers/specs/2026-12-19-hoan-thien-p0-p1-design.md`: gợi ý tìm kiếm khi gõ, bình luận cuối chương, nhớ vị trí trong chương, trang thông tin ở footer, Cloudflare Web Analytics, giới hạn tốc độ đọc chương và chống spam bình luận/đánh giá.

**Architecture:** Như Nhóm A, B: trang Server Component gọi `src/server/services/*`, thành phần tương tác gọi `/api/v1/*`, cả hai qua `Repo`. Hàm Repo mới có ở mock và Postgres, parity ở `tests/db/parity.test.ts`. Giới hạn tốc độ dùng `rateLimit` có sẵn (bảng `rate_limits`, cửa sổ cố định); như mọi `rateLimit`, chế độ giả không bao giờ chặn.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle/Postgres, zod, Vitest, Playwright.

## Global Constraints

- `/api/v1` chỉ thêm: trường không bắt buộc `offset`, `page` của `PUT /me/progress`; trường `readOffset`, `readPage` trong `StoryDetail.viewer`; mã lỗi 429 `RATE_LIMITED` mới ở các GET công khai (app cũ đã xử lý 429 như lỗi chung). Lỗi 400 chống spam dùng mã `VALIDATION_ERROR` có sẵn.
- Mọi tầng qua `Repo`; JSON từ mạng chỉ định hình bằng zod ở `apiFetch` và route handler.
- Primitive shadcn, icon Phosphor, màu từ token theme, focus-visible, vùng chạm ≥ 44px, nút icon có `aria-label`. File dưới khoảng 500 dòng.
- TDD, e2e là hợp đồng, mỗi task một commit, không `--no-verify`, chỉ stage file mình sửa.
- Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`, rồi `pnpm db:seed` và e2e với `MOCK=0`.

## Quyết định của builder

**C1 Gợi ý khi gõ**
- Nút "Tìm kiếm" ở header thành nút mở ô tìm (trước là link `/kham-pha`). Web: bảng thả xuống ngay dưới header; app (< 768px): lớp phủ toàn màn. Cùng một component `HeaderSearch`.
- Gợi ý sau 250ms từ 2 ký tự: `GET /stories?q=&pageSize=5` và `GET /authors?q=` (lấy 3 tác giả đầu), gọi song song, yêu cầu cũ bị hủy. Mục tác giả mở `/kham-pha?author=<tên>` (khám phá đã lọc theo tên tác giả). Mục truyện mở trang truyện. Mục cuối "Xem tất cả kết quả" mở `/kham-pha?q=`.
- Combobox ARIA (mẫu "list autocomplete" của APG): ô nhập `role=combobox`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; danh sách `role=listbox`, mục `role=option`. Mũi tên lên/xuống chọn, Enter mở mục đang chọn hoặc `/kham-pha?q=` khi chưa chọn, Escape đóng và trả focus về nút. Bấm ra ngoài thì đóng.

**C2 Bình luận cuối chương**
- Chỉ ở web (khối cuối chương `ChapterEndNav` chỉ có ở web; app nối chương vô tận, không có "cuối chương"). Giữ link "Bình luận chương N (x)" có sẵn (e2e dựa vào nó) làm tiêu đề khối.
- Khối `ChapterComments` tải `GET /stories/{slug}/comments?chapter=n` phía trình duyệt khi mở chương, hiện 3 bình luận gốc mới nhất (tên, ảnh, thời gian, nội dung; không có nút thích/trả lời, các thao tác đó ở trang bình luận), ô viết bình luận (dùng lại `CommentComposer`, thêm biến thể `inline` không dính đáy, nền trong suốt để hợp nền đọc) và link "Xem tất cả N bình luận" khi N > 3.

**C3 Nhớ vị trí trong chương**
- Bảng `reading_progress` thêm `read_offset double precision` và `read_page integer`. `PUT /me/progress` nhận `offset` (0–1, server làm tròn 2 chữ số) và `page` (số nguyên ≥ 1) không bắt buộc, chỉ dùng với `mode: 'read'`. Mỗi lần lưu chương đọc, hai cột được ghi lại theo đúng giá trị gửi (không gửi là null), cùng câu lệnh và cùng điều kiện "không lùi" như `readN`: đọc lại chương cũ hơn không đổi vị trí đã lưu.
- `StoryDetail.viewer` thêm `readOffset`, `readPage` (cho app di động).
- "Đọc tiếp" (trang truyện, trang chủ) thêm `?tiep=1` vào link chương. Trang chương chỉ khôi phục vị trí khi có `tiep=1` và chương mở trùng chương đã lưu; đường khác mở đầu chương. Khách lưu `{n, offset, page}` trên máy (`truyen-progress-pos-{slug}`).
- Tỉ lệ = (đỉnh vùng đọc − đỉnh chương) / chiều cao chương, kẹp 0–1. Truyện tranh chế độ lật trang gửi `page` (trang đang xem) thay `offset`. Chế độ khác với lúc lưu (lưu tỉ lệ rồi mở ở chế độ lật trang và ngược lại) thì mở đầu chương.

**C4 Trang thông tin**
- Nhóm route mới `src/app/(info)/thong-tin/[trang]` (tĩnh, `generateStaticParams`, `dynamicParams = false`), 7 trang: `huong-dan`, `cau-hoi`, `lien-he`, `dieu-khoan`, `bao-mat`, `ban-quyen`, `quy-dinh`. Layout riêng: thanh trên có logo về trang chủ, mục lục các trang, footer. Proxy thêm tiền tố `/thong-tin/` vào danh sách cho khách.
- Nội dung đặt trong `src/lib/info-pages.ts` (dữ liệu, không JSX). Bốn trang pháp lý (`dieu-khoan`, `bao-mat`, `ban-quyen`, `quy-dinh`) có khung "Bản nháp, chủ dự án cần rà lại trước khi ra mắt".
- `CONTACT_EMAIL` đọc lúc build trang tĩnh và ở layout site cho footer. Không đặt thì trang Liên hệ và footer ghi "Email liên hệ sẽ được công bố khi ra mắt" thay vì một địa chỉ giả.
- Màn Tôi (app không có footer) thêm mục "Trợ giúp và chính sách" tới `/thong-tin/huong-dan`.

**C5 Cloudflare Web Analytics**
- Layout gốc chèn `next/script` `https://static.cloudflareinsights.com/beacon.min.js` với `data-cf-beacon='{"token":"…"}'` (`strategy="afterInteractive"`) chỉ khi có `NEXT_PUBLIC_CF_BEACON_TOKEN`; giá trị đóng cứng lúc build như `NEXT_PUBLIC_SENTRY_DSN`. Site chưa có CSP nên không phải sửa header.

**D1 Chống cào**
- Service `gateChapterRead(who, slug, n)` gọi ở trang chương, trang nghe, `GET /stories/{slug}/chapters/{n}` và `GET /stories/{slug}/chapters/{n}/audio`. `who` là id người dùng, khách là `ip:<địa chỉ>` (khách chỉ tới được API vì tường đăng nhập).
- Chống đếm hai lần: khóa `read-seen:{who}:{slug}:{n}` trong cửa sổ 600 giây; lần thứ hai trở đi trong cửa sổ không tính vào hạn mức. Đọc và nghe cùng chương chung một khóa. Cửa sổ cố định nên đọc lại đúng lúc qua mốc 10 phút có thể bị tính thêm một lần (chấp nhận).
- Hạn mức `read-min:{who}` 60/60 giây và `read-hour:{who}` 600/3600 giây. Vượt: API 429 `RATE_LIMITED` "Bạn đọc quá nhanh, thử lại sau ít phút"; trang chương và trang nghe hiện màn `ReadTooFast` cùng câu đó, nút "Về trang truyện".
- Khách gọi `GET /api/v1/*`: `ip:{địa chỉ}` 120/60 giây, kiểm ở `withRoute` khi không có cookie phiên. Địa chỉ lấy phần đầu `x-forwarded-for` (Vercel đặt), rồi `x-real-ip`, không có thì `unknown`. Cookie phiên giả tránh được hạn mức này nhưng vẫn bị hạn mức đọc chương theo IP (shortcut, ghi trong code).
- e2e: chế độ giả không chặn. `MOCK=0`: e2e đọc ít hơn 60 chương khác nhau mỗi phút mỗi tài khoản; chương lặp lại được chống đếm hai lần. Không thêm biến môi trường nới hạn mức nếu e2e không cần.

**D2 Chống spam**
- Service `assertNotSpam(userId, body, { reviewStoryId? })` gọi trước khi lưu bình luận (cả trả lời) và nhận xét đánh giá (bỏ qua khi nhận xét rỗng).
- Quá 2 đường link: đếm các lần xuất hiện `http://`, `https://`, `www.` (không phân biệt hoa thường). 400 "Nội dung có quá nhiều đường link (tối đa 2)".
- Trùng nguyên văn (so sau trim) với bình luận của chính người đó tạo trong 10 phút, hoặc nhận xét đánh giá của người đó sửa trong 10 phút ở truyện khác: 400 "Bạn vừa gửi nội dung này, hãy viết nội dung khác". Nhận xét của chính truyện đang sửa không tính, để sửa số sao mà giữ nguyên nhận xét vẫn được.
- Repo `recentUserTexts(userId, since)` trả bình luận (`createdAt >= since`) và nhận xét đánh giá (`updatedAt >= since`, body khác rỗng) của người dùng.

## Test hiện có bị đổi

Ghi ở mỗi commit nếu có; mục tiêu là không đổi kỳ vọng e2e nào. Đã đổi: `story-page.test.tsx` (link Đọc tiếp có `?tiep=1`), fixture tiến độ trong `reviews.test.tsx`, `reviews.test.ts`, `library.test.ts`, `parity.test.ts` (trường mới), `api/origin.test.ts` (mock giới hạn khách). Không e2e nào đổi.

## Tasks

### Task 1: Gợi ý khi gõ
- [ ] Unit test `HeaderSearch` (mở, gợi ý sau 250ms, phím mũi tên và `aria-activedescendant`, Enter, Escape). e2e gõ ở header thấy gợi ý, Enter mở khám phá.
- [ ] Commit `feat(search): gợi ý truyện và tác giả khi gõ ở header`.

### Task 2: Bình luận cuối chương
- [ ] Unit test `ChapterComments` (3 bình luận, link xem tất cả, gửi bình luận chương). e2e web: cuối chương thấy bình luận và viết được.
- [ ] Commit `feat(reader): bình luận mới nhất và ô viết ở cuối chương`.

### Task 3: Nhớ vị trí trong chương
- [ ] Service test (cả hai repo) lưu `offset`/`page`, không lùi; parity; route test 400 khi `offset` ngoài 0–1; unit test hook gửi `offset`, `primaryAction` có `?tiep=1`. e2e: cuộn giữa chương, về trang truyện, "Đọc tiếp" về đúng chỗ.
- [ ] Migration. Commit `feat(reader): nhớ vị trí cuộn trong chương`.

### Task 4: Trang thông tin
- [ ] Unit test dữ liệu trang (đủ 7 trang, trang pháp lý có dòng bản nháp), proxy cho khách vào `/thong-tin/*`. e2e khách mở trang từ footer.
- [ ] Commit `feat(info): trang thông tin ở footer`.

### Task 5: Cloudflare Web Analytics
- [ ] Unit test component beacon (có token thì có script, không thì không).
- [ ] Commit `feat(analytics): Cloudflare Web Analytics khi có token`.

### Task 6: Chống cào
- [ ] Service test `gateChapterRead` trên Postgres (`pnpm test:db`): 61 chương khác nhau trong một phút bị 429, đọc lại cùng chương không tính; unit test IP khách và `withRoute` chặn GET khách; trang chương hiện màn đọc quá nhanh.
- [ ] Commit `feat(rate-limit): giới hạn tốc độ đọc chương và API cho khách`.

### Task 7: Chống spam
- [ ] Service test (cả hai repo) trùng nguyên văn, quá 2 link, sửa sao giữ nhận xét; parity `recentUserTexts`.
- [ ] Commit `feat(comments): chặn bình luận và nhận xét trùng lặp hoặc nhiều link`.

### Task 8: Cập nhật spec và tài liệu
- [ ] `2026-12-10-truyen-api-design.md`, `2026-12-09-truyen-platform-design.md`, README (deploy: `CONTACT_EMAIL`, `NEXT_PUBLIC_CF_BEACON_TOKEN`), `.env.example`. Commit `docs: cập nhật spec và README cho trang thông tin, vị trí đọc, chống cào và spam`.

## Ghi chú khi làm

- Khôi phục chỗ đọc cho khách không làm: tường đăng nhập không cho khách mở trình đọc, nên chỉ phần lưu trên máy được giữ cho đồng bộ với tiến độ chương đã có.
- Khóa "đã đọc" của D1 chỉ ghi sau khi được phép (đọc số đếm bằng `hitRateLimit(…, by = 0)`), để thử lại một chương bị từ chối vẫn bị từ chối; hai lần tải cùng chương chạy song song có thể cùng bị tính (chỉ chặt hơn một chút).
- Giới hạn khách đặt trong `withRoute`, nên `tests/unit/api/origin.test.ts` (GET ở `MOCK=0`) mock `limitGuestApi` để khỏi cần cơ sở dữ liệu.
- D2 thêm index `comments(user_id, created_at)` cho truy vấn bình luận gần đây của một người.
- e2e `MOCK=0` không cần biến nới hạn mức: không spec nào đọc tới 60 chương khác nhau trong một phút trên một tài khoản.

## Review Focus

- Đọc bình thường (nối chương, prefetch chương sau, mở lại chương) không bao giờ chạm hạn mức; e2e `MOCK=0` không gặp 429.
- Vị trí lưu không lùi khi cuộn ngược lên chương trước trong chuỗi nối chương.
- Trang thông tin mở được khi chưa đăng nhập, mọi trang khác vẫn sau tường đăng nhập.
