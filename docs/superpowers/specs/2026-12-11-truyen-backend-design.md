# Thiết kế: Giai đoạn backend

Ngày: 2026-12-11 · Đi kèm `2026-12-09-truyen-platform-design.md` (spec chính) và `2026-12-10-truyen-api-design.md` (hợp đồng API). Khi tài liệu này khác spec chính thì theo tài liệu này, ở những điểm ghi rõ là "thay spec".

## 1. Mục đích

Giao diện web đã chạy xong bằng dữ liệu giả, sau lớp `Repo` (`src/server/repo.ts`). Giai đoạn này làm toàn bộ phần backend thật: Postgres, đăng nhập, lưu trữ ảnh/audio, hạn mức, Worker phục vụ media, cùng các route hợp đồng API còn thiếu. Mục đích là khi chủ dự án muốn, chỉ còn bước tích hợp (sửa vài chỗ giao diện, bật cờ, deploy) là web chạy dữ liệu thật.

Chủ dự án chốt (2026-12-11):
- Phạm vi là **toàn bộ hợp đồng API**, kể cả phần P1 mà giao diện đã có: bình luận, audio, thông báo.
- **Chưa tích hợp với giao diện.** Không sửa component nào. Bản web đang duyệt vẫn chạy dữ liệu giả.
- **Đăng nhập dùng Better Auth thay Auth.js (thay spec mục 5).** Lý do: từ 9/2025 Auth.js thuộc Better Auth và chỉ còn được vá bảo mật; v5 vẫn là beta; mẫu `middleware` của nó lỗi trên Next 16 (đã đổi tên thành `proxy`). Better Auth có sẵn email + mật khẩu, quên mật khẩu, Google, adapter Drizzle và plugin Expo cho app P3. Dữ liệu vẫn nằm trong Postgres của mình.

## 2. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Mọi endpoint trong hợp đồng API chạy được trên Postgres + kho S3 khi `MOCK=0`. Hợp đồng không đổi.
- Chế độ dữ liệu giả (`MOCK=1`, mặc định) vẫn chạy y như hiện tại: unit test, e2e và bản deploy duyệt giao diện không đổi kết quả.
- Làm và kiểm được hết trên máy dev và CI, chưa cần tài khoản Neon, Cloudflare, Google hay dịch vụ email.

**Không làm (giai đoạn này)**
- Không sửa component hay trang. Xem mục 8 cho danh sách việc của giai đoạn tích hợp.
- Không deploy backend thật, không tạo tài khoản dịch vụ.
- Không thêm endpoint ngoài hợp đồng, kể cả chỗ hợp đồng còn thiếu (mục 8 ghi lại).
- Không làm chức năng P2: ví xu, VIP, thanh toán.

**Phản mục tiêu**
- Tìm kiếm, phân trang hoặc đếm chạy bằng cách tải cả bảng vào bộ nhớ. Đây là cách `Repo` giả đang làm, và nó không chịu nổi truyện hơn 1.000 chương.
- Hai bộ logic nghiệp vụ, một cho dữ liệu giả, một cho Postgres.
- Code phụ thuộc riêng một nhà cung cấp (Neon, R2, Resend) ở chỗ có chuẩn chung (Postgres, S3, SMTP).
- Server tin số liệu do trình duyệt khai (cỡ tệp, khóa tệp của người khác).

## 3. Ràng buộc

- Mọi ràng buộc của spec chính vẫn giữ: 0đ ở P0–P1, chặn upload khi gần chạm giới hạn miễn phí, chưa có tên miền, không dùng Vercel KV/Blob/Image Optimization/Edge Config.
- Quy tắc trong `AGENTS.md`: service dùng chung cho trang và route, JSON từ mạng định hình bằng zod, file quá khoảng 500 dòng thì tách, viết test thất bại trước, e2e là hợp đồng, mỗi nhiệm vụ một commit.
- Next 16.5.1 có thay đổi so với bản cũ. Đọc `node_modules/next/dist/docs/` trước khi đụng tới route, `proxy`, cấu hình build.
- Máy dev là Windows và có Docker, nhưng daemon phải được bật bằng Docker Desktop.
- MinIO đã ngừng phát hành image Docker miễn phí từ 10/2025. Kho S3 chạy ở máy dev phải chọn bản khác (mục 6.10).

