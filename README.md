# Truyện Ơi

Web đọc truyện (Next.js App Router, TypeScript, Tailwind v4, shadcn/ui).

## Chạy thử

```bash
pnpm i
cp .env.example .env.local
node scripts/gen-mock-audio.mjs   # tạo public/mock/audio/sample.wav cho trang nghe
pnpm dev
```

### Biến môi trường

- `MOCK=1`: máy chủ dùng dữ liệu giả trong `src/server/mock/` (chưa có backend thật). Chế độ này cũng bật khối đổi vai trò và đăng nhập giả, và cookie `mock_role` chỉ có tác dụng khi chế độ này bật. Không đặt biến thì mặc định là bật.
- `SITE_URL`: địa chỉ gốc của site, dùng cho canonical, sitemap và robots. Bản deploy đặt `https://<tên>.vercel.app`; nếu bỏ trống thì dùng `http://localhost:3000`.

### Đổi vai trò giả

Cookie `mock_role` nhận `reader`, `author` hoặc `admin`. Cách đổi: vào `/toi`, khối "Đổi vai trò (chỉ bản dữ liệu giả)", hoặc dùng đăng nhập giả ở `/dang-nhap`. Không có cookie nghĩa là khách.

### Danh sách đường dẫn để duyệt

| Đường dẫn | Màn | Vai trò cần |
| --- | --- | --- |
| `/` | Trang chủ | khách |
| `/kham-pha` (thêm `?list=hot`, `done`, `comic`, `audio`...) | Khám phá, bộ lọc, lưới/danh sách | khách |
| `/truyen/kiem-tam-van-dao` | Trang truyện | khách |
| `/truyen/kiem-tam-van-dao/binh-luan` | Bình luận | khách (gửi bình luận cần đăng nhập) |
| `/truyen/kiem-tam-van-dao/chuong/1` | Đọc chữ | khách |
| `/truyen/hai-tac-bien-suong/chuong/1` (truyện tranh) | Đọc tranh | khách |
| `/truyen/kiem-tam-van-dao/nghe/305` | Nghe audio (chương có audio) | khách |
| `/dang-nhap`, `/dang-ky`, `/quen-mat-khau` | Tài khoản | khách |
| `/tu-truyen` | Tủ truyện | reader trở lên |
| `/toi` | Tôi, giao diện; khối đổi vai trò hiện cho cả khách ở bản dữ liệu giả | khách |
| `/thong-bao` | Thông báo | reader trở lên |
| `/tac-gia` và các trang con (`/tac-gia/truyen/moi`, `/tac-gia/truyen/kiem-tam-id`, `/tac-gia/truyen/kiem-tam-id/sua`, `/tac-gia/truyen/kiem-tam-id/chuong/moi`, `/tac-gia/chuong/kiem-tam-id:1/sua`; id truyện là `<slug rút gọn>-id`, id chương là `<id truyện>:<số chương>`) | Khu tác giả | author |
| `/quan-tri` | Quản trị | admin |
| `/sitemap.xml`, `/robots.txt` | SEO | khách |

SEO: trang cá nhân, tác giả, quản trị và đăng nhập có `noindex`; `robots.txt` chặn `/api`, `/tac-gia`, `/quan-tri`, `/toi`, `/tu-truyen`; sitemap gồm trang chủ, Khám phá và mọi trang truyện (không có chương).

### Lưu ý khi chạy thật

- Vercel: dữ liệu giả nằm trong bộ nhớ của từng instance serverless và mất khi cold start, nên theo dõi, bình luận và thay đổi ở trang quản trị có thể không giữ lại, hoặc khác nhau giữa các lần tải. Giới hạn body 4,5 MB của Vercel chặn tải lên audio giả lớn hơn mức đó.
- Cookie `mock_role` có cờ `secure` khi `NODE_ENV=production`, nên trình duyệt bỏ nó qua HTTP thường. Ví dụ `pnpm start` rồi mở từ điện thoại qua `http://<IP máy>:3000` sẽ không đổi được vai trò. Dùng `pnpm dev` hoặc HTTPS (như bản Vercel). Cố ý không nới cờ này ở production.

## Lệnh

- `pnpm dev`: chạy dev tại http://localhost:3000
- `pnpm build`: build production
- `pnpm lint`: ESLint
- `pnpm typecheck`: kiểm tra kiểu TypeScript
- `pnpm test`: test đơn vị (Vitest)
- `pnpm e2e`: test e2e (Playwright). Lệnh tự `pnpm build` rồi chạy server production ở cổng 3100 với `SITE_URL=http://localhost:3000`, nên không đụng `pnpm dev` đang chạy. Nếu đặt `CI=1` thì bước build bị bỏ qua và chỉ chạy `pnpm start`, nên phải `pnpm build` trước. Lần đầu cần `pnpm exec playwright install chromium`.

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

## Bước tiếp theo (chủ dự án)

Tạo repo GitHub và project Vercel (gói Hobby) với biến `MOCK=1`, `SITE_URL=https://<tên>.vercel.app` để xem trên điện thoại thật. Người dựng không tự tạo tài khoản hay project.
