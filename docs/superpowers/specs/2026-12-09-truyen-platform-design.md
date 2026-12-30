# Thiết kế: Nền tảng đọc truyện chữ & truyện tranh

Ngày: 2026-12-09 (cập nhật 2026-12-10 theo bản mẫu đã duyệt) · Tên thương hiệu: **Truyện Ơi** (viết liền không dấu `truyenoi`, chốt 2026-12-10; tên thư mục code vẫn là `truyen`). Logo: hướng B "cuốn sách biết nói" (icon sách mở có đuôi bong bóng thoại trên ô vuông bo góc màu Chàm `#4f46e5`, chữ `truyện ơi` Be Vietnam Pro 800, "ơi" màu Chàm; nền tối dùng `#eef0fb` và `#a5b4fc`). Màu thương hiệu cố định, không đổi theo màu nhấn người dùng chọn. File: `docs/brand/` (logo ngang sáng/tối, logo dọc, icon app, biểu tượng rời, favicon).

## 1. Mục đích

Web (sau này thêm app mobile) cho nhiều người dùng đọc truyện chữ, truyện tranh và nghe audio truyện chữ. Tác giả và nhóm dịch tự đăng truyện. Về lâu dài có thu tiền: xu, chương VIP, gói VIP, quảng cáo, donate.

Chủ dự án muốn có danh sách chức năng đầy đủ ngay từ đầu, kể cả những chức năng chưa làm, rồi làm dần theo mức ưu tiên.

## 2. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Tải nhanh, kể cả khi đọc truyện tranh trên mạng di động.
- Chi phí 0đ ở giai đoạn P0–P1, chỉ bắt đầu tốn tiền khi đã có nguồn thu (P2).
- Giao diện hiện đại, tối giản, có chế độ sáng/tối.
- Chỉ người đã đăng nhập mới xem được web (chủ dự án đổi ngày 2026-12-13; trước đó mục tiêu là SEO để có người đọc từ Google, nên các ghi chú SEO bên dưới không còn áp dụng cho web). Khách chỉ mở được đăng nhập, đăng ký, quên và đặt lại mật khẩu; mọi trang khác chuyển sang đăng nhập kèm `?next=`. `robots.txt` chặn hết, không có sitemap. `/api/v1` giữ quyền cũ (đọc công khai) vì app di động bản cũ còn gọi; bắt đăng nhập ở API là thay đổi phá vỡ, phải sang `/api/v2`.

**Không làm (hiện tại)**
- Không có crawler hay tự động lấy truyện từ web khác.
- Không làm app mobile trước khi web ổn định (để P3). Chủ dự án đã chốt: chỉ bắt đầu làm app iOS/Android (Expo, code riêng) sau khi web và backend hoàn thiện. Trước đó, trên điện thoại người dùng dùng giao diện web responsive/PWA.

**Phản mục tiêu (dù chạy được vẫn coi là thất bại)**
- Hóa đơn hạ tầng tăng vọt theo lượt đọc, ví dụ do tính tiền băng thông ảnh.
- Bị khóa chặt vào một dịch vụ, đến lúc phải chuyển thì phải viết lại code.
- Giao diện màu mè, nhiều gradient.

## 3. Ràng buộc

- Thị trường Việt Nam, giao diện tiếng Việt, tìm kiếm phải gõ được không dấu.
- P0–P1 chạy hoàn toàn trên gói miễn phí. Đây là **quy tắc cứng** do chủ dự án quyết định: khi dung lượng sắp chạm giới hạn miễn phí thì chặn upload chứ không trả tiền sớm. Xem mục 5a.
- P0–P1 không mua tên miền mà dùng `*.vercel.app` (chủ dự án quyết định). Mua tên miền ở P2.
- Ở P0 chỉ người được admin cấp quyền tác giả mới đăng được truyện. Đăng ký tác giả công khai mở từ P1, cùng lúc với duyệt truyện và kiểm duyệt.
- Mỗi truyện do một tài khoản đăng. Nhiều truyện trùng tên hoặc trùng nội dung được phép cùng tồn tại; hệ thống chỉ cảnh báo (đổi 2026-12-30, spec `2026-12-30-ten-nhom-dich-design.md`).
- Vercel Hobby cấm dùng thương mại. Khi bật quảng cáo hoặc thanh toán (P2) phải chuyển sang VPS hoặc Vercel Pro.
- Cổng VNPay, MoMo, ZaloPay cần hộ kinh doanh hoặc công ty. Nạp qua VietQR chuyển khoản thì cá nhân dùng được.
- Apple và Google thu 15–30% khi bán nội dung số trong app. Đây là lý do app mobile và in-app purchase để P3.
- Truyện do người dùng đăng nên bắt buộc có quy trình nhận và xử lý khiếu nại bản quyền.

## 4. Các phương án đã cân nhắc

| Phương án | Đánh đổi | Kết luận |
|---|---|---|
| 1. Next.js + Postgres chạy trên VPS, ảnh lưu Cloudflare R2 | Một bộ code TypeScript, chi phí cố định khoảng $5–10/tháng, phải tự quản VPS | Là đích đến từ P2 |
| 2. Next.js trên Vercel + BaaS (Supabase/Firebase) | Khởi động nhanh nhất, nhưng tiền băng thông tăng mạnh khi đông người đọc truyện tranh, dễ bị khóa vào dịch vụ | Loại |
| 3. Tách frontend Next.js và backend NestJS | Kiến trúc gọn cho đội đông người, nhưng code và triển khai gấp đôi | Loại, có thể tách sau |

**Đã chọn:** phương án 1, nhưng giai đoạn đầu chạy bằng gói miễn phí: Vercel Hobby + Neon Postgres Free + Cloudflare R2 Free. Code giữ ở dạng chuẩn (Postgres chuẩn, lưu trữ theo chuẩn S3, Next.js build được thành Docker) để khi sang P2 chỉ cần chuyển lên VPS mà không phải viết lại.

## 5. Công nghệ đã chốt

| Phần | Chọn | Ghi chú |
|---|---|---|
| Web + API | Next.js (App Router), TypeScript | API dùng Route Handlers. App mobile sau này gọi lại chính API này |
| UI | Tailwind CSS + shadcn/ui | |
| Icon | Phosphor Icons (`@phosphor-icons/react`; app Expo dùng bản React Native) | Chủ dự án chốt. Toàn app dùng kiểu nét (regular), riêng lối tắt trang chủ app và mục đang chọn dùng kiểu tô đặc (fill) |
| Database | PostgreSQL (Neon Free 0.5GB) + Drizzle ORM | Chữ của chương lưu trong DB |
| Tìm kiếm | Postgres `unaccent` + `pg_trgm` | Chỉ thêm Meilisearch khi tìm kiếm chậm |
| Đăng nhập | Better Auth: email + mật khẩu, Google (Facebook để P2). Đổi từ Auth.js, xem `2026-12-11-truyen-backend-design.md` mục 6.4 | |
| Ảnh | Chuyển sang WebP ngay trên trình duyệt, **chỉ 1 cỡ** (rộng tối đa khoảng 1000px, chất lượng khoảng 75), không giữ ảnh gốc. Upload thẳng lên R2 bằng presigned URL | Lựa chọn của builder: để tiết kiệm 10GB miễn phí và tránh giới hạn 4.5MB/request của Vercel. Không dùng tính năng tối ưu ảnh của Vercel |
| Lưu trữ | Cloudflare R2 (10GB miễn phí, không tính phí băng thông) | P0–P1: phục vụ ảnh qua một Cloudflare Worker trên `*.workers.dev` có gắn binding R2, **không dùng `r2.dev`** vì bị giới hạn tốc độ. P2: chuyển sang tên miền riêng có Cloudflare cache |
| CDN | Cloudflare Free | |
| Email | Resend Free | |
| Theo dõi lỗi | Sentry Free | |
| Thống kê | Cloudflare Web Analytics | |
| Audio P1 | Tệp audio do tác giả tải lên cho từng chương, lưu R2, phát bằng thẻ `<audio>` của trình duyệt | Chủ dự án chốt: **không** dùng giọng máy đọc chữ (bỏ Web Speech API và TTS cloud). Tệp được nén ngay trên trình duyệt về MP3 64kbps mono trước khi upload bằng presigned URL (giống ảnh) |
| Thanh toán P2 | VietQR + SePay/Casso trước, MoMo/VNPay sau | |
| Hosting P2+ | VPS khoảng 4GB RAM, Docker Compose (Next.js + Postgres) | |
| App P3 | Expo (React Native) | |