## 4. Các phương án đã cân nhắc

**Cách backend đứng cạnh dữ liệu giả**

| Phương án | Đánh đổi | Kết luận |
|---|---|---|
| 1. Một bộ service, hai `Repo`. `Repo` đổi sang các hàm theo truy vấn; `mockRepo` và `pgRepo` cùng làm theo interface đó, cờ `MOCK` chọn bản nào | Phải chuyển phần lọc/sắp/phân trang từ service xuống `mockRepo`. Đổi lại, tích hợp sau chỉ là bật cờ và sửa giao diện | **Chọn** |
| 2. Giữ `Repo` cũ, `pgRepo` trả cả bảng | Ít việc nhất, nhưng tìm kiếm và phân trang vẫn trong bộ nhớ, trái spec, phải làm lại | Loại |
| 3. Viết service riêng cho Postgres | Không đụng code giả, nhưng có hai bộ logic, trái quy tắc kiến trúc, tích hợp tốn nhất | Loại |

**Thư viện đăng nhập:** Better Auth (chọn) hoặc giữ Auth.js theo spec. Lý do ở mục 1.

## 5. Kiến trúc

```
Trang (Server Component) ─┐
                          ├─> src/server/services/*  ─> getRepo() ─┬─> mockRepo   (MOCK=1 hoặc không đặt)
Route /api/v1/*  ─────────┘          │                              └─> pgRepo     (MOCK=0) ─> Postgres (Drizzle)
                                     ├─> src/server/storage.ts ─> kho S3 (R2 khi deploy)
                                     └─> src/server/session.ts ─> cookie mock_role (MOCK=1) | Better Auth (MOCK=0)
/api/auth/*  ─> Better Auth
workers/media/  ─> Cloudflare Worker đọc R2, phục vụ ảnh/audio (deploy riêng)
```

## 6. Thiết kế chi tiết

### 6.1. Cờ `MOCK` và biến môi trường

