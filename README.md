# Truyện Ơi

Web đọc truyện (Next.js App Router, TypeScript, Tailwind v4, shadcn/ui).

Repo là monorepo pnpm: web và API nằm trong `apps/web`, app Android/iOS (Expo) trong `apps/mobile`, kiểu, schema zod, client và luật thuần dùng chung nằm trong `packages/api`. Mọi lệnh dưới đây chạy ở gốc repo, trừ khi ghi khác.

`contracts/*.json` là mẫu phản hồi đã phát hành cho app di động: chỉ thêm trường, không sửa hay bỏ trường cũ. `pnpm --filter @truyenoi/web contracts:write` chỉ tạo tệp chưa có; thêm trường vào mẫu cũ thì sửa tay.

## Chạy thử

```bash
pnpm i
node apps/web/scripts/gen-mock-audio.mjs   # tạo apps/web/public/mock/audio/sample.wav cho trang nghe
pnpm dev
```

### Biến môi trường

- `MOCK=1`: máy chủ dùng dữ liệu giả trong `apps/web/src/server/mock/` (chưa có backend thật). Chế độ này cũng bật khối đổi vai trò và đăng nhập giả, và cookie `mock_role` chỉ có tác dụng khi chế độ này bật. Không đặt biến thì mặc định là bật.
- `SITE_URL`: địa chỉ gốc của site, dùng cho canonical, `baseURL` của Better Auth và kiểm `Origin` của request ghi. Bản deploy đặt `https://<tên>.vercel.app`; nếu bỏ trống thì dùng `http://localhost:3000`.

### Đổi vai trò giả

Cookie `mock_role` nhận `reader`, `author` hoặc `admin`. Cách đổi: vào `/toi`, khối "Đổi vai trò (chỉ bản dữ liệu giả)", hoặc dùng đăng nhập giả ở `/dang-nhap`. Không có cookie nghĩa là khách, và khách chỉ mở được màn đăng nhập (xem dưới).

### Danh sách đường dẫn để duyệt

Web đóng với khách: `apps/web/src/proxy.ts` chuyển mọi trang khác (trừ trang thông tin `/thong-tin/*`) sang `/dang-nhap?next=…`, layout kiểm lại phiên thật. `/api/v1` không đổi (đọc công khai vẫn công khai cho app di động).

| Đường dẫn | Màn | Vai trò cần |
| --- | --- | --- |
| `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/dat-lai-mat-khau` | Tài khoản (không header, menu, footer) | khách |
| `/` | Trang chủ | reader trở lên |
| `/kham-pha` (thêm `?list=hot`, `done`, `comic`, `audio`...) | Khám phá, bộ lọc, lưới/danh sách | reader trở lên |
| `/truyen/kiem-tam-van-dao` | Trang truyện | reader trở lên |
| `/truyen/kiem-tam-van-dao/binh-luan` | Bình luận | reader trở lên |
| `/truyen/kiem-tam-van-dao/chuong/1` | Đọc chữ | reader trở lên |
| `/truyen/hai-tac-bien-suong/chuong/1` (truyện tranh) | Đọc tranh | reader trở lên |
| `/truyen/kiem-tam-van-dao/nghe/305` | Nghe audio (chương có audio) | reader trở lên |
| `/tu-truyen` | Tủ truyện (web: lọc + danh sách; app: 2 tab) | reader trở lên |
| `/toi` | Tôi, giao diện; khối đổi vai trò ở bản dữ liệu giả | reader trở lên |
| `/thong-bao` | Thông báo | reader trở lên |
| `/tac-gia` và các trang con (`/tac-gia/truyen/moi`, `/tac-gia/truyen/kiem-tam-id`, `/tac-gia/truyen/kiem-tam-id/sua`, `/tac-gia/truyen/kiem-tam-id/chuong/moi`, `/tac-gia/chuong/kiem-tam-id:1/sua`; id truyện là `<slug rút gọn>-id`, id chương là `<id truyện>:<số chương>`) | Khu tác giả | author |
| `/quan-tri` | Quản trị | admin |
| `/thong-tin/huong-dan` (và `cau-hoi`, `lien-he`, `dieu-khoan`, `bao-mat`, `ban-quyen`, `quy-dinh`) | Trang thông tin ở footer, trang pháp lý là bản nháp | khách |
| `/robots.txt` | Chặn mọi trang | khách |