**Không được dùng** (để không bị khóa vào nhà cung cấp): Vercel KV, Vercel Blob, Vercel Image Optimization, Edge Config.

### 5a. Giữ 0đ khi chưa có tên miền và dung lượng có hạn

- **Dung lượng ảnh:** 1 chương truyện tranh khoảng 40 ảnh × khoảng 150KB, tức khoảng 6MB. 10GB R2 chứa được khoảng 1.500 chương.
- **Dung lượng audio:** 1 chương 20 phút ở MP3 64kbps mono khoảng 10MB. Ảnh và audio dùng chung 10GB R2, nếu chỉ có audio thì chứa được khoảng 1.000 chương. Audio tốn dung lượng nhanh nhất nên có hạn mức riêng:
  - Mỗi tệp tối đa 30MB (sau khi nén).
  - Mỗi tác giả có hạn mức audio riêng, tách khỏi hạn mức ảnh, admin chỉnh được.
  - Audio là tùy chọn của từng chương. Truyện có ít nhất một chương có audio thì hiện ở mục Truyện audio.
- **Dung lượng chữ:** Postgres tự nén nội dung chương (TOAST), nên 0.5GB của Neon chứa được khoảng vài chục truyện chữ dài hơn 1.000 chương. Các con số này đều là ước tính.
- **Chặn upload (P0):**
  - Mỗi tác giả có hạn mức dung lượng, admin chỉnh được.
  - Có bộ đếm tổng dung lượng R2 và DB. Khi chạm khoảng 90% giới hạn miễn phí thì chặn upload mới và báo cho admin.
- **Worker phục vụ ảnh:**
  - Gói miễn phí cho khoảng 100.000 request/ngày, tức khoảng 2.500 lượt đọc chương truyện tranh mỗi ngày.
  - Trên `workers.dev` không cache được, nên Worker gửi kèm `Cache-Control` để trình duyệt tự cache.
  - Audio cũng đi qua Worker này. Trình duyệt tải audio theo từng đoạn (Range request), nên mỗi lần nghe một chương tốn vài request. Worker phải hỗ trợ header `Range`.
  - Khi vượt giới hạn, chủ dự án quyết định mua tên miền sớm hay chấp nhận giới hạn.
- **Rủi ro đã được chủ dự án chấp nhận:** khi đổi từ `*.vercel.app` sang tên miền riêng ở P2, SEO bị ảnh hưởng. Giảm thiểu bằng redirect 301 từ `*.vercel.app` sang tên miền mới, đồng thời từ đầu dùng canonical URL lấy từ biến môi trường `SITE_URL`.

**Chi phí:** P0–P1 là 0đ. P2 khoảng $5–10/tháng, cộng phí cổng thanh toán. Các giới hạn gói miễn phí lấy theo hiểu biết hiện có, cần kiểm tra lại trên trang giá trước khi đăng ký.

## 6. Giao diện đã chốt