- `MOCK` giữ nguyên nghĩa: không đặt hoặc `1` là dữ liệu giả, `0` là backend thật. Giá trị khác vẫn báo lỗi như hiện nay.
- Khi `MOCK=0`, biến môi trường được kiểm bằng zod một lần (`src/server/env.ts`). Thiếu biến bắt buộc thì báo lỗi rõ tên biến ngay khi khởi động request đầu tiên, không chạy nửa vời.
- Bắt buộc khi `MOCK=0`: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `SITE_URL`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `MEDIA_BASE_URL`, `CRON_SECRET`.
- Tùy chọn (thiếu thì tắt đúng chức năng đó): `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (đăng nhập Google), `SMTP_URL` + `MAIL_FROM` (thiếu thì in email ra log), `CF_ACCOUNT_ID` + `CF_API_TOKEN` (đếm request Worker), `SENTRY_DSN`.
- `.env.example` liệt kê đủ, có chú thích.

### 6.2. `Repo` theo truy vấn

- Interface `Repo` đổi từ "trả cả bảng" sang các hàm nhận điều kiện và trả đúng một trang hoặc một con số. Những đường nóng bắt buộc chạy bằng SQL ở `pgRepo`:
  - danh sách truyện theo `StoryQuery` (lọc, sắp xếp, phân trang, tổng số);
  - truyện liên quan, gợi ý tác giả;
  - danh sách chương theo trang (tìm theo số hoặc tên, `asc/desc`), chương trước/sau (có bản chỉ tính chương có audio), 5 chương mới nhất, số chương đã đăng lớn nhất;
  - bình luận theo trang (lọc chương, `new/top`) kèm trả lời và `likedByViewer` của người xem, số bình luận của một chương;
  - tủ truyện, tiến độ, danh sách người dùng có lọc, ứng viên truyện trùng;
  - tổng dung lượng theo tác giả và toàn hệ thống.
- Service giữ phần kiểm quyền, kiểm dữ liệu vào, và ghép kết quả sang kiểu của hợp đồng. Phần lọc/sắp/phân trang hiện nằm trong service chuyển xuống `mockRepo`, viết lại bằng mảng như bây giờ, để kết quả chế độ giả không đổi.
- Số đếm (`likes`, `followers`, `commentCount`, `views`) cập nhật nguyên tử trong repo (`UPDATE … SET x = x + 1`), không đọc lên rồi ghi lại như service đang làm.
- Thao tác ghi nhiều bảng (đăng chương rồi cập nhật truyện và tạo thông báo, xóa truyện, gộp truyện, gắn/bỏ audio) là một hàm repo chạy trong một transaction.
- `pgRepo` tách theo miền (`src/server/db/repo/{stories,chapters,comments,library,users,usage,notifications}.ts`) để mỗi file dưới khoảng 500 dòng.
- Bước đổi interface là một commit `refactor` riêng, chỉ chạm chế độ giả, và mọi test hiện có (unit + e2e) phải xanh mà không sửa test.

### 6.3. Database

- Postgres chuẩn, Drizzle ORM, driver `pg` (node-postgres). Migration do `drizzle-kit` sinh ra, commit trong `drizzle/`. Lệnh: `pnpm db:generate`, `pnpm db:migrate`.
- Schema dưới đây là phác thảo; builder chỉnh chi tiết kiểu và index.

| Bảng | Cột chính |
|---|---|
| `user`, `session`, `account`, `verification` | Bảng của Better Auth. `user` thêm `role` (`reader` mặc định, người dùng không tự đặt được), `image_quota_bytes`, `audio_quota_bytes` (null = mặc định trong `src/lib/admin.ts`) |
| `genres` | `slug` (khóa), `name`, thứ tự. 13 thể loại là dữ liệu thật, nạp bằng migration |
| `stories` | `id` uuid, `slug` duy nhất, `title`, `title_norm`, `type`, `status`, `owner_id` (null khi chủ bị xóa), `author_id`, `author_name`, `author_norm`, `translated`, `editor_pick`, `summary`, `description`, `cover_key`, `banner_key`, `chapter_count` (số chương đã đăng lớn nhất, như service hiện tại), `views`, `rating`, `rating_count` (trung bình và số review, gộp lại từ `reviews` mỗi lần ghi review; thêm 2026-12-13), `followers`, `comment_count`, `has_audio`, `created_at`, `updated_at` |
| `story_genres` | `story_id`, `genre_slug` |
| `story_daily_views` | (`story_id`, `day` date giờ Việt Nam), `views`; cascade theo truyện, giữ 35 ngày. Thêm 2026-12-13, spec `2026-12-13-xep-hang-design.md` |
| `chapters` | `id` uuid, `story_id`, `n` (duy nhất trong truyện), `title`, `title_norm`, `status`, `paragraphs` (`text[]`, chỉ truyện chữ), `updated_at`, `published_at` |
| `chapter_pages` | `chapter_id`, thứ tự, `key`, `width`, `height` |
| `chapter_audio` | `chapter_id` (khóa), `key`, `duration_sec`, `size_bytes`, `narrator` |
| `uploads` | `key` (khóa), `owner_id`, `kind`, `size_bytes`, `status` (`pending`/`attached`/`orphaned`), `created_at` |
| `comments`, `comment_likes`, `comment_reports` | như `CommentRow`, `ReportRow` hiện có; `comment_likes` khóa (`comment_id`, `user_id`) |
| `reviews`, `review_reports` | `reviews`: `id`, `story_id`, `user_id`, `stars` (1–5), `body` (`''` khi không nhận xét), `created_at`, `updated_at`; duy nhất (`story_id`, `user_id`). `review_reports` như `comment_reports`. Thêm 2026-12-13, spec `2026-12-13-danh-gia-review-design.md` |
| `follows` | (`user_id`, `story_id`), `created_at` |
| `reading_progress` | (`user_id`, `story_id`), `read_n`, `listen_n`, `listen_position_sec`, `last_read_at` |
| `notifications` | `id`, `user_id`, `kind`, `text`, `href`, `read`, `created_at` |
| `rate_limits` | `key`, `window_start`, `count` |

- **Tìm không dấu:** lưu thêm cột chuẩn hóa (`title_norm`, `author_norm`) tính bằng chính hàm `norm()` trong `src/lib/text.ts`, đánh index GIN `pg_trgm`, truy vấn bằng `LIKE '%' || norm(q) || '%'`. Lý do: kết quả giống hệt chế độ giả và index được. Không cần `unaccent`. Đây là lựa chọn của builder, thay cho "`unaccent` + `pg_trgm`" trong spec chính mục 5.
- URL trả cho giao diện (`coverUrl`, `pages[].url`, `ChapterAudio.url`) ghép từ `MEDIA_BASE_URL` + khóa, chỉ trong `pgRepo`. Truyện chưa có bìa dùng một ảnh mặc định trong `public/` (không nằm trong `public/mock/`).
- **Khóa hay URL:** kiểu đọc công khai (`StorySummary`, `Chapter`, `ChapterAudio`) trả URL. Kiểu sửa của tác giả (`StoryInput.coverKey`, `ChapterInput.pageKeys`) trả và nhận **khóa**, đúng như hợp đồng. Khi `MOCK=0`, `GET /author/stories/{id}` và `GET /author/chapters/{id}` trả khóa, không trả URL. So sánh khóa cũ và mới là cách nhận ra tệp nào giữ nguyên, tệp nào mới gắn, tệp nào bị bỏ. Chế độ giả giữ hành vi hiện tại (trả đường dẫn `/mock/...`). Giao diện hiện lấy khóa làm `src` xem trước; sửa chỗ đó thuộc giai đoạn tích hợp (mục 8), không cần đổi hợp đồng.
- `author_id` tạo như bây giờ (`authorRefOf(tên)`), để lọc theo tác giả giữ nguyên hành vi.

### 6.4. Đăng nhập và phân quyền

- Better Auth cấu hình ở `src/server/auth.ts`, route `src/app/api/auth/[...all]/route.ts`. Đăng nhập email + mật khẩu, đặt lại mật khẩu qua email, Google (chỉ bật khi có biến môi trường). Chưa bắt xác nhận email ở giai đoạn này.
- **Nối tài khoản Google:** vì chưa bắt xác nhận email, ai cũng có thể đăng ký trước bằng email của người khác. Nếu nối Google vào tài khoản đó, người đăng ký trước vẫn giữ được quyền vào tài khoản của chủ email thật (chiếm tài khoản trước). Quy tắc: đăng nhập Google chỉ tự nối vào tài khoản có sẵn khi email của tài khoản đó **đã xác nhận**. Chưa xác nhận thì từ chối, kèm lời nhắn bảo dùng "Quên mật khẩu". Đặt lại mật khẩu qua liên kết gửi tới email được tính là đã xác nhận email, nên sau đó nối Google được. Có test cho cả hai nhánh. Builder kiểm lại mặc định nối tài khoản của Better Auth và cấu hình cho đúng quy tắc này.
- `getViewer()` vẫn là chỗ duy nhất đọc phiên: `MOCK=1` đọc cookie `mock_role` như cũ; `MOCK=0` lấy phiên Better Auth, đọc vai trò mới nhất từ bảng `user` mỗi request, để admin đổi vai trò là có hiệu lực ngay. Cookie `mock_role` không có tác dụng gì khi `MOCK=0` (đã đúng như hiện nay).
- Vai trò chỉ đổi qua `PATCH /admin/users/{id}`. Admin đầu tiên tạo bằng lệnh `pnpm admin:grant <email>`.
- Route ghi trong `/api/v1` từ chối request có header `Origin` không thuộc `SITE_URL`. Request không có `Origin` (app di động sau này) vẫn đi qua, dựa vào cookie `SameSite=Lax` và kiểm phiên.
- Gửi email qua một hàm `sendMail()` dùng SMTP (nodemailer). Thiếu `SMTP_URL` thì in nội dung ra log (dev, test). Chọn SMTP để không khóa vào nhà cung cấp; Resend, Brevo, Gmail đều có SMTP. Lưu ý cho lúc deploy ở mục 8.

### 6.5. Lưu trữ và upload

Luồng thật thay cho `uploadUrl` giả:

0. **Ai trả hạn mức:** `uploads.owner_id` là người bị tính dung lượng. Presign có `storyId` của truyện có chủ: tính cho chủ truyện, kể cả khi admin tải lên thay (dung lượng thuộc về truyện). Presign không có `storyId` (bìa của truyện sắp tạo) hoặc truyện không có chủ: tính cho người đang tải lên. Hạn mức kiểm theo đúng người bị tính.
1. `POST /uploads/presign`: kiểm quyền tác giả, kiểm loại/cỡ bằng `validateUpload` như hiện tại, kiểm hệ thống có đang chặn loại đó không, kiểm hạn mức (đã dùng + các upload `pending` của người bị tính). Sau đó ghi một dòng `uploads` trạng thái `pending` với cỡ khai báo, và trả presigned PUT URL hết hạn sau 15 phút. URL ký kèm `Content-Type` và `Content-Length`. Nếu kho không ép `Content-Length` đã ký (builder kiểm với R2), bước 3 vẫn chặn được nhờ đọc cỡ thật.
2. Trình duyệt PUT thẳng lên kho (giai đoạn tích hợp mới làm phía giao diện).
3. Khi lưu truyện (`coverKey`), chương (`pageKeys`) hoặc audio (`key`), với mỗi khóa **mới** so với bản đang lưu: server kiểm khóa có trong `uploads`, đúng loại, chưa gắn vào chỗ khác, và `owner_id` khớp người bị tính theo bước 0 (chủ truyện; truyện không có chủ thì người đang sửa). Sau đó gọi `HEAD` lấy cỡ thật; cỡ thật vượt giới hạn loại tệp hoặc vượt hạn mức thì từ chối (413) và tệp thành `orphaned`. Hợp lệ thì ghi cỡ thật và chuyển `attached`. Trang truyện tranh: đọc vài chục byte đầu tệp WebP để lấy `width`, `height`. Khóa lạ, của người khác hoặc chưa tải lên: 400 `VALIDATION_ERROR`. Khóa giữ nguyên thì không kiểm lại.
4. Tệp bị thay hoặc bỏ (đổi bìa, sửa danh sách trang, xóa audio, xóa truyện) chuyển `orphaned` ngay trong transaction ghi dữ liệu; dung lượng trả lại hạn mức ngay.
5. Dọn dẹp: route `GET /api/cron/cleanup` (Vercel Cron gọi bằng GET, kèm `Authorization: Bearer <CRON_SECRET>`; sai thì 401) xóa trên kho các tệp `orphaned` và các tệp `pending` quá 24 giờ, rồi xóa dòng. Lịch chạy mỗi ngày một lần, khai báo trong `vercel.json` (gói Hobby cho phép cron hằng ngày).

- `src/server/storage.ts` dùng `@aws-sdk/client-s3` và `@aws-sdk/s3-request-presigner`, chỉ nói chuẩn S3, không có gì riêng của R2.
- Khóa giữ định dạng hiện có trong `UPLOAD_KEY` (`cover/<uuid>.webp`, `page/<uuid>.webp`, `audio/<uuid>.mp3`). Dạng `/mock/...` chỉ hợp lệ khi `MOCK=1`.

### 6.6. Hạn mức, bộ đếm, chặn upload

- Dung lượng tác giả = tổng `size_bytes` của `uploads` không phải `orphaned` của người đó, tách ảnh (`cover`, `page`) và audio. Thay ước lượng cố định trong `src/server/services/usage.ts` khi `MOCK=0`.
- `StorageUsage`:
  - `r2.imageBytes`, `r2.audioBytes`: tổng từ `uploads`; giới hạn 10 GB.
  - `db.usedBytes`: `pg_database_size(current_database())`; giới hạn 0,5 GB.
  - `workerRequestsToday`: lấy từ Cloudflare GraphQL Analytics API khi có `CF_ACCOUNT_ID` + `CF_API_TOKEN`, cache 5 phút; không có thì `used: 0`. Giới hạn 100.000.
  - `blocked`: chặn cả ba loại upload khi R2 hoặc số request Worker chạm **90%** giới hạn (spec mục 5a). Hàm `blockedKinds` hiện chặn ở 100%; sửa bằng cách truyền ngưỡng 90%.
- Database chạm 90%: tạo chương mới và sửa nội dung chương trả 503 `UPLOAD_BLOCKED`, vì chữ của chương nằm trong DB. Kiểu `blocked` của hợp đồng không đổi.
- Báo admin: khi lần dọn dẹp hằng ngày thấy một ngưỡng 90% vừa bị vượt, tạo thông báo `system` cho mọi admin (mỗi lần vượt một thông báo, không lặp mỗi ngày).

### 6.7. Route còn thiếu

Hợp đồng có 12 endpoint đánh dấu "Chỉ hàm", tức giao diện gọi service trực tiếp. Backend phải mở route cho app P3, dùng lại service có sẵn:

`GET /home`, `GET /stories/{slug}`, `GET /stories/{slug}/related`, `GET /stories/{slug}/chapters/{n}/audio`, `GET /genres`, `GET /me/library`, `GET /me/notifications`, `GET /author/dashboard`, `GET /author/stories/{id}/chapters`, `GET /admin/overview`, `GET /admin/users`, `GET /admin/duplicates`.

Các route này chạy được cả ở `MOCK=1` (cùng service), nên test bằng route như các route hiện có.

### 6.8. Bình luận, thông báo, lượt xem, giới hạn tốc độ, gộp truyện

- **Thông báo:** đăng chương tạo `new_chapter` cho mọi người theo dõi truyện, bằng một câu `INSERT … SELECT` trong transaction đăng chương. Trả lời bình luận tạo `reply` cho tác giả bình luận gốc, trừ khi tự trả lời mình. Chữ thông báo là tiếng Việt, `href` trỏ tới chương hoặc trang bình luận. `GET /me/notifications` trả `Paginated<Notification>` theo hợp đồng.
- **Lượt xem:** mỗi lần service trả nội dung một chương, `views` của truyện tăng 1. Chấp nhận đếm cả bot và lần tải trước; lọc trùng để P1. Từ 2026-12-13 cùng câu SQL đó cộng 1 vào dòng `story_daily_views` của hôm nay (giờ Việt Nam) cho bảng xếp hạng ngày/tuần/tháng; `cron/cleanup` xóa dòng cũ hơn 35 ngày.
- **Giới hạn tốc độ (429 `RATE_LIMITED`):** cửa sổ cố định lưu trong bảng `rate_limits`, theo người dùng. Áp cho gửi bình luận, báo cáo, presign. Ngưỡng là lựa chọn của builder, ghi thành hằng số. Endpoint đăng nhập dùng giới hạn có sẵn của Better Auth, lưu trong DB (instance serverless không chia sẻ bộ nhớ).
- **Gộp truyện** (`POST /admin/stories/{id}/merge`), thay `shortcut:` hiện có: chuyển người theo dõi sang truyện đích (bỏ trùng, cập nhật `followers`), chuyển bình luận sang truyện đích (bình luận gắn chương lớn hơn số chương của truyện đích thì bỏ gắn chương), bỏ tiến độ đọc của truyện nguồn, rồi xóa truyện nguồn. Tất cả trong một transaction.
- **Xóa truyện:** xóa dòng (cascade) và chuyển mọi tệp của truyện sang `orphaned`.

### 6.9. Worker phục vụ media

- Code ở `workers/media/` (TypeScript, `wrangler.toml`), deploy riêng bằng `wrangler`, không nằm trong build Next.
- `GET /<key>`: đọc R2 qua binding, hỗ trợ header `Range` (trả 206), `ETag`, `Content-Type` theo đuôi tệp. Khóa là uuid nên tệp không bao giờ đổi nội dung: `Cache-Control: public, max-age=31536000, immutable`.
- Chỉ phục vụ khóa đúng định dạng `UPLOAD_KEY`; còn lại 404. Không có ghi, không có liệt kê.
- Có test cho xử lý `Range`, 404 và header cache.

### 6.10. Môi trường dev, CI, vận hành

- `docker-compose.yml` chạy Postgres (bản 17) và một kho S3 tương thích cho dev và test. MinIO không còn image miễn phí; builder chọn bản còn bảo trì (ví dụ RustFS, SeaweedFS hoặc image MinIO của Chainguard), ghim phiên bản, và ghi lý do chọn.
- Seed (`pnpm db:seed`): nạp đúng bộ dữ liệu giả hiện có (72 truyện, chương, bình luận, người dùng, theo dõi, tiến độ) vào Postgres, và tạo tài khoản dev có mật khẩu cho các vai trò reader, author, admin. Ảnh/audio giả là SVG và WAV, trong khi khóa phải là `.webp`/`.mp3`, nên seed chuyển định dạng (hoặc sinh tệp mẫu đúng định dạng) rồi đưa lên kho S3 và ghi vào `uploads` như tệp đã gắn; builder chọn công cụ. Truyện seed không có chủ (`ownerId: null`) giữ nguyên như dữ liệu giả. Seed chỉ chạy khi `DATABASE_URL` trỏ tới máy cục bộ, trừ khi có cờ ép rõ ràng. Dữ liệu giả không bao giờ được nạp vào DB deploy.
- CI thêm một job chạy `docker compose up` rồi `pnpm db:migrate`, `pnpm test:db`. Job cũ giữ nguyên.
- **Sentry:** `@sentry/nextjs`, chỉ bật khi có `SENTRY_DSN`.
- **Docker** (spec Giai đoạn 0 bước 8): `output: 'standalone'`, `Dockerfile` nhiều tầng, `docker-compose.prod.yml` (app + Postgres) để sẵn cho P2. Không cần chạy thật trên VPS.
- **Sao lưu:** workflow GitHub Actions chạy hằng đêm, `pg_dump` nén rồi đưa lên kho S3 dưới `backups/`, giữ 7 bản. Workflow chỉ chạy khi có secret, nên giai đoạn này chưa chạy thật. Tệp sao lưu không tính vào hạn mức tác giả nhưng tính vào tổng R2.

### 6.11. Kiểm thử

- `pnpm test` (jsdom, không cần Docker) giữ như cũ, chạy trên `mockRepo`.
- Bộ **test hợp đồng repo**: cùng một bộ ca kiểm cho mọi hàm `Repo`, chạy với `mockRepo` trong `pnpm test` và với `pgRepo` trong `pnpm test:db`. Đây là chỗ bảo đảm hai bản cho kết quả giống nhau.
- `pnpm test:db` (môi trường node, cần Docker): bộ hợp đồng repo trên Postgres, và test route với `MOCK=0` cho đăng ký/đăng nhập/quên mật khẩu, presign + gắn tệp + hạn mức + chặn 90%, đăng chương + thông báo, gộp/xóa truyện, giới hạn tốc độ, dọn dẹp. Mỗi file test dùng dữ liệu riêng, không phụ thuộc thứ tự.
- e2e (Playwright) không đổi, vẫn chạy `MOCK=1`.
- Cổng kiểm trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build && pnpm e2e`.