SEO: không còn, vì mọi trang cần đăng nhập. `robots.txt` chặn hết, không có sitemap; các trang cá nhân, tác giả, quản trị và đăng nhập vẫn có `noindex`.

### Lưu ý khi chạy thật

- Giới hạn tốc độ (bình luận, đọc chương 60/phút và 600/giờ mỗi tài khoản, khách 120 GET `/api/v1` mỗi phút mỗi IP) chỉ chạy khi `MOCK=0`; dữ liệu giả không bao giờ chặn.
- Vercel: dữ liệu giả nằm trong bộ nhớ của từng instance serverless và mất khi cold start, nên theo dõi, bình luận và thay đổi ở trang quản trị có thể không giữ lại, hoặc khác nhau giữa các lần tải. Giới hạn body 4,5 MB của Vercel chặn tải lên audio giả lớn hơn mức đó.
- Cookie `mock_role` có cờ `secure` khi `NODE_ENV=production`, nên trình duyệt bỏ nó qua HTTP thường. Ví dụ `pnpm start` rồi mở từ điện thoại qua `http://<IP máy>:3000` sẽ không đổi được vai trò. Dùng `pnpm dev` hoặc HTTPS (như bản Vercel). Cố ý không nới cờ này ở production.

## App di động

App cần server chạy với `MOCK=0` (mục "Backend (MOCK=0)" bên dưới): ở chế độ dữ liệu giả, API đăng nhập trả 404 nên app không vào được. Khi server đã chạy và máy Android đã nối:

```bash
adb reverse tcp:3000 tcp:3000            # để app gọi được web và API trên máy tính
adb reverse tcp:9000 tcp:9000            # ảnh và audio
pnpm --filter @truyenoi/mobile android   # build, cài và mở app
```

Cần cài gì trước, địa chỉ server, cách kiểm tra và những chỗ app cố ý khác web: xem `apps/mobile/README.md`.

## Lệnh

- `pnpm dev`: chạy dev tại http://localhost:3000
- `pnpm build`: build production của web
- `pnpm lint`: ESLint
- `pnpm typecheck`: kiểm tra kiểu TypeScript
- `pnpm test`: test đơn vị của web và `packages/api` (Vitest) và của app (Jest)
- `pnpm e2e`: test e2e của web (Playwright). Lệnh tự `pnpm build` rồi chạy server production ở cổng 3100 với `SITE_URL=http://localhost:3000`, nên không đụng `pnpm dev` đang chạy. Nếu đặt `CI=1` thì bước build bị bỏ qua và chỉ chạy `pnpm start`, nên phải `pnpm build` trước. Lần đầu cần `pnpm --filter @truyenoi/web exec playwright install chromium`.
- Git hook trong `.githooks/` tự bật khi `pnpm install`. Lúc commit: lint các file đã stage, typecheck nếu có file TS (khoảng 20 giây), và kiểm tiêu đề theo Conventional Commits.

## Chênh lệch với bản mẫu

So bằng ảnh chụp Playwright ở 390px và 1280px, sáng và tối, cả 3 màu nhấn (Chàm, Xanh ngọc, Cam đất) ở Trang chủ và Trang truyện, với `docs/prototype/ban-mau-truyen.html`. Bố cục, màu và chữ khớp ở các màn chính. Còn lại:

- Logo: bản thật là biểu tượng sách cùng chữ "truyện ơi", bản mẫu là chữ "truyen." (theo tên thương hiệu đã chốt trong spec).
- Trang chủ bản app: bản thật có lời chào "Xin chào, <tên>" ở thanh trên và carousel không hiện chấm trang; bản mẫu hiện chấm trang trên banner.
- Số liệu giả: Quản trị và một số số đếm lấy từ dữ liệu giả của bản thật, khác con số cứng của bản mẫu (ví dụ 72 truyện, 11 người dùng, dung lượng 7,27 GB); bản mẫu có thêm dòng cảnh báo Database vượt 90%.
- Khám phá bản web: dòng truyện bản mẫu có biểu tượng loại ở đầu dòng meta và chữ "Cập nhật ... trước"; bản thật ghi thời gian ở dòng cuối theo tác giả.
- Tôi: bản mẫu chọn sẵn chế độ Sáng, bản thật mặc định "Theo hệ thống"; bản thật có thêm khối "Đổi vai trò (chỉ bản dữ liệu giả)".
- Bản mẫu có thanh công cụ riêng (chọn thiết bị, đăng nhập/khách, chế độ) mà bản thật không có, vì đó là công cụ của bản mẫu.
- Đọc chữ: nền giấy và chữ khớp; gợi ý "Chạm 2 lần để mở menu" nằm đè lên đoạn văn ở cả hai bản.
- Trang nghe `/nghe/1` trả 404 vì chương 1 của truyện này không có audio (đúng dữ liệu giả, chương có audio như 305).