Nguồn chính là bản mẫu tương tác `docs/prototype/ban-mau-truyen.html` (bản đã duyệt: https://claude.ai/artifact/47tbVLsCoEGM7BhMpW5zYW). Phần này ghi lại các quyết định để dựng giao diện thật. Khi bản mẫu và tài liệu khác nhau thì theo tài liệu.

"App" ở đây là giao diện web trên điện thoại (màn hẹp hơn 768px). "Web" là giao diện máy tính (từ 768px). Hai giao diện được thiết kế riêng, khác nhau ở nhiều chỗ.

### 6.1. Phong cách và màu

- Phong cách C "Mềm & Tươi": nền sáng ngả xám xanh, khối nổi trắng, bo góc lớn, bóng mềm, không gradient. Bóng, bo góc, thang chữ, chuyển động và thành phần dùng chung theo `2026-12-12-truyen-phong-cach-c-design.md` (mục 6).
- Một màu nhấn cho hành động và trạng thái chọn; màu thể loại (6 tông) chỉ dùng trên thẻ thể loại.
- Phông: **Be Vietnam Pro** cho giao diện, **Lora** cho nội dung truyện chữ (kiểu có chân).
- Icon: Phosphor Icons, kiểu nét. Mục đang chọn và nút Theo dõi khi đã theo dõi dùng kiểu tô đặc.
- Chế độ: Sáng / Tối / Theo hệ thống. Có nút đổi nhanh sáng/tối trên header; đổi đầy đủ ở màn "Tôi".
- Màu nền và chữ (CSS variables):

| Token | Sáng | Tối |
|---|---|---|
| `--bg` nền trang | `#f5f6fb` | `#0b0c14` |
| `--sf` khối nổi: header, thẻ, ô nhập, bảng trượt | `#ffffff` | `#161827` |
| `--sf2` vùng lõm: rãnh segmented, thanh tiến độ, khung xương | `#eef0f7` | `#20233a` |
| `--fg` chữ | `#0f1222` | `#eef0fb` |
| `--mu` chữ phụ | `#5d6178` | `#a0a5c0` |
| `--bd` viền | `#e6e8f2` | `#262a42` |

- Màu nhấn: người dùng chọn 1 trong 3, mặc định Chàm. `--acb` là nền nút chữ trắng (luôn đạt tương phản 4.5:1); `--ac` là màu chữ, icon nhấn; `--acs` là nền nhạt của tag, mục đang chọn.

| Màu nhấn | `--acb` (cả 2 chế độ) | `--ac` sáng | `--ac` tối | `--acs` sáng | `--acs` tối |
|---|---|---|---|---|---|
| Chàm (mặc định) | `#4f46e5` | `#4f46e5` | `#a5b4fc` | `#eef0ff` | `#23214f` |
| Xanh ngọc | `#047857` | `#047857` | `#34d399` | `#e6f6ef` | `#0b2e24` |
| Cam đất | `#c2410c` | `#c2410c` | `#fb923c` | `#fff0e5` | `#3a1a0b` |

- Vùng chạm tối thiểu 44×44px trên app. App ẩn thanh cuộn; web dùng thanh cuộn mảnh 6px.
- Ảnh bìa tỉ lệ 3:4, banner trang chủ 16:9 trên app và 3:1 trên web.

### 6.2. Khung chung

- **Container chung:** mọi màn đặt nội dung trong lớp `container-page`: nội dung rộng tối đa 1120px, lề 16px (app) / 24px (web). Không khối nào tự đặt lề ngang. Chi tiết và ngoại lệ (rail cuộn ngang, thanh dính đáy) ở `2026-12-12-truyen-phong-cach-c-design.md` mục 6.1.
- **Header app:** lời chào "Xin chào, {tên}" (khách: "Xin chào!") thay cho logo; bên phải là icon Tìm kiếm, Sáng/tối, Thông báo. Không có avatar (đã có mục "Tôi" ở menu dưới). Màn phụ (trang truyện, bình luận, đăng nhập, khu tác giả, quản trị) thay lời chào bằng nút "‹ {tên màn}" để quay lại.
- **Header web:** logo `truyen.`, Trang chủ, Khám phá ▾ (menu lớn: bên trái là các danh sách, bên phải là thể loại), Tủ truyện; bên phải là Tìm kiếm, Sáng/tối, Thông báo, avatar (khách: nút Đăng nhập).
- **Menu dưới đáy (chỉ app), 5 mục:** Trang chủ · Truyện tranh · Truyện audio · Tủ truyện · Tôi. Chỉ hiện ở các màn chính: Trang chủ, danh sách (Khám phá), Tủ truyện, Tôi. Mục Truyện tranh/Truyện audio sáng lên khi đang ở danh sách lọc theo loại đó.
- **Footer (chỉ web):** giới thiệu ngắn, cột Khám phá (Truyện hot, Truyện hoàn thành, Mới cập nhật, Truyện dịch), cột Hỗ trợ (Hướng dẫn, Câu hỏi thường gặp, Đăng ký làm tác giả, Liên hệ), cột Chính sách (Điều khoản, Bảo mật, Bản quyền và khiếu nại, Quy định nội dung, từ 2026-12-23 thêm Xóa tài khoản), dòng bản quyền và email liên hệ. Từ 2026-12-19 các link trỏ tới trang tĩnh `/thong-tin/{huong-dan|cau-hoi|lien-he|dieu-khoan|bao-mat|ban-quyen|quy-dinh|xoa-tai-khoan}`, mở được khi chưa đăng nhập (layout riêng: logo, mục lục các trang, footer); bốn trang pháp lý ghi "Bản nháp, chủ dự án cần rà lại trước khi ra mắt". Email lấy từ `CONTACT_EMAIL`, chưa đặt thì ghi sẽ công bố khi ra mắt. App không có footer: màn Tôi có mục "Trợ giúp và chính sách".
- **Tìm kiếm ở header (2026-12-19):** icon Tìm kiếm mở ô tìm (web: thả xuống dưới header; app: phủ toàn màn), gợi ý sau 250ms từ 2 ký tự: tối đa 5 truyện (bìa nhỏ, tên, tác giả) và 3 tác giả, mục cuối "Xem tất cả kết quả". Combobox ARIA: mũi tên chọn, Enter mở mục chọn hoặc `/kham-pha?q=`, Escape đóng. Tác giả mở `/kham-pha?author=`.

### 6.3. Trang chủ

Thứ tự các phần:
1. **Carousel đầu trang:** 5 truyện nhiều lượt đọc nhất: ảnh banner kèm thẻ nhỏ góc dưới trái ghi thể loại · số chương và tên truyện. Tự chuyển sau 4,5 giây, vuốt được. Web có nút trái/phải.
2. **4 ô lối tắt (chỉ app, vì app không có mục Khám phá):** Xếp hạng, Hoàn thành, Truyện dịch, Thể loại (mở bảng chọn thể loại). Icon trên ô vuông nền nhạt, không có nền cho cả ô, 4 ô một hàng.
3. **Đang đọc** (chỉ khi đã đăng nhập): bìa, tên, "Đang đọc Ch.N", thanh tiến độ. Bấm vào là đọc tiếp.
4. **BTV đề cử:** bìa, tên, loại · thể loại.
5. **Mới cập nhật:** lưới chỉ có bìa và tên (app 3 cột, web 6 cột), 12 truyện.
6. **Bình luận mới:** 10 bình luận gần nhất, thẻ gồm người viết, thời gian, nội dung, truyện và tag "Chương N" nếu là bình luận chương. App thấy khoảng 1,15 thẻ một lần; web 5 thẻ một hàng.
7. **Tiểu thuyết mới, Truyện tranh mới, Truyện audio mới:** bìa, tên, tóm tắt 2 dòng có "…". Truyện có audio hiện icon tai nghe nhỏ, trừ trong phần Truyện audio mới. Bấm truyện ở phần Truyện audio mới thì trang truyện mở ở chế độ Nghe.

- Các phần 3, 4, 6, 7 trên app là băng trượt ngang thấy khoảng 2,3 truyện, tự trượt từng truyện mỗi 6 giây, dừng 8 giây khi người dùng vừa vuốt; không có chấm chỉ trang. Trên web các phần này trải thành lưới 6 cột.
- Mỗi phần có "Xem tất cả" dẫn tới danh sách tương ứng (trừ Bình luận mới).

### 6.4. Khám phá (màn danh sách)

- Một màn dùng chung cho mọi danh sách: Truyện hot, Xếp hạng, Hoàn thành, Mới cập nhật, Truyện dịch, BTV đề cử, Tiểu thuyết/Truyện tranh/Truyện audio (mới), theo thể loại, theo tác giả. Mỗi danh sách là một bộ lọc đặt sẵn.
- Thanh trên: tiêu đề danh sách (app: bấm vào mở bảng chọn danh sách và thể loại), ô tìm kiếm (gõ không dấu được), nút Bộ lọc (hiện số bộ lọc đang bật), nút chuyển Danh sách / Lưới.
- **Bộ lọc** (web: khung mở ngay dưới thanh trên; app: bảng trượt từ đáy): Loại truyện (Tất cả, Tiểu thuyết, Truyện tranh, Audio), Trạng thái (Tất cả, Đang ra, Hoàn thành), Sắp xếp (Mới cập nhật, Mới nhất, Xem nhiều, Đánh giá cao), Thể loại (chọn nhiều), Số chương (Tất cả, Trên 50, Trên 100, Trên 500, Trên 1000, Tự nhập từ–đến), Tác giả (gõ có gợi ý). Có nút Đặt lại. Bộ lọc đang bật hiện thành chip xóa được. Lọc theo tag (`?tag=slug`, thêm 2026-12-19) đến từ link tag ở trang truyện và hiện thành chip `#slug`.
- Dạng danh sách: bìa 96px, tên, loại · số chương · trạng thái, tối đa 3 thể loại (thừa thì "+N"), tóm tắt, tác giả và một thông tin theo kiểu sắp xếp (lượt đọc, sao, ngày đăng hoặc thời gian cập nhật). Cột chữ cao bằng ảnh bìa.
- Dạng lưới: bìa, tên, số chương, 1 thể loại.
- Cuộn tới cuối thì tải thêm: 20 truyện mỗi lần (danh sách), 24 (lưới). Hết thì hiện "Đã hiện hết N truyện".
- Toàn bộ bộ lọc nằm trên URL để chia sẻ và quay lại được.

### 6.5. Trang truyện

- Đầu trang: bìa (app 96px, web 150px), tên truyện căn giữa theo chiều dọc của bìa. Truyện 18+ có nhãn "18+" ở góc trên trái bìa, như ở thẻ, ô lưới, dòng danh sách và tủ truyện (thêm 2026-12-13, spec `2026-12-13-pwa-18-design.md`).
- Truyện 18+ khi người xem chưa bật "Hiện truyện 18+": trang truyện, bình luận, đánh giá, đọc và nghe đều thay bằng màn chắn "Truyện có nội dung dành cho người từ 18 tuổi" với nút "Quay lại" và "Tôi đã đủ 18 tuổi, tiếp tục" (bật luôn cài đặt) (thêm 2026-12-13).
- **2 chế độ: Đọc và Nghe.** Tiến độ nghe lưu riêng với tiến độ đọc.
  - App: thanh dưới đáy luôn hiện, gồm nút Theo dõi (chỉ icon trái tim, tô đặc khi đã theo dõi) và nút chính "Đọc từ đầu" / "Đọc tiếp chương N" (chế độ Nghe: "Nghe từ đầu" / "Nghe tiếp chương N", có icon tai nghe). Chế độ do cách vào quyết định: vào từ mục Truyện audio thì là Nghe, còn lại là Đọc. Truyện tranh luôn là Đọc. Trang truyện không có menu dưới đáy.
  - Web: hàng nút dưới tên truyện gồm nút chính, nút "Theo dõi / Đang theo dõi" và nút icon tai nghe (chỉ khi truyện có audio) để bật/tắt chế độ Nghe; chữ trên nút chính đổi theo.
- **2 tab: Thông tin / Chương** (tab không ghi số).
  - Thông tin: 3 ô thống kê (Lượt đọc, Đánh giá, Chương), tác giả (bấm ra danh sách truyện của tác giả), thể loại (bấm ra danh sách thể loại), dòng Tag (`#tên`, bấm ra Khám phá lọc theo tag; thêm 2026-12-19), giới thiệu hiện 3 dòng với "… Xem thêm" nằm cùng dòng cuối, mở ra thì có "Thu gọn". Cuối tab có link nhỏ "Báo vi phạm bản quyền" mở hộp thoại: họ tên, email liên hệ, mô tả, link bằng chứng (không bắt buộc), ô "Tôi là chủ sở hữu hoặc được ủy quyền" (thêm 2026-12-13, spec `2026-12-13-kiem-duyet-khieu-nai-design.md`).
  - Chương: ô tìm theo số chương hoặc tên chương, "Chương mới nhất" (5 chương), "Danh sách chương" mặc định cũ nhất trước với nút đổi "Mới nhất / Cũ nhất" bên phải tiêu đề, 50 chương mỗi trang, phân trang 1 2 3 … có ô nhập số trang. Chương đang đọc được đánh dấu, chương đã đọc mờ đi, chương VIP có ổ khóa và giá xu (P2). Trong chế độ Nghe, chữ "đọc" đổi thành "nghe" và bấm chương thì mở màn Nghe.
- Dòng "Bình luận (N)" không viền, gọn, bấm sang trang bình luận. Không hiện trước nội dung bình luận.
- Cuối trang: "Cùng tác giả, cùng thể loại", 10 truyện (cùng tác giả trước).

### 6.6. Bình luận

- Trang riêng: tiêu đề "Bình luận (N)", tên truyện, chọn Mới nhất / Nổi bật.
- Mỗi bình luận: avatar (ảnh đại diện nếu có, từ 2026-12-19; không thì chữ cái), tên, thời gian, tag "Chương N" nếu là bình luận chương, nội dung, Thích (số), Trả lời, Báo cáo. Trả lời thụt vào một cấp.
- Ô viết bình luận dính ở đáy.
- Cuối chương trên web (2026-12-19): dưới Chương trước / Chương sau và link "Bình luận chương N (x)" có 3 bình luận gốc mới nhất của chương, ô viết bình luận chương và "Xem tất cả N bình luận" khi có hơn 3.
- Chống spam (2026-12-19): bình luận và nhận xét đánh giá bị từ chối, kèm lý do, khi trùng nguyên văn nội dung của chính người đó trong 10 phút hoặc có quá 2 đường link.

### 6.7. Đọc truyện chữ

- App: đọc hết chương thì chương sau tự nối tiếp bên dưới (có vạch "Hết chương N"). Thanh công cụ ẩn mặc định, chạm 2 lần vào nội dung để hiện/ẩn, lần đầu có gợi ý "Chạm 2 lần để mở menu". Thanh trên: quay lại, tên chương đang đọc. Thanh dưới: tiến độ (chương/tổng, %), Mục lục, Chữ và màu, Nền sáng/tối, Bình luận, Báo lỗi (thêm 2026-12-19: bảng chọn lý do Sai chính tả / Thiếu hoặc lặp nội dung / Sai thứ tự chương / Ảnh hoặc audio lỗi / Khác, ghi chú không bắt buộc tối đa 500 ký tự; khách thấy lời mời đăng nhập).
- Web: đọc từng chương. Thanh trên chỉ có quay lại và tên chương. Mép phải, luôn ở giữa theo chiều cao màn hình, có 1 nút tròn chỉ có icon (tên hiện khi rê chuột); bấm vào thì mở ra các nút icon như thanh dưới của app và nút Đóng. Bảng cài đặt và mục lục mở thành khung nổi cạnh nút này. Khung chữ căn đúng giữa, đoạn văn căn đều 2 bên. Cuối chương có Chương trước / Chương sau và bình luận của chương.
- Bảng "Chữ và màu", mỗi dòng gồm tên và lựa chọn: Cỡ chữ (A− / số / A+, 14–28, mặc định 18), Phông (Có chân / Không chân), Giãn dòng (Hẹp 1.5 / Vừa 1.8 / Rộng 2.1), Màu nền (trắng `#ffffff`, vàng giấy `#f8f5ee`, xanh dịu `#e3ebdf`, xám đen `#1f1f23`, đen `#000000`). Riêng web có thêm "Khung đọc": Hẹp 640px / Vừa 760px (mặc định) / Rộng 960px / Toàn màn.
- Cài đặt đọc lưu trên máy (P0); đồng bộ theo tài khoản (P1, làm 2026-12-13, spec `2026-12-13-dong-bo-cai-dat-doc`): cài đặt chữ và tranh lưu cả trên máy lẫn tài khoản, bản sửa sau cùng thắng; trình đọc render từ server đã theo cài đặt của tài khoản; đổi cài đặt thì gửi lên sau 1 giây không đổi nữa. Khách chỉ lưu trên máy.

### 6.8. Nghe audio

- Màn riêng, không gộp với màn đọc chữ. Phát tệp audio tác giả tải lên cho từng chương.
- Bìa lớn, tên truyện, tên chương, giọng đọc, thanh tua có thời gian đã nghe / tổng.
- Nút: chương trước, lùi 15 giây, phát/dừng, tới 15 giây, chương sau. Thêm Tốc độ (1x, 1.25x, 1.5x, 2x, 0.75x), Hẹn giờ tắt (Tắt, 15', 30', 60', Hết chương), Bình luận, Báo lỗi chương (cùng bảng như màn đọc, thêm 2026-12-19), Danh sách chương có độ dài từng chương.
- Hết chương thì tự sang chương sau (trừ khi hẹn giờ "Hết chương"). Rời màn này thì dừng phát (trình phát nhỏ để P2).

### 6.9. Đọc truyện tranh

- Cùng khung với màn đọc chữ. Nền đen mặc định, ảnh tràn chiều ngang.
- App: cuộn hết chương thì chương sau tự nối tiếp. Chạm 2 lần để hiện/ẩn thanh công cụ. Thanh dưới: tiến độ, Mục lục, Cài đặt đọc, Bình luận, Báo lỗi (thêm 2026-12-19).
- Web: từng chương, nút công cụ tròn ở giữa mép phải. Cuối chương: Chương trước / Chương sau, bình luận chương.
- Bảng "Cài đặt đọc": Kiểu đọc (Cuộn dọc / Lật trang), Khoảng cách (Liền ảnh / Cách nhỏ), Chất lượng (Tự động / Tiết kiệm), Màu nền (đen `#000000`, xám `#1f1f23`, trắng `#f4f4f5`). Riêng web có "Khung ảnh": Hẹp 600px / Vừa 760px (mặc định) / Rộng 960px. Ở Lật trang: thêm Hướng đọc (Trái → phải / Phải → trái), ẩn Khoảng cách và Khung ảnh.
- Ảnh chỉ tải khi cuộn tới, tự tải trước chương sau.
- Nhớ chỗ đang đọc (2026-12-19, chữ và tranh): tiến độ đọc lưu thêm tỉ lệ cuộn trong chương (lật trang: số trang). "Đọc tiếp" (trang truyện, trang chủ) mở lại đúng chỗ; mở chương bằng đường khác thì đầu chương.
- Chống cào (2026-12-19): mỗi tài khoản mở tối đa 60 chương mỗi phút và 600 mỗi giờ (đọc, nghe, API; chương vừa mở trong 10 phút không tính lại); vượt thì màn "Bạn đọc quá nhanh, thử lại sau ít phút" với nút về trang truyện.
- **Lật trang (đổi ngày 2026-12-13, spec `2026-12-13-doc-tranh-lat-trang-design.md`):** mỗi lần một ảnh vừa màn hình. Chạm một phần ba trái/phải, vuốt ngang, phím ← → (theo hướng đọc), PageUp/PageDown/Space để lật; chạm giữa bật/tắt thanh công cụ. Thanh dưới có "Trang i / N · Chương c/t" và thanh trượt chọn trang (web: thanh cố định cuối màn). Qua trang cuối sang chương sau; lùi khỏi trang đầu về trang cuối chương trước. Tải trước 2 trang kế tiếp. Zoom chỉ ở Lật trang: chụm hai ngón, chạm đúp 2×, Ctrl + con lăn; đang phóng thì kéo để xem, vuốt không lật; đổi trang về 1×.

### 6.10. Tủ truyện

- 2 tab: **Đang đọc** (xếp theo lần đọc gần nhất) và **Theo dõi** (xếp theo truyện mới cập nhật). Tab có ghi số.
- Mỗi dòng: bìa, tên, loại · trạng thái, tiến độ "Đang đọc: N/M chương" có thanh tiến độ (tab Theo dõi: tag "N chương mới" hoặc "Mới nhất: chương N"). Không có nút, không có mũi tên; bấm cả dòng để mở trang truyện. Không hiện thời gian.
- **Web (đổi ngày 2026-12-13):** không dùng tab. Trên cùng là tiêu đề "Tủ truyện" và ô tìm theo tên (không dấu); dưới là hàng lọc: kệ (Tất cả · Đang đọc · Theo dõi, có số) và loại (Mọi loại · Tiểu thuyết · Truyện tranh); dưới nữa là số truyện và danh sách thẻ 2 cột như Khám phá. "Tất cả" gồm truyện đang đọc (đọc gần nhất trước) rồi truyện chỉ theo dõi, mỗi truyện một lần. Lọc tại chỗ, không gọi API. App giữ 2 tab như trên.

### 6.11. Tôi, Đăng nhập

- **Tôi:** avatar, tên, email, vai trò, link "Sửa hồ sơ" (thêm 2026-12-19: màn `/toi/ho-so` đổi tên hiển thị 2–50 ký tự và ảnh đại diện; ảnh cắt vuông 256px WebP tối đa 100KB, không tính hạn mức tác giả, có nút "Gỡ ảnh"; không có ảnh thì dùng ảnh Google rồi chữ cái đầu; ảnh hiện ở header, bình luận, đánh giá; tác giả và quản trị viên có thêm "Bút danh" từ 2026-12-30); khung Giao diện (Chế độ: Sáng / Tối / Theo hệ thống; Màu nhấn: 3 màu); danh sách mục: Tủ truyện, Thông báo (P1), Khu tác giả (chỉ tác giả), Quản trị (chỉ admin), Đăng xuất. Dưới danh sách là khung "Nội dung" với công tắc "Hiện truyện 18+" (mặc định tắt, lưu theo tài khoản; bật phải xác nhận "Tôi đã đủ 18 tuổi") (thêm 2026-12-13). Ngay trên khung đó là khung "Thông báo": thông báo đẩy theo thiết bị, email tóm tắt mỗi ngày, loại thông báo muốn nhận (thêm 2026-12-22, `2026-12-22-thong-bao-day-email-design.md`).
- **Xóa tài khoản** (thêm 2026-12-23): khung cuối màn `/toi/ho-so`. Hộp xác nhận nói rõ mất gì, tác giả thấy số truyện sẽ bị xóa, phải gõ đúng email tài khoản (kể cả tài khoản chỉ dùng Google). Xóa ngay, không có thời gian chờ; xong thì về màn Đăng nhập. Xóa hồ sơ, phiên, tiến độ, theo dõi, bình luận (kèm trả lời), đánh giá và mọi truyện của tài khoản; khiếu nại bản quyền đã gửi được giữ lại, không còn gắn tài khoản, và chính sách bảo mật nói rõ điều này. Tài khoản quản trị không tự xóa được. Trang công khai `/thong-tin/xoa-tai-khoan` ghi các bước trên web và trong app, dữ liệu bị xóa, dữ liệu giữ lại và cách gửi email khi không đăng nhập được.
- **Đăng nhập:** logo, "Tiếp tục với Google", hoặc email + mật khẩu, link Quên mật khẩu và Đăng ký. Màn Đăng ký và Quên mật khẩu theo cùng kiểu. Từ 2026-12-13 các màn này không có header, menu dưới hay footer (khách không vào được trang nào khác); thẻ đăng nhập nằm giữa màn, logo trong thẻ ở mọi bề rộng.

### 6.12. Khu tác giả

- **Tổng quan:** nút "Tạo truyện mới"; 4 ô số liệu: Truyện, Chương đã đăng, Lượt đọc, Dung lượng đã dùng (2 thanh riêng: Ảnh và Audio, dạng "đã dùng / hạn mức"). Danh sách "Truyện của tôi": bìa, tên, loại · số chương · trạng thái, lượt đọc · sao · số nháp; nút Chương mới, Sửa truyện, Các chương.
- **Thống kê (P2, làm 2026-12-30, spec `2026-12-29-thong-ke-tac-gia-design.md`):** nút "Thống kê" ở Tổng quan mở `/tac-gia/thong-ke`: bảng 30 ngày theo giờ Việt Nam (lượt đọc, theo dõi mới, chương đăng, bình luận, đánh giá) và bảng từng truyện (lượt đọc 7 ngày, 30 ngày, tổng, theo dõi, đánh giá). Nút "Thống kê" ở trang quản lý truyện mở `/tac-gia/truyen/{id}/thong-ke`: cùng bảng cho một truyện, và khung "Dừng đọc giữa chừng" với tối đa 10 chương có nhiều người bỏ dở nhất (14 ngày không đọc tiếp dù đã có chương sau). Chỉ hiện số đếm, không hiện người đọc nào.
- **Quản lý một truyện:** đường dẫn (Khu tác giả / tên truyện), bìa, tên, nút Chương mới, Nhập nhiều chương (truyện chữ), Sửa thông tin, Xem trang truyện, Xóa truyện (thêm 2026-12-19: hộp xác nhận phải gõ đúng tên truyện; xóa hẳn và giải phóng tệp); khung "Báo lỗi chương (N)" khi có báo lỗi đang mở (thêm 2026-12-19): mỗi chương một dòng với số lượt, lần gần nhất, lý do và ghi chú, nút Sửa chương và Đã sửa (đóng mọi báo lỗi của chương); chương được thông báo trỏ tới (`?baoloi=`) được tô nền; danh sách chương (chưa đăng trước, rồi số chương giảm dần) với nhãn Nháp / Hẹn đăng lúc HH:mm dd/MM / Đã đăng, nút Sửa, Xem trước và Xóa (hộp xác nhận; thêm 2026-12-19); chương đang hẹn có thêm nút Hủy hẹn (về nháp). Báo lỗi chương: chủ truyện nhận tối đa một thông báo mỗi chương mỗi ngày.
- **Nhập nhiều chương (truyện chữ, P1):** chọn một hoặc nhiều tệp .txt/.docx (mỗi tệp tối đa 20MB); mỗi dòng "Chương N: Tên" mở một chương, tệp không có tiêu đề thành một chương. Bảng xem trước: số, tên, số chữ, cảnh báo trùng chương có sẵn / trùng trong tệp / không có nội dung / phần trước chương đầu tiên (các dòng này bỏ chọn sẵn). Nút "Tạo N chương nháp" tạo lần lượt có thanh tiến độ, dòng lỗi giữ lại để bấm lại; tối đa 500 chương mỗi lần.
- **Tạo / sửa truyện:** ảnh bìa (3:4, tối đa 2MB), tên, Tác giả (Cá nhân / Nhóm và tên 2–50 ký tự; nhóm thì người đọc thấy "Nhóm" trước tên; điền sẵn bút danh ở hồ sơ, chưa đặt thì tên hiển thị; thêm 2026-12-30, spec `2026-12-30-ten-nhom-dich-design.md`), Loại (Tiểu thuyết / Truyện tranh), Nguồn (Sáng tác / Truyện dịch), Thể loại (tối đa 4), Trạng thái (Đang ra / Hoàn thành), ô "Truyện có nội dung 18+" (thêm 2026-12-13), Tag (thêm 2026-12-19: tối đa 10 tag tự do, Enter hoặc dấu phẩy để thêm, gợi ý tag đang dùng khi gõ, chuẩn hóa chữ thường), Giới thiệu. Nút Hủy và Lưu. Tạo truyện trùng tên và cùng loại với truyện đã có thì form cảnh báo, liệt kê tối đa 5 truyện, nút đổi thành "Vẫn tạo" (thêm 2026-12-30).
- **Đăng / sửa chương:** trên web, soạn bên trái và bản xem trước bên phải, đổi ngay khi gõ; điện thoại chuyển bằng 2 tab Soạn / Xem trước. Soạn gồm số chương, tên chương, rồi:
  - Truyện chữ: nút "Nhập từ tệp" (.txt UTF-8 hoặc .docx, tối đa 5MB; dòng đầu "Chương 12: Tên" điền số và tên, giữ đậm nghiêng, bỏ ảnh, bảng, chú thích), trình soạn thảo (đậm, nghiêng, trích dẫn, đếm chữ) và ô "Tệp audio (không bắt buộc)": MP3, M4A hoặc WAV, tự nén về MP3 64kbps trên máy, sau nén tối đa 30MB, hiện hạn mức audio còn lại. Chương đã có audio thì hiện tên tệp, độ dài, dung lượng và nút Đổi tệp / Xóa.
  - Truyện tranh: kéo thả ảnh (tự chuyển WebP khoảng 150KB/ảnh trên máy), lưới ảnh kéo để sắp xếp. Nút "Nhập từ zip" (tối đa 200MB): giải nén trên máy, chỉ lấy ảnh jpg/png/webp/gif, bỏ `__MACOSX` và tệp ẩn, sắp theo tên tự nhiên (2 trước 10).
  - Giá chương: Miễn phí (VIP để P2).
  - Xem trước hiện đúng như người đọc thấy, kèm ghi chú "Chương chưa được đăng".
  - Hẹn giờ đăng (chương mới, nháp, đang hẹn): ô chọn ngày giờ theo giờ Việt Nam, sau hiện tại ít nhất 5 phút, tối đa 90 ngày. Chương lên site ở lượt đọc đầu tiên sau giờ hẹn (cron ngày làm lưới an toàn).
  - Nút dưới: Hủy, Lưu nháp (chương chưa đăng; lưu xong ở lại form sửa; chương đang hẹn về nháp), Đăng chương / Hẹn đăng (khi bật hẹn giờ) / Cập nhật chương.
  - Truyện chữ tự sao lưu tên, số, nội dung đang soạn trên máy (localStorage, sau 1 giây ngừng gõ). Mở lại thấy dải "Có bản chưa lưu" với Khôi phục / Bỏ; còn thay đổi chưa lưu thì trình duyệt hỏi trước khi rời trang.
- **Hạn mức mặc định** cho tác giả mới: ảnh 2 GB, audio 1 GB. Admin chỉnh được từng người.

### 6.13. Quản trị

- Thanh điều hướng khu quản trị (thêm 2026-12-19, chỉ admin): Tổng quan (`/quan-tri`), Truyện (`/quan-tri/truyen`), Thể loại (`/quan-tri/the-loai`), Thống kê (`/quan-tri/thong-ke`).
- 5 ô số liệu: Chờ xử lý (đơn tác giả + truyện chờ duyệt + nội dung bị báo cáo, kể cả chương bị báo lỗi từ 2026-12-19, + khiếu nại mở, thêm 2026-12-13), Người dùng, Truyện, Chương, Tác giả. Mỗi ô là link tới trang Thống kê (thêm 2026-12-19).
- Khung "Dung lượng gói miễn phí": Cloudflare R2 (ghi rõ phần ảnh và audio) / 10 GB, Database (Neon) / 0,5 GB, Lượt tải ảnh và audio hôm nay (Worker) / 100.000. Thanh chuyển màu cảnh báo khi vượt 90% và có dòng báo đang chặn loại upload nào.
- Bảng "Truyện chờ duyệt" (thêm 2026-12-13, spec `2026-12-13-dang-ky-tac-gia-duyet-truyen-design.md`): tên (link xem trang truyện), tác giả, thể loại, số chương, ngày tạo, ô 18+ để gắn nhãn khi tác giả quên (thêm 2026-12-13); nút Duyệt / Từ chối (hộp thoại bắt buộc nhập lý do). Cũ trước, 20 mục mỗi trang (2026-12-19; trước là 50 mục đầu).
- Bảng "Đơn đăng ký tác giả" (thêm 2026-12-13): tên, email, bút danh, giới thiệu, link tác phẩm mẫu, ngày gửi; nút Duyệt (thành tác giả, tên hiển thị không đổi; bút danh được chép sang hồ sơ nếu hồ sơ chưa có, thêm 2026-12-30) / Từ chối (bắt buộc lý do, gửi lại được sau 7 ngày). Hai bảng duyệt nằm trên bảng Người dùng; kết quả mỗi quyết định gửi thông báo hệ thống cho người liên quan.
- Bảng "Báo cáo" (thêm 2026-12-13, spec `2026-12-13-kiem-duyet-khieu-nai-design.md`): mỗi dòng một bình luận, review hoặc chương bị báo lỗi (loại "Chương", thêm 2026-12-19: nội dung "Chương n: tên", người viết là tác giả, chỉ có nút Đã sửa): loại, nội dung (200 ký tự, kèm số sao và 3 lý do mới nhất), người viết, truyện, lượt báo cáo, lần gần nhất; nhiều lượt trước. Nút Bỏ qua (xóa báo cáo) / Ẩn (hộp xác nhận vì xóa hẳn, có ô "Khóa bình luận của người viết 7 ngày").
- Bảng "Khiếu nại bản quyền" (thêm 2026-12-13): truyện, người gửi (tên trên email), nội dung kèm link bằng chứng, ngày gửi; nút Bác bỏ / Gỡ truyện (hộp xác nhận; truyện thành bị từ chối, tác giả nhận thông báo). Hai bảng này nằm sau hai bảng duyệt.
- Phân trang (thêm 2026-12-19): bốn hàng đợi (truyện chờ duyệt, đơn tác giả, báo cáo, khiếu nại) mỗi trang 20 dòng, nút Trước/Sau; mỗi bảng một tham số riêng (`duyet`, `don`, `baocao`, `khieunai`), các tham số khác giữ nguyên. Trang quá cuối hiện trang cuối.
- Bảng Người dùng: ô tìm theo tên hoặc email (thêm 2026-12-19), tên, email, vai trò, hạn mức (Ảnh · Audio), cột "Khóa bình luận đến" (giờ Việt Nam, kèm nút Gỡ khóa; không khóa hoặc đã hết hạn thì "—", thêm 2026-12-19), nút Cấp / Thu quyền tác giả. 10 dòng mỗi trang (`trang`).
- Bảng "Truyện có thể bị trùng": truyện, người đăng, tác giả, trùng với (kèm tác giả); chỉ để xem, không có nút (gỡ gộp truyện 2026-12-30).
- Điều hành viên (`mod`, thêm 2026-12-19): vào `/quan-tri` với tiêu đề "Kiểm duyệt", chỉ thấy Truyện chờ duyệt (không có ô 18+), Báo cáo và bảng Người dùng (chỉ ô tìm và nút Gỡ khóa). Không thấy ô số liệu, dung lượng, đơn tác giả, khiếu nại, truyện trùng, thanh điều hướng quản trị. Màn Tôi có mục "Kiểm duyệt". Các trang Truyện, Thể loại, Thống kê chỉ admin.
- Trang Truyện `/quan-tri/truyen` (thêm 2026-12-19): mọi truyện, mới tạo trước, 30 dòng mỗi trang; lọc theo tên hoặc tác giả (`q`), trạng thái duyệt (`duyet` = `cho|duyet|tu-choi|go`, `go` là bị gỡ do khiếu nại bản quyền) và 18+ (`tuoi` = `18|thuong`). Cột trạng thái: Đã duyệt, Chờ duyệt, Bị từ chối, Bị gỡ (bản quyền). Mỗi dòng: link Sửa, Chương (khu tác giả), ô 18+, ô BTV đề cử, Banner (hộp đặt/đổi/gỡ ảnh 3:1), Khôi phục (chỉ truyện bị gỡ; truyện công khai lại, tác giả nhận thông báo), Xóa (hộp xác nhận phải gõ đúng tên truyện).
- Banner trang chủ (thêm 2026-12-19): băng chuyền trang chủ (5 ô) lấy trước các truyện BTV đề cử có banner, theo thứ tự danh sách đề cử, rồi tới truyện hot, bỏ trùng.
- Trang Thể loại `/quan-tri/the-loai` (thêm 2026-12-19): danh sách theo thứ tự hiện ở menu và bộ lọc; nút Lên/Xuống, Đổi tên (đường dẫn không đổi), Xóa (bị chặn khi còn truyện dùng), form Thêm.
- Trang Thống kê `/quan-tri/thong-ke` (thêm 2026-12-19): bảng 30 ngày gần nhất theo giờ Việt Nam, mới nhất trên cùng: người dùng mới, truyện mới, chương đăng, bình luận, đánh giá, lượt đọc; mỗi ô có thanh ngang tỉ lệ với ngày cao nhất của cột. Dưới bảng: 10 truyện đọc nhiều nhất 7 ngày (gồm 18+).

### 6.14. Để làm khi dựng giao diện thật

Trạng thái đang tải (khung xương), trống, lỗi, trang 404 đã có thiết kế ở `2026-12-12-truyen-phong-cach-c-design.md` mục 6.7, 6.9. Còn lại: màn Thông báo (P1, giao diện dựng trước); màn Đăng ký và Quên mật khẩu.

## 7. Danh sách chức năng và mức ưu tiên

P0 = MVP để ra mắt · P1 = giữ chân người dùng · P2 = kiếm tiền · P3 = mở rộng.

**A. Tài khoản**
- P0: đăng ký, đăng nhập email và Google, quên mật khẩu, hồ sơ, avatar. Phân quyền: độc giả, tác giả/nhóm dịch, mod, admin.
- P2: đăng nhập Facebook, cấp độ/EXP, huy hiệu, điểm danh, theo dõi tác giả.

**B. Đọc truyện chữ**
- P0: cài đặt đọc, mục lục, chuyển chương, nhớ vị trí đọc (trên máy).
- P1: đồng bộ vị trí đọc theo tài khoản.
- P2: đọc offline, chống copy cơ bản (chữ: đã làm 2026-12-25 trên web và app, theo quyết định của chủ dự án).

**C. Đọc truyện tranh**
- P0: cuộn dọc, tải ảnh khi cuộn tới, tải trước chương sau, nén WebP 1 cỡ.
- P1: lật trang, zoom, đọc phải→trái (đã làm 2026-12-13, xem 6.9).
- P2: server ảnh dự phòng.

**D. Audio**
- P1: tác giả tải tệp audio cho từng chương (nén MP3 64kbps mono trên trình duyệt, tối đa 30MB/tệp, hạn mức audio riêng). Màn nghe riêng: tua, lùi/tới 15 giây, tốc độ, hẹn giờ tắt, tự chuyển chương, nhớ vị trí nghe.
- P2: trình phát nhỏ để nghe tiếp khi chuyển màn khác, phát khi tắt màn hình (Media Session API).
- Không làm giọng máy đọc chữ (Web Speech, TTS cloud): chủ dự án đã bỏ.

**E. Khám phá**
- P0: trang chủ, thể loại, tag, bộ lọc, tìm không dấu, gợi ý khi gõ.
- P1: bảng xếp hạng ngày/tuần/tháng.
- P3: gợi ý theo sở thích.

**F. Tủ truyện và thông báo**
- P0: theo dõi, đánh dấu, lịch sử đọc.
- P1: thông báo chương mới trên web.
- P2: thông báo đẩy (push), email tóm tắt hằng ngày (đã làm 2026-12-22; email chờ chủ dự án đặt SMTP).

**G. Cộng đồng**
- P1: bình luận theo truyện và theo chương, trả lời, like, đánh giá sao, review, báo lỗi chương.
- P2: phiếu đề cử.
- P3: diễn đàn.

**H. Khu vực tác giả / nhóm dịch**
- P0: tạo truyện, đăng chương chữ (trình soạn thảo), đăng chương tranh (kéo thả nhiều ảnh, sắp xếp). Chỉ tài khoản được admin cấp quyền tác giả mới dùng được. Có hạn mức dung lượng cho mỗi tác giả.
- P1: mở đăng ký tác giả công khai (có duyệt), nháp, hẹn giờ đăng, nhập hàng loạt (zip ảnh, txt/docx), tải tệp audio cho chương chữ (đổi tệp, xóa tệp).
- P2: thống kê lượt xem (đã làm 2026-12-30, xem 6.12) và doanh thu (chờ ví xu), tên nhóm ở mục Tác giả (đã làm 2026-12-30; mỗi truyện vẫn do một tài khoản quản lý, không làm nhóm nhiều thành viên), đặt giá chương VIP.

**I. Thanh toán**
- P2: ví xu (VietQR/SePay, MoMo, ZaloPay, VNPay), mở khóa chương VIP, gói VIP tháng, donate, quảng cáo, lịch sử giao dịch.
- P3: chia doanh thu, rút tiền cho tác giả, in-app purchase.

**J. Quản trị**
- P0: quản lý người dùng, truyện, chương, thể loại. Cấp và thu quyền tác giả. Xóa truyện, xem truyện trùng tên (gỡ gộp truyện 2026-12-30). Theo dõi dung lượng đã dùng so với giới hạn miễn phí, chỉnh hạn mức cho từng tác giả.
- P1: trang thống kê tổng quan, duyệt truyện, kiểm duyệt bình luận, xử lý báo cáo, khiếu nại bản quyền, banner trang chủ.
- P2: quản lý giao dịch, hoàn tiền, nhật ký thao tác của admin.

**K. Nền tảng**
- P0: SEO (SSR, đường dẫn đẹp, sitemap, meta), responsive, sáng/tối/theo hệ thống, đổi màu nhấn, sao lưu, theo dõi lỗi.
- P1: PWA, chống cào dữ liệu, rate limit, chống spam, thống kê truy cập, gắn nhãn 18+. (Làm 2026-12-19: chống cào, chống spam, Cloudflare Web Analytics khi có `NEXT_PUBLIC_CF_BEACON_TOKEN`; xem kế hoạch `2026-12-19-kham-pha-doc-chong-cao.md`.)
- P3: app iOS/Android, đa ngôn ngữ.

## 8. Thực thể dữ liệu chính (phác thảo)

User (có hạn mức và dung lượng đã dùng), Account/Session (Auth.js), Role. Story (một chủ sở hữu duy nhất là user hoặc nhóm, loại chữ/tranh, trạng thái, slug duy nhất), Genre, Tag, StoryGenre, StoryTag. Chapter (số chương, tiêu đề, nội dung chữ hoặc danh sách ảnh, giá xu, thời điểm đăng). ChapterImage (khóa R2, rộng, cao). ChapterAudio (khóa R2, độ dài giây, dung lượng). Follow, ReadingProgress, ListeningProgress (chương, vị trí giây), ReadingHistory. Comment, Rating, Report. Từ P2 thêm: Wallet, Transaction, ChapterUnlock, Subscription.

Builder tự chi tiết hóa schema.

## 9. Kế hoạch tổng

**Thứ tự làm (chủ dự án chốt):** bản mẫu giao diện (xong) → giao diện web thật với dữ liệu giả và thiết kế API → chủ dự án duyệt → làm backend và nối giao diện với API thật → app iOS/Android (P3).

- Thiết kế API: `docs/superpowers/specs/2026-12-10-truyen-api-design.md`.
- Kế hoạch giai đoạn giao diện web: `docs/superpowers/plans/2026-12-10-truyen-web-fe-mock.md`. Giai đoạn này làm bước 1, 2, 6 (phần Sentry để sau), 7 của Giai đoạn 0. Bước 3, 4, 5, 8 làm ở giai đoạn backend.

**Giai đoạn 0: Khởi tạo**
1. Tạo git repo, Next.js + TypeScript + Tailwind + shadcn/ui, ESLint/Prettier, cấu trúc thư mục.
2. Hệ thống theme: CSS variables, sáng/tối/theo hệ thống, 3 màu nhấn.
3. Kết nối Neon và Drizzle, tạo migration đầu tiên.
4. Cấu hình R2: bucket, CORS cho presigned upload, Worker phục vụ ảnh trên `*.workers.dev`.
5. Auth.js (email + Google) và phân quyền.
6. Sentry, Cloudflare Analytics, file `.env.example`.
7. Deploy lên Vercel, CI chạy lint, typecheck và test.
8. Dockerfile (để sẵn cho lúc chuyển lên VPS).

**P0 · MVP** (theo mốc)
- M1: Truyện và chương. CRUD trong khu tác giả và admin, upload ảnh (WebP trên trình duyệt → presigned URL → R2), hạn mức và chặn upload.
- M2: Trang chủ, trang thể loại, tìm kiếm không dấu, SEO.
- M3: Trang truyện, trình đọc chữ, trình đọc tranh.
- M4: Tủ truyện, lịch sử, nhớ vị trí đọc.
- M5: Admin cơ bản, sao lưu, ra mắt.

**P1:** bình luận, đánh giá, xếp hạng, thông báo trên web, audio do tác giả tải lên và màn nghe, PWA, kiểm duyệt, khiếu nại bản quyền, chống spam, 18+, nháp/hẹn giờ/nhập hàng loạt, lật trang.

**P2:** mua tên miền + redirect 301 → chuyển lên VPS → ví xu, chương VIP, gói VIP, donate, quảng cáo → trình phát nhỏ, nghe khi tắt màn hình → push/email → thống kê tác giả, nhóm dịch.

**P3:** chia doanh thu và rút tiền, app Expo + in-app purchase, gợi ý cá nhân hóa, diễn đàn, đa ngôn ngữ.

Kế hoạch chi tiết viết riêng cho từng giai đoạn, ngay trước khi bắt tay làm giai đoạn đó.

## 10. Để builder tự quyết

Cấu trúc thư mục, schema chi tiết, thư viện trình soạn thảo cho chương chữ, cách tổ chức cache/ISR, chiến lược test, cách đặt tên.

**Các lựa chọn builder đã tự quyết (chủ dự án kiểm tra lại):**
- Ảnh chỉ 1 cỡ, không giữ ảnh gốc, chuyển WebP trên trình duyệt, upload bằng presigned URL.
- Đăng nhập bằng email + mật khẩu (vì có chức năng quên mật khẩu).
- Ảnh được phục vụ qua Worker trên `workers.dev`, không qua `r2.dev`.
- Chặn upload khi dùng tới khoảng 90% giới hạn miễn phí.
- Canonical URL lấy từ biến `SITE_URL`.