## 7. Thứ tự làm

Mỗi mục là một nhiệm vụ, ít nhất một commit. Kế hoạch chi tiết chia nhỏ tiếp.

1. Hạ tầng: Docker Compose, `env.ts`, Drizzle, schema, migration đầu (kèm `pg_trgm`, thể loại), `pnpm test:db`, job CI.
2. Đổi interface `Repo` sang dạng truy vấn, chỉ chạm chế độ giả (`refactor`), kèm bộ test hợp đồng repo cho `mockRepo`.
3. `pgRepo` phần đọc, seed, bộ test hợp đồng chạy trên Postgres.
4. `pgRepo` phần ghi: transaction, số đếm nguyên tử, xóa/gộp truyện thật.
5. Better Auth, `getViewer` khi `MOCK=0`, `pnpm admin:grant`, `sendMail`, kiểm `Origin`.
6. Lưu trữ: presign S3, bảng `uploads`, kiểm và gắn tệp, đọc kích thước WebP, dọn dẹp.
7. Hạn mức và bộ đếm thật, chặn ở 90% (R2, Worker, DB), thông báo admin.
8. 12 route còn thiếu.
9. Thông báo, lượt xem, giới hạn tốc độ.
10. Worker media.
11. Sentry, Docker, sao lưu, `.env.example`, README, danh sách việc cho giai đoạn tích hợp.