Chưa so được từng điểm ảnh: ảnh chụp bản mẫu bị cắt bởi khung thiết bị và thanh công cụ của nó. Chưa phát hiện lỗi rõ ràng cần sửa.

## Backend (MOCK=0)

Cần Docker Desktop đang chạy. Postgres ở cổng 5434, kho S3 (RustFS) ở cổng 9000, cả hai chỉ mở trên máy này. Container tạo trước ngày 2026-12-26 vẫn mở cổng cho cả mạng, tới khi chạy lại `docker compose up -d` (dữ liệu giữ nguyên).

```bash
cp apps/web/.env.example apps/web/.env   # điền BETTER_AUTH_SECRET (>= 32 ký tự) và CRON_SECRET; các giá trị dev khác đã đúng sẵn
docker compose up -d --wait       # Postgres 17 + RustFS
pnpm db:migrate
pnpm db:seed                      # nạp dữ liệu giả, tạo bucket và đưa ảnh/audio mẫu lên S3 (thêm --no-assets để bỏ qua tệp)
MOCK=0 pnpm dev
```

- Nếu đã có `apps/web/.env.local` thì xóa hoặc sửa nó: Next ưu tiên tệp này hơn `.env`, kể cả dòng để trống.
- Tài khoản dev, mật khẩu chung `matkhau-dev`: `minhan@example.com` (tác giả), `nguoikhac@example.com` (tác giả), admin của dữ liệu giả `thu-ha@example.com` và độc giả `kiem-khach@example.com`. Chỉ có khi seed DB cục bộ: seed DB ở xa (`--force`) không đặt mật khẩu cho ai, người dùng seed đăng nhập qua "Quên mật khẩu".
- `pnpm test:db`: test chạm Postgres và S3 thật, cần `docker compose up -d --wait` trước. Test dùng database `truyen_test` và bucket `truyen-test`, không đụng dữ liệu dev. Kho S3 ở cổng khác thì đặt `TEST_S3_ENDPOINT`, ví dụ `TEST_S3_ENDPOINT=http://localhost:9010 pnpm test:db`. Kho đó phải nhận khóa `truyen` / `truyen-secret`, vì `apps/web/vitest.db.config.ts` ghi cố định hai giá trị này. Bạn phải tự chạy nó: `docker-compose.yml` cố định cổng 9000 cho kho S3, nên khi cổng này bận thì `docker compose up` báo lỗi chứ không mở kho ở cổng khác (chạy riêng Postgres bằng `docker compose up -d --wait postgres`). Postgres ở chỗ khác thì đặt `TEST_DATABASE_URL`.
- e2e trên backend thật: `pnpm db:seed && MOCK=0 pnpm e2e` (Git Bash). Seed lại trước mỗi lần chạy vì test ghi vào DB dev. Playwright dùng lại server có sẵn ở cổng 3100, nên đừng để server chế độ giả nào chạy ở đó. `apps/web/tests/e2e/global-setup.ts` đăng nhập độc giả, tác giả, admin ở trên rồi chờ 10 giây vì Better Auth chỉ cho 3 lần đăng nhập mỗi 10 giây.
- `pnpm admin:grant <email>`: cho một người dùng đã đăng ký quyền admin trên DB thật (đọc `apps/web/.env`).
- Seed từ chối DB ở xa nếu thiếu `--force`, và không bao giờ đưa tệp lên S3 ở xa (dùng `--no-assets`).
- Dev: `ensureBucket()` cho đọc công khai `cover/`, `page/`, `audio/` của bucket, nên `MEDIA_BASE_URL=http://localhost:9000/truyen` xem được ảnh trong trình duyệt; `backups/` vẫn riêng. Nó cũng đặt CORS cho trình duyệt PUT lên URL presign từ `SITE_URL` và từ server e2e `http://localhost:3100`.
- Docker image: `docker build -t truyen -f apps/web/Dockerfile .` (dùng `BUILD_STANDALONE=1`). `docker-compose.prod.yml` chạy app + Postgres + một lần `pnpm db:migrate`; mặc định `MOCK=1`, đặt `APP_PORT` nếu cổng 3000 bận.
  - Bật: `docker compose -f docker-compose.prod.yml up -d --wait`. Tắt: `docker compose -f docker-compose.prod.yml down` (không thêm `-v`: `-v` xóa volume chứa dữ liệu Postgres).
  - Chạy thật thì tạo `.env` ở gốc repo với `MOCK=0`, `POSTGRES_PASSWORD` (chỉ chữ và số, vì nó nằm trong chuỗi kết nối) và các biến `SITE_URL`, `BETTER_AUTH_SECRET`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `MEDIA_BASE_URL`, `CRON_SECRET`. Quên `MOCK=0` thì bản đó chạy dữ liệu giả mà không báo lỗi. Biến tùy chọn: phần `environment` của tệp compose, ý nghĩa ở bảng cuối tệp này.
  - Compose tự đọc `.env` ở gốc repo để điền biến (tệp này tách khỏi `apps/web/.env` mà web đọc); `COMPOSE_PROJECT_NAME` trong shell hoặc `.env` ghi đè `name: truyen-prod`, nên đừng đặt nó trùng tên stack dev (`truyenoi`).
  - Việc dọn hằng ngày phải tự đặt lịch: Vercel tự gọi nó (`apps/web/vercel.json`), còn bản chạy bằng Docker thì không có ai gọi. Thiếu nó thì thông báo cũ, tệp không dùng, phiên và địa chỉ nhận thông báo nằm lại mãi (trái với trang chính sách bảo mật), và email tóm tắt không được gửi. Mỗi ngày một lần, gọi `GET /api/cron/cleanup` với header `Authorization: Bearer <CRON_SECRET>` (sai khóa thì trả 401). Ví dụ một dòng crontab trên máy chủ, đổi cổng nếu đã đặt `APP_PORT`, và viết `%` trong khóa thành `\%`:
    `0 2 * * * curl -fsS -o /dev/null -H 'Authorization: Bearer <CRON_SECRET>' http://localhost:3000/api/cron/cleanup`