## 8. Để lại cho giai đoạn tích hợp

**Việc của builder lúc tích hợp**
- Form đăng nhập, đăng ký, quên mật khẩu, đặt lại mật khẩu, đăng xuất gọi Better Auth; nút Google.
- Đăng nhập Google vào email đã có tài khoản mật khẩu chưa xác nhận: Better Auth tự chặn trước hook của mình và chuyển về với `error=account_not_linked`. Trang đăng nhập đổi mã này thành `LINK_BLOCKED_MESSAGE` (`src/server/auth-policy.ts`).
- Form quên mật khẩu gửi `redirectTo` (trang đặt lại mật khẩu). Thiếu nó thì liên kết trong mail có `callbackURL` rỗng và Better Auth trả `INVALID_TOKEN`.
- Nén WebP/MP3 trên trình duyệt (đang là `shortcut:`), tải tệp thật bằng presigned URL.
- Ẩn khối đổi vai trò khi `MOCK=0`.
- Form truyện và chương xem trước ảnh bằng URL ghép từ khóa (`NEXT_PUBLIC_MEDIA_BASE_URL` + khóa), không dùng khóa làm `src` như bây giờ (mục 6.3).
- Chạy e2e với `MOCK=0` trên DB đã seed.

**Việc của chủ dự án lúc deploy**
- Tạo Neon (lấy chuỗi kết nối pooled), Cloudflare R2 (bucket, CORS cho PUT từ `SITE_URL`, khóa API S3), deploy Worker, API token đọc analytics, Google OAuth client, Sentry.
- **Email:** Resend gói miễn phí chỉ gửi tới email của chính chủ tài khoản nếu chưa xác minh tên miền, mà P0–P1 chưa có tên miền. Cần chọn một dịch vụ SMTP gửi được không cần tên miền (ví dụ Brevo với địa chỉ gửi đã xác minh, hoặc Gmail với mật khẩu ứng dụng), hoặc mua tên miền sớm. Code không phải đổi vì dùng SMTP.
- Kiểm lại giới hạn gói miễn phí của Neon trên trang giá trước khi đăng ký.

**Chỗ hợp đồng API còn thiếu (không làm ở giai đoạn này)**
- Không có endpoint đặt "BTV đề cử" (`editorPick`) hay ảnh banner trang chủ; giai đoạn này chỉ chỉnh được bằng SQL. (Chấm điểm có endpoint từ 2026-12-13: `PUT /me/reviews/{slug}`.)

## 9. Để builder tự quyết

Tên hàm và chữ ký chi tiết của `Repo` mới, kiểu cột và index, ngưỡng giới hạn tốc độ, cách cô lập dữ liệu giữa các file test, kho S3 chạy ở máy dev, cấu trúc code của Worker.

**Lựa chọn builder đã tự quyết (chủ dự án kiểm lại)**
- Tìm không dấu bằng cột chuẩn hóa tính bằng `norm()` + `pg_trgm`, không dùng `unaccent`.
- Email qua SMTP (nodemailer) thay vì SDK của Resend.
- Chưa bắt xác nhận email khi đăng ký.
- DB chạm 90% thì chặn tạo và sửa nội dung chương.
- Mỗi lần đọc chương tăng `views` 1, chưa lọc trùng.
- Gộp truyện: chuyển người theo dõi và bình luận, bỏ tiến độ đọc của truyện nguồn.
- Dọn tệp mồ côi bằng cron hằng ngày, không xóa ngay lúc ghi.
- Driver `pg` (node-postgres), dùng được với Neon pooled, Docker và VPS.
- Endpoint sửa của tác giả trả khóa, không trả URL (theo hợp đồng); giao diện tự ghép URL xem trước lúc tích hợp.
- Dung lượng tính cho chủ truyện, kể cả khi admin tải lên thay; truyện không có chủ thì tính cho người tải lên.
- Google chỉ tự nối vào tài khoản đã xác nhận email; chưa xác nhận thì từ chối và hướng dẫn dùng "Quên mật khẩu".
- Xếp hạng (2026-12-13): "hôm nay" tính ở Node (UTC+7) rồi truyền xuống repo, không dùng `now()` của Postgres, để mock và Postgres cùng một quy tắc; gộp truyện cộng lượt theo ngày của nguồn vào đích, `views` tổng của đích không đổi.
- Đánh giá (2026-12-13): "tác giả của truyện" là `owner_id`; trung bình tính `sum(stars)::float8 / count(*)`; `PUT /me/reviews/{slug}` 5 lần/60 giây; báo cáo review dùng chung hạn mức với báo cáo bình luận; người dùng bị xóa thì review mất theo nhưng số sao truyện chỉ tính lại ở lần ghi review sau; gộp truyện bỏ review của truyện nguồn.