- Sao lưu: `.github/workflows/backup.yml` chạy 20:00 UTC mỗi đêm, chỉ khi có secret `BACKUP_DATABASE_URL`.

## Việc của giai đoạn tích hợp

Các việc ở spec backend (`docs/superpowers/specs/2026-12-11-truyen-backend-design.md`, mục 8) đã làm xong.

Ghi thêm từ review cuối giai đoạn backend:

- Thông báo của truyện đã xóa hoặc đã gộp dẫn tới trang 404; xử lý cùng endpoint đánh dấu đã đọc (hợp đồng còn thiếu).

## Việc khi bắt đầu app di động (P3)

Học từ UniWork và Thi360 (hai repo có web và app dùng chung một backend):

- Monorepo pnpm, backend vẫn nằm trong app Next: `apps/web` (gồm cả API, đã chuyển); `packages/api` giữ kiểu, schema zod, client và luật thuần (đã tách); `apps/mobile` là app Expo (đã có các màn của người đọc). Web và app import cùng một hợp đồng, nên đổi một chỗ thì TypeScript báo lỗi ở cả hai.
- JSON mẫu cho hợp đồng: thư mục `contracts/` chứa phản hồi mẫu của từng endpoint app dùng. Test backend kiểm server vẫn trả đúng mẫu, test app kiểm app đọc được mẫu (như `contracts/mobile` của Thi360).
- Client của app chịu được phản hồi lệch schema: ghi log và dùng giá trị dự phòng cho phần lệch, màn hình vẫn hiện (như `parseWithFallback` của UniWork). Client web giữ kiểm chặt vì web luôn deploy cùng server.
- Đăng nhập trên app dùng cookie phiên như web, cả hai gọi chung `/api/v1`. `@better-auth/expo` cất cookie trong `expo-secure-store`, app gửi nó bằng header `Cookie`; không gửi `Authorization: Bearer`, không dùng plugin `bearer`. Lý do (spec `docs/superpowers/specs/2026-12-22-app-di-dong-design.md` mục 5): đăng nhập Google trả phiên dạng cookie, không có header `set-auth-token`; `limitGuestApi` nhận ra người đã đăng nhập nhờ cookie, gửi Bearer thì mọi người dùng app bị tính là khách.
  - Server (đã làm): `createAuth` (`apps/web/src/server/auth.ts`) có plugin `expo()` và tin scheme `truyenoi://`, không tin `exp://` (app dùng bản build riêng, không dùng Expo Go).
  - App: dùng `expoClient` của `@better-auth/expo/client` với scheme `truyenoi`; nó gửi `expo-origin` (app native không có `Origin`). Đăng xuất gọi `/api/auth/sign-out`.
  - Đăng nhập Google qua trình duyệt trên app đang tắt ở server (`disabledPaths` chặn `/api/auth/expo-authorization-proxy`) và vẫn tắt, vì endpoint đó cho phép dụ người dùng đăng nhập vào tài khoản của kẻ tấn công. Thay vào đó app lấy `idToken` từ thư viện của Google và Apple trên máy rồi gửi cho `/api/auth/sign-in/social`; `GET /api/v1/auth-providers` cho app biết máy chủ nhận bên nào.
  - Cookie là phiên Better Auth lưu trong DB, tự gia hạn khi còn dùng: không có cặp access/refresh, gặp 401 thì về màn đăng nhập.
  - App chỉ cất phiên, không cất mật khẩu (Reap app cất cả tên đăng nhập và mật khẩu trong SecureStore; không làm theo). Điền lại mật khẩu để trình quản lý mật khẩu của hệ điều hành lo.

## Việc của chủ dự án lúc deploy

Bản Vercel dữ liệu giả chỉ cần Root Directory `apps/web`, bật "Include source files outside of the Root Directory" (như bước 8), `MOCK=1` và `SITE_URL`. Danh sách dưới là để bật backend thật.

**Mỗi lần phát hành** bản backend thật: chạy migration trên DB production trước, xong mới deploy (Vercel tự deploy khi push thì chạy trước khi push). Trong Git Bash: `DATABASE_URL='<chuỗi Neon trực tiếp>' pnpm db:migrate`. Deploy trước thì code mới đọc bảng chưa có và trả lỗi 500. Migration cần chuỗi trực tiếp (host không có `-pooler`), không phải chuỗi pooled đặt trên Vercel. Docker Compose đã tự chạy đúng thứ tự.

1. **Neon**: tạo project, lấy chuỗi kết nối pooled làm `DATABASE_URL`, và chuỗi kết nối trực tiếp (bỏ chọn "Connection pooling", host không có `-pooler`) cho migration và sao lưu ở bước 9. Kiểm giới hạn gói miễn phí trên trang giá trước khi đăng ký. Chạy `pnpm db:migrate` với `DATABASE_URL` là chuỗi trực tiếp.
2. **Cloudflare R2**: tạo bucket; đặt CORS cho phép `PUT` từ `SITE_URL` với header `content-type` (chữ ký presign gồm Content-Type); tạo khóa API S3. Thêm lifecycle rule cho tiền tố `backups/` giữ 7 ngày.
3. **Worker media**: điền `bucket_name` trong `apps/web/workers/media/wrangler.toml` rồi `wrangler deploy` trong `apps/web/workers/media`. Đặt `MEDIA_BASE_URL` là URL của Worker.
4. **Cloudflare API token** có quyền đọc Analytics; đặt `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_WORKER_NAME`. Trước khi mở cho người dùng, gọi tay một lần truy vấn GraphQL Workers (`apps/web/src/server/cloudflare.ts`) bằng token thật: kiểu biến `$start: Time!` chưa từng chạy với API thật, nếu sai thì khối đếm request Worker âm thầm không bật.
5. **Google OAuth client**: tạo client loại **Web application**, đặt `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. App trên điện thoại dùng chung client này, xem bước 14.
6. **SMTP**: Resend gói miễn phí chỉ gửi tới email chính chủ khi chưa xác minh tên miền, mà P0 đến P1 chưa có tên miền. Chọn dịch vụ SMTP gửi được không cần tên miền (Brevo với địa chỉ gửi đã xác minh, hoặc Gmail với mật khẩu ứng dụng), hoặc mua tên miền sớm. Đặt `SMTP_URL`, `MAIL_FROM`. Email tóm tắt hằng ngày dùng chung hạn mức: dịch vụ cho ít hơn 100 thư mỗi ngày thì hạ `DIGEST_DAILY_MAX`.
7. **Sentry**: tạo project, đặt `SENTRY_DSN` và `NEXT_PUBLIC_SENTRY_DSN` (cùng giá trị) trước khi build.
8. **Vercel**: đặt Root Directory của project thành `apps/web` và bật "Include source files outside of the Root Directory" (tắt thì bản build thiếu `packages/api` cùng lockfile và deploy lỗi). Đổi Root Directory cùng lúc với lần push đưa monorepo lên, vì bố cục cũ không build được với cài đặt này. Phần này chưa được kiểm chứng bằng một lần build thật trên Vercel. Sau đó đặt toàn bộ biến ở bảng dưới (nhất là `CRON_SECRET`, Vercel Cron gửi kèm khi gọi `/api/cron/cleanup`), rồi đặt `MOCK=0`.
9. **GitHub Actions secrets** cho sao lưu hằng đêm: `BACKUP_DATABASE_URL` (chuỗi Neon trực tiếp, không phải chuỗi pooled của Vercel: `pg_dump` cần kết nối trực tiếp), `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (R2: `auto`). Thiếu `BACKUP_DATABASE_URL` thì workflow bỏ qua.
10. **Admin đầu tiên**: đăng ký tài khoản trên site, rồi chạy `pnpm admin:grant <email>` với `DATABASE_URL` của deploy.
11. **Cloudflare Web Analytics** (tùy chọn, miễn phí, không dùng cookie): trong Cloudflare dashboard vào Analytics & Logs, Web Analytics, Add a site, nhập tên miền của site (ví dụ `<tên>.vercel.app`), chọn cách cài bằng đoạn JS và chép giá trị `token` trong `data-cf-beacon`. Đặt `NEXT_PUBLIC_CF_BEACON_TOKEN` trên Vercel rồi build lại; không đặt thì site không chèn script nào.
12. **Thông báo đẩy tới trình duyệt** (tùy chọn, miễn phí, không cần tài khoản): chạy `pnpm dlx web-push generate-vapid-keys`, đặt `VAPID_PUBLIC_KEY` và `VAPID_PRIVATE_KEY`. Giữ nguyên cặp khóa về sau: đổi khóa thì mọi người phải bật lại thông báo.
13. **Thông báo đẩy tới app** (tùy chọn, miễn phí, cần một tài khoản Google và một tài khoản Expo). Làm một lần, trước khi làm bản cài: bản cài làm trước đó không nhận được thông báo. Hai trang web dưới đây có thể đổi tên nút theo thời gian.
    1. **Tạo dự án Firebase.** Mở `console.firebase.google.com`, đăng nhập Google, bấm nút tạo dự án mới (**Create a Firebase project**), đặt tên `truyenoi`. Tới phần Google Analytics thì tắt, app không cần. Bấm **Create project**.
    2. **Thêm app Android vào dự án đó.** Ở trang tổng quan bấm **Add app**, chọn biểu tượng Android. Ở ô **Android package name** gõ đúng `com.truyenoi.app`, vì sau này không sửa được. Bấm **Register app**, rồi **Download google-services.json**. Các bước sau đó trên trang này dành cho cách làm khác, bỏ qua.
    3. **Chép tệp `google-services.json` vào thư mục `apps/mobile/`** của dự án, giữ đúng tên, không có "(1)" hay "(2)". Tệp này không phải bí mật; git đã được dặn bỏ qua nó.
    4. **Tải khóa gửi.** Vẫn ở Firebase, bấm hình bánh răng, vào **Project settings**, thẻ **Service accounts**, bấm **Generate new private key** rồi **Generate key**. Tệp `.json` vừa tải về **là khóa bí mật**: ai có nó thì gửi được thông báo tới mọi người dùng app. Để nó ngoài thư mục của dự án, không đưa vào git, không gửi cho ai.
    5. **Tạo tài khoản và project Expo.** Đăng ký ở `expo.dev`, vào **Projects**, tạo một project tên `truyenoi`. Trang của project có một mã dạng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`, đó là mã dự án (**ID**). Mã này không bí mật.
    6. **Đưa khóa ở bước 4 lên Expo.** Trong project đó, vào **Project settings**, **Credentials**. Ở phần Android bấm **Add application identifier**, gõ `com.truyenoi.app`. Dưới **Service credentials**, mục **FCM V1 service account key**, bấm **Add a service account key**, chọn tệp ở bước 4 rồi bấm **Save**.
    7. **Tạo mã truy cập cho server.** Mở `expo.dev/settings/access-tokens`, tạo một mã, đặt làm `EXPO_ACCESS_TOKEN` trên Vercel. Mã này cũng bí mật. Trên cùng trang, bật "Enhanced Security for Push Notifications": không bật thì ai biết mã nhận của một điện thoại cũng gửi được thông báo tới máy đó.
    8. **Báo lại cho người làm app hai điều:** mã dự án ở bước 5 (được điền vào `EAS_PROJECT_ID` ở đầu `apps/mobile/app.config.ts`), và tệp `google-services.json` đã nằm trong `apps/mobile/`. Đừng gửi khóa ở bước 4 và mã ở bước 7.

    Bước 12 và 13 độc lập, có khóa bên nào thì bên đó gửi. Thông báo tạo ra khi mới có một khóa được tính là đã gửi, không gửi bù khi đặt khóa thứ hai.

14. **Đăng nhập Google và Apple trong app** (tùy chọn). Thiếu khóa bên nào thì máy chủ không nhận đăng nhập bên đó và app không hiện nút. App iPhone hiện cả hai nút hoặc không nút nào. **Làm bước 6 (SMTP) trước, và thử "Quên mật khẩu" thấy thư tới nơi.** Mọi tài khoản tạo bằng mật khẩu đều chưa xác nhận email cho tới lần đặt lại mật khẩu đầu tiên qua thư. Người có tài khoản như vậy bấm Google hoặc Apple sẽ được bảo dùng "Quên mật khẩu"; không có thư thì họ không vào được bằng cách đó.
    1. **Google (miễn phí).** Mở `console.cloud.google.com`, chọn dự án `truyenoi` (dự án Firebase ở bước 13 cũng nằm ở đây). Vào **Google Auth Platform**, điền tên app và email liên hệ, chọn **External**, rồi chuyển trạng thái sang **In production** ở mục **Audience** (để ở **Testing** thì chỉ người trong danh sách thử đăng nhập được).
    2. Ở mục **Clients**, tạo client loại **Web application**. Ở **Authorized redirect URIs** thêm `<SITE_URL>/api/auth/callback/google`. Chép **Client ID** và **Client secret** vào `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`. Secret là bí mật; Client ID thì không, app cũng cần nó.
    3. App còn cần client loại **Android** và **iOS** trong cùng dự án. Máy chủ không cần biết hai client này. Cách tạo, và biến nào đặt vào bản build: `apps/mobile/README.md`, mục "Đăng nhập Google và Apple".
    4. **Apple (99 USD mỗi năm).** Đăng ký Apple Developer Program ở `developer.apple.com`. Trong **Certificates, Identifiers & Profiles**, mục **Identifiers**, mở hoặc tạo App ID `com.truyenoi.app` và bật **Sign In with Apple**. Đặt `APPLE_BUNDLE_ID` là `com.truyenoi.app`. Web chưa có nút Apple nên đặt `APPLE_CLIENT_ID` cùng giá trị; không cần tạo Services ID.
    5. Mục **Keys**, tạo khóa mới, bật **Sign In with Apple**, chọn App ID ở trên. **Key ID** của khóa đặt vào `APPLE_KEY_ID`. Mã 10 ký tự ở góc phải trên cùng (**Team ID**) đặt vào `APPLE_TEAM_ID`.
    6. Tải tệp `.p8` của khóa. Apple chỉ cho tải **một lần**, và đây là khóa bí mật: để ngoài thư mục của dự án, không đưa vào git, không gửi cho ai. Mở tệp bằng Notepad, chép toàn bộ, kể cả hai dòng `BEGIN` và `END`, dán vào `APPLE_PRIVATE_KEY`. Vercel nhận được nhiều dòng. Trong `.env.local` thì viết trên một dòng, đặt trong dấu ngoặc kép và thay mỗi chỗ xuống dòng bằng `\n`.
    7. Người chọn "Ẩn email" có địa chỉ dạng `...@privaterelay.appleid.com`. Muốn thư tới được họ, vào **Services**, **Sign in with Apple for Email Communication**, thêm địa chỉ gửi đặt ở `MAIL_FROM`.
    8. Đủ năm biến `APPLE_*` mới bật. Khóa dán hỏng thì máy chủ báo lỗi `APPLE_PRIVATE_KEY` thay vì chạy. Key ID hoặc Team ID gõ sai thì đăng nhập vẫn được nhưng Apple không nhận được tin xóa tài khoản: sau lần thử xóa đầu tiên, tìm dòng `apple revoke failed` trong log. Tài khoản vẫn được xóa khi có dòng này.

Đưa app lên kho ứng dụng: `apps/mobile/README.md`, mục "Phát hành".

| Biến | Đặt ở | Ghi chú |
| --- | --- | --- |
| `MOCK` | Vercel | `1` dữ liệu giả, `0` backend thật |
| `SITE_URL` | Vercel | địa chỉ gốc của site, dùng kiểm `Origin` và CORS của R2 |
| `DATABASE_URL` | Vercel | chuỗi Neon pooled; riêng lúc chạy `pnpm db:migrate` thì dùng chuỗi trực tiếp |
| `BACKUP_DATABASE_URL` | GitHub secret | chuỗi Neon trực tiếp (unpooled), cho `pg_dump` của job sao lưu |
| `BETTER_AUTH_SECRET` | Vercel | ít nhất 32 ký tự ngẫu nhiên |
| `S3_ENDPOINT` | Vercel, GitHub secret | endpoint S3 của R2 |
| `S3_REGION` | Vercel, GitHub secret | `auto` với R2 |
| `S3_BUCKET` | Vercel, GitHub secret | tên bucket R2 |
| `S3_ACCESS_KEY_ID` | Vercel, GitHub secret | khóa API S3 của R2 |
| `S3_SECRET_ACCESS_KEY` | Vercel, GitHub secret | khóa API S3 của R2 |
| `MEDIA_BASE_URL` | Vercel | URL của Worker media |
| `CRON_SECRET` | Vercel | bắt buộc khi `MOCK=0` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Vercel | tùy chọn, đủ cặp mới bật; dùng cho cả web và app |
| `APPLE_CLIENT_ID`, `APPLE_BUNDLE_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Vercel | tùy chọn, đủ cả năm mới bật đăng nhập Apple trong app; `APPLE_PRIVATE_KEY` bí mật, chỉ tải được một lần |
| `SMTP_URL`, `MAIL_FROM` | Vercel | tùy chọn, thiếu thì in email ra log và ẩn email tóm tắt |
| `DIGEST_DAILY_MAX` | Vercel | tùy chọn, số email tóm tắt tối đa mỗi ngày, mặc định 70, `0` là tắt |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Vercel | tùy chọn, đủ cặp mới bật thông báo đẩy tới trình duyệt |
| `EXPO_ACCESS_TOKEN` | Vercel | tùy chọn, có mới gửi thông báo đẩy tới app; bí mật |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_WORKER_NAME` | Vercel | tùy chọn, thiếu thì coi request Worker là 0 |
| `SENTRY_DSN` | Vercel | tùy chọn, thiếu thì tắt Sentry |
| `NEXT_PUBLIC_SENTRY_DSN` | Vercel | tùy chọn, cùng giá trị `SENTRY_DSN`, báo lỗi trình duyệt; đóng cứng lúc build nên đổi xong phải build lại |
| `CONTACT_EMAIL` | Vercel | tùy chọn, email liên hệ ở footer và trang thông tin; trang thông tin dựng lúc build nên đổi xong phải build lại; thiếu thì ghi sẽ công bố khi ra mắt |
| `NEXT_PUBLIC_CF_BEACON_TOKEN` | Vercel | tùy chọn, token Cloudflare Web Analytics; đóng cứng lúc build nên đổi xong phải build lại |

Biến Worker: `ALLOWED_ORIGINS` trong `wrangler.toml` (các origin của site, cách nhau bởi dấu phẩy). Request có Referer từ site khác bị 403 để site lạ không nhúng ảnh và audio, tiêu hết hạn mức Worker; để trống thì không chặn. Ngoài ra Worker chỉ cần binding `MEDIA` trỏ tới bucket.
