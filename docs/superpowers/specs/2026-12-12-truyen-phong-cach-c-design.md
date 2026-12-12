# Thiết kế: Phong cách giao diện C "Mềm & Tươi"

Ngày: 2026-12-12. Bổ sung cho spec nền tảng `2026-12-09-truyen-platform-design.md` mục 6. Khi hai tài liệu khác nhau thì theo tài liệu này.

## 1. Mục đích

Giao diện hiện tại đúng spec từng màn nhưng chưa có phong cách riêng, và mỗi màn tự đặt lề, bo góc, cỡ chữ theo kiểu riêng (ví dụ trang chủ lệch lề với header vì header, banner và các phần mỗi khối dựng khung 1120px một cách). Người dùng muốn **một** phong cách hợp với Truyện Ơi, áp nhất quán cho mọi phần giao diện, có thể dùng thành phần của Lucian UX/UI.

Phong cách đã chọn là **C · Mềm & Tươi**: nền sáng ngả xám xanh, khối nổi màu trắng, bo góc lớn, bóng mềm, thẻ thể loại mỗi loại một màu, chữ tiêu đề đậm. Bản phác đã duyệt nằm ở `.superpowers/brainstorm/3026-1797047866/content/` (`phong-cach.html`, `c-ap-dung.html`, `c-container.html`).

## 2. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Mọi màn (app và web, sáng và tối, 3 màu nhấn) dùng cùng một bộ luật: container, khoảng cách, màu, bóng, bo góc, chữ, chuyển động, thành phần dùng chung.
- Mỗi giá trị chỉ khai báo ở một chỗ (biến theme hoặc một lớp dùng chung). Đổi một giá trị thì mọi màn đổi theo.
- Lấp các phần còn sơ sài: thông báo nổi (toast), khung xương, trạng thái trống, lỗi, 404.

**Không làm**
- Không đổi bố cục, thứ tự phần, chức năng hay nội dung của từng màn trong spec 6.3–6.13, trừ các chỗ ghi ở mục 8.
- Không đổi logo, phông, bộ icon, 3 màu nhấn, chế độ sáng/tối/theo hệ thống.
- Không đổi nền đọc của trình đọc chữ và truyện tranh (spec 6.7, 6.9).
- Không thay shadcn/Radix bằng Lucian.

**Phản mục tiêu** (xảy ra là hỏng, dù chạy được)
- Còn khối nào tự đặt lề ngang riêng, khiến mép nội dung lệch nhau.
- Mã màu, bo góc, bóng viết thẳng trong component thay vì lấy từ biến theme.
- Chế độ tối trông như chế độ sáng bị đảo màu: bóng đen trên nền đen, khối nổi không phân biệt được với nền.
- Màu thể loại hoặc chữ phụ dưới tương phản 4.5:1.
- Chuyển động làm phiền khi đọc lâu, hoặc chạy khi người dùng bật giảm chuyển động.

## 3. Ràng buộc

Từ `AGENTS.md`, giữ nguyên:
- Màu chỉ lấy từ CSS variables; mỗi token có màu khai báo ở cả `:root` và `[data-theme="dark"]`.
- Dùng primitive shadcn trong `src/components/ui/` trước khi tự viết.
- Icon chỉ dùng `@phosphor-icons/react`.
- Không bỏ chỉ báo focus. Vùng chạm ≥ 44px trên màn cảm ứng. Nút icon có `aria-label`.
- Test e2e là hợp đồng: test đỏ thì sửa component, không sửa test cho xanh.
- File `.ts`/`.tsx` quá khoảng 500 dòng thì tách.

Từ Lucian UX/UI (`references/porting.md` của skill): CSS của phần tử giữ dạng CSS thường, scope dưới `.uNNN`, không viết lại thành lớp Tailwind; giữ nguyên kích thước, bo góc, thời lượng, đường cong chuyển động; giữ dòng giấy phép MIT ở đầu file; chỉ dùng mã lấy bằng lệnh `get`, không tự dựng lại từ mô tả.

## 4. Các phương án đã cân nhắc

1. **Gom C vào biến theme, chỉnh lại thành phần đang có, Lucian chỉ lấp chỗ trống.** Đổi ít nhất, giữ luật shadcn, giữ khả năng bàn phím và trình đọc màn hình của Radix, test e2e ít vỡ. Đổi lại Lucian chỉ góp vài thành phần.
2. **Ưu tiên Lucian, thay mọi thành phần có bản tương ứng.** Đậm chất Lucian hơn, nhưng phải viết lại từng phần tử HTML/JS sang React, mất hỗ trợ bàn phím và giữ tiêu điểm của Radix, phải bỏ luật shadcn, và bảng màu giấy ấm của Lucian ngược với C nên vẫn phải tô lại.
3. **Vẽ lại bản mẫu HTML cho đủ mọi màn rồi mới đưa vào code.** Có bản nhìn trọn vẹn trước, nhưng thêm một vòng dài và phải chép sang code thêm một lần.

**Đã chọn phương án 1.** Người dùng đồng ý, kèm yêu cầu có một bản demo phong cách C để xem trước khi áp vào app (mục 10).

## 5. Đã chốt với người dùng

- Phong cách C, một kiểu cho mọi màn.
- Lề ngang trên web là **24px** (không còn 28px ở bất kỳ đâu).
- Dùng **một container chung**; không khối nào tự đặt lề ngang.
- Được dùng thành phần Lucian UX/UI ở chỗ phù hợp.

## 6. Hệ thống thiết kế

### 6.1. Container và lưới

Một lớp tiện ích duy nhất trong `src/app/globals.css`:

```css
@utility container-page {
  width: 100%;
  max-width: 1168px;               /* nội dung tối đa 1120px + 2 × 24px */
  margin-inline: auto;
  padding-inline: 16px;            /* app */
  @media (width >= 48rem) { padding-inline: 24px; }   /* web, từ 768px */
}
```

- "1120px" từ nay là bề rộng **nội dung**, không tính lề.
- Mọi màn bọc nội dung trong `container-page`. Header, footer, menu dưới có nền trải hết màn hình; nội dung bên trong nằm trong `container-page`.
- Bên trong container, không khối nào có `px-*`, `mx-*` hay `md:px-*` để tạo lề trang. Lề bên trong một thẻ (padding của card) thì được.
- **Ngoại lệ duy nhất:** rail cuộn ngang trên app tràn ra mép màn hình đúng bằng lề container (`-mx-4 px-4 scroll-px-4`) để cuộn được tới mép, nhưng thẻ đầu và điểm dừng khi cuộn luôn ở mép nội dung. Trên web rail là lưới, không tràn.
- Trình đọc chữ và truyện tranh: cột nội dung có bề rộng riêng theo cài đặt "Khung đọc" (spec 6.7, 6.9), căn giữa; thanh trên của trình đọc dùng `container-page`.
- Khu tác giả và quản trị dùng cùng container (hiện không có footer, giữ nguyên).
- **Đổi ngày 2026-12-13 (chủ dự án):** khu tác giả (`/tac-gia/*`), quản trị, thông báo và Tôi bỏ giới hạn 1120px: `SiteChrome` đặt `--page-max: none` nên header, nội dung và footer của các màn này cùng trải từ lề tới lề (lề 16/24px giữ nguyên). Nội dung bên trong không còn khung hẹp: truyện của tác giả là lưới thẻ, danh sách chương 2 cột từ `xl`, form truyện 2 cột (bìa trái, trường phải), Tôi 2 cột (hồ sơ và mục tài khoản trái, giao diện phải). App không đổi.
- Mã hiện có cần bỏ: `md:mx-auto md:max-w-[1120px]` ở từng màn và các `md:px-7`, `md:p-7`, `md:mx-7`, `md:gap-7` dùng làm lề trang (trang chủ, header, footer, trang truyện, khám phá, bình luận, tủ truyện…).

### 6.2. Khoảng cách

- Khoảng cách giữa các khối chỉ dùng các bước **4 · 8 · 12 · 16 · 24 · 32 · 48** px (lớp Tailwind 1, 2, 3, 4, 6, 8, 12).
- Banner cách header: 16 (app) / 24 (web).
- Tiêu đề phần cách khối phía trên: 24 (app) / 32 (web); cách nội dung của phần: 12.
- Khe giữa thẻ trong lưới: 12 (app) / 16 (web). Rail cuộn ngang trên app giữ khe 16, bằng lề container, để thẻ đã cuộn qua không lòi ra ở mép trái (test e2e `app: thẻ trong rail canh lề trang 16px, kể cả sau khi cuộn`).
- Padding trong thẻ: 12 (thẻ nhỏ, dòng truyện) hoặc 16 (thẻ lớn, bảng, khung).
- Bên trong thành phần nhỏ (nút, chip, ô nhập) được dùng bước nhỏ hơn như hiện tại.

### 6.3. Màu

**Nền và khối nổi** (thay bảng trong spec 6.1; các token khác giữ nguyên giá trị):

| Token | Vai trò mới | Sáng | Tối |
|---|---|---|---|
| `--bg` | nền trang | `#f5f6fb` (cũ `#ffffff`) | `#0b0c14` (giữ) |
| `--sf` | khối nổi: header, thẻ, ô nhập, bảng trượt, menu dưới | `#ffffff` (cũ `#f4f5fa`) | `#161827` (cũ `#151726`) |
| `--sf2` | vùng lõm: rãnh segmented, thanh tiến độ, khung xương, nền chờ ảnh | `#eef0f7` (cũ `#e6e8f2`) | `#20233a` (cũ `#22253a`) |
| `--bd` | viền | `#e6e8f2` (cũ `#e7e9f1`) | `#262a42` (cũ `#24273d`) |

`--fg`, `--mu`, `--acb`, `--ac`, `--acs`, `--brand`, `--destructive` giữ nguyên. Vì `--bg` và `--sf` đổi vai trò, mọi chỗ đang dùng `bg-bg` cho khối nổi (header, nút đang chọn trong segmented…) và `bg-sf` cho vùng lõm phải rà lại theo bảng trên.

Biến của shadcn trỏ lại cho khớp vai trò mới:
- `--background` → `--bg`.
- `--card` và `--popover` → `--sf`.
- `--secondary` và `--muted` → `--sf2`.
- `--input` → `--bd`.
- `--accent` và `--accent-foreground` giữ như cũ.
- Biến sidebar: `--sidebar` → `--sf`.

Kiểm tra tương phản đã chạy: `--mu` trên `--bg` sáng 5.65, trên `--sf` sáng 6.09; `--mu` trên `--sf` tối 7.23; chữ trắng trên `--acb` 6.29 / 5.48 / 5.18 (chàm / xanh ngọc / cam đất).

**Màu thể loại** (mới). Chỉ dùng cho thẻ thể loại; màu nhấn vẫn dành cho hành động. Luật "chỉ một màu nhấn" trong spec 6.1 sửa thành: "một màu nhấn cho hành động và trạng thái chọn; màu thể loại chỉ dùng trên thẻ thể loại".

| Tông | `--g{n}-bg` sáng | `--g{n}-fg` sáng | tương phản | `--g{n}-bg` tối | `--g{n}-fg` tối | tương phản |
|---|---|---|---|---|---|---|
| 1 ngọc | `#e0f5ee` | `#0a7457` | 5.06 | `#0e2f26` | `#6ee7b7` | 9.48 |
| 2 hồng | `#fde7f1` | `#b4236a` | 5.27 | `#3a1228` | `#f9a8d4` | 8.93 |
| 3 đỏ | `#fdecea` | `#b42318` | 5.75 | `#3b1412` | `#fca5a5` | 8.55 |
| 4 cam | `#fef3e2` | `#985606` | 5.21 | `#3a2608` | `#fcd34d` | 9.97 |
| 5 trời | `#e3f1fd` | `#1a62a3` | 5.50 | `#0e2740` | `#93c5fd` | 8.42 |
| 6 tím | `#f1eafe` | `#6d3fc0` | 5.75 | `#2a1b4a` | `#c4b5fd` | 8.40 |

Gán cố định theo slug cho 13 thể loại hiện có: Tiên hiệp 1, Huyền huyễn 6, Kiếm hiệp 5, Ngôn tình 2, Đô thị 5, Học đường 4, Hành động 3, Phiêu lưu 4, Kỳ ảo 6, Kinh dị 3, Trinh thám 6, Hài hước 4, Đời thường 1. Thể loại khác (thêm sau trong DB) lấy tông theo băm slug, chia dư 6. Hàm gán đặt ở một chỗ (ví dụ `src/lib/genre-tone.ts`) và có unit test.

**Bóng** (mới, khai báo cả sáng và tối):

| Token | Dùng cho | Sáng | Tối |
|---|---|---|---|
| `--sh-1` | ô nhập, nút icon, segmented đang chọn | `0 2px 8px rgb(30 34 90 / .08)` | `none` |
| `--sh-2` | bìa truyện | `0 8px 18px -8px rgb(30 34 90 / .35)` | `0 8px 18px -10px rgb(0 0 0 / .9)` |
| `--sh-3` | thẻ, banner, bảng trượt, hộp thoại, thanh công cụ nổi | `0 12px 30px -12px rgb(30 34 90 / .22)` | `none` |

Ở chế độ tối, khối nổi phân biệt với nền bằng `--sf` sáng hơn `--bg` và viền 1px `--bd`, thay cho bóng. Nút chính có bóng nhuốm màu nhấn: `0 6px 14px -6px color-mix(in oklch, var(--acb) 70%, transparent)`, nên tự đổi theo 3 màu nhấn.

### 6.4. Bo góc

Đặt lại thang `--radius-*` trong `@theme` bằng giá trị cố định (không tính từ `--radius` nữa), để lớp có sẵn của shadcn tự theo:

| Lớp | Giá trị | Dùng cho |
|---|---|---|
| `rounded-sm` | 8px | huy hiệu nhỏ, nhãn "Chương N" |
| `rounded-md` | 12px | nút nhỏ, ô bên trong segmented, bìa nhỏ trong dòng truyện |
| `rounded-lg` | 14px | nút, ô nhập, ô tìm, nút icon |
| `rounded-xl` | 16px | bìa truyện, ô lối tắt |
| `rounded-2xl` | 20px | thẻ, khung, bảng, popover, thanh công cụ nổi |
| `rounded-3xl` | 24px | banner, bảng trượt, hộp thoại, thẻ đăng nhập |
| `rounded-full` | | chip, thẻ thể loại, avatar, thanh tiến độ |

Bỏ mọi giá trị viết tay kiểu `rounded-[10px]`.

### 6.5. Chữ

- Be Vietnam Pro cho giao diện, Lora chỉ cho nội dung truyện chữ (giữ).
- Thang cỡ chữ (px): 11 · 12 · 13 · 14 · 16 · 18 · 20 · 24 · 28. Khai báo thành token trong `@theme` (ví dụ `--text-caption: 12px`) thay cho các giá trị viết tay `text-[11.5px]`, `text-[13px]`…
- Tiêu đề: đậm 800, giãn chữ −0.02em.
  - Tiêu đề phần: 18 (app) / 20 (web).
  - Tên truyện ở trang truyện: 20 (app) / 28 (web).
  - Tiêu đề màn (khu tác giả, quản trị, đăng nhập): 20 (app) / 24 (web).
- Chữ thường: 13 (app) / 14 (web). Tên truyện trên thẻ: 13, đậm 700. Chữ phụ: 11–12, màu `--mu`.

### 6.6. Chuyển động

- Đường cong: `--ease: cubic-bezier(.2,.8,.2,1)` cho chuyển trạng thái; `--spring: cubic-bezier(.34,1.45,.64,1)` cho phản hồi khi bấm (nút, chip, theo dõi). Lấy từ token của Lucian để phần tử Lucian và phần tự viết chuyển động giống nhau.
- Thời lượng: 150ms (hover, bấm), 250ms (mở/đóng popover, đổi tab), 400ms (bảng trượt, hộp thoại).
- Hover trên web: thẻ và bìa nâng 2px và bóng đậm lên một mức.
- Bấm: nút co còn 0.97 rồi bật lại theo `--spring`.
- `prefers-reduced-motion: reduce`: tắt nâng, co giãn, trượt; chỉ giữ đổi màu.
- Trình đọc không có chuyển động trang trí.

### 6.7. Thành phần dùng chung

Mỗi thành phần chỉnh một lần, các màn tự đổi theo.

- **Nút** (`ui/button.tsx`): cao 44px trên app, 40px trên web (44 khi `pointer: coarse`), `rounded-lg`, chữ 700.
  - Biến thể `default`: nền `--acb`, chữ trắng, bóng nhuốm màu nhấn.
  - Biến thể `secondary`: nền `--acs`, chữ `--ac`.
  - Biến thể `outline`: nền `--sf`, viền `--bd`.
  - Biến thể `ghost`: giữ.
  - Biến thể `destructive`: giữ, đổi bo góc.
  - Kích cỡ `sm` (36px) và `xs` (28px) giữ cho chỗ chật trên web, nhưng lên 44px khi `pointer: coarse`. Kích cỡ `lg` là 48px, dùng cho nút chính ở trang truyện và thẻ đăng nhập.
- **Nút icon:** 44×44 (app), 36×36 (web, 44 khi `pointer: coarse`), `rounded-lg`. Trên header: nền `--sf2` khi hover. Trên thẻ: nền `--sf` kèm `--sh-1`.
- **Ô nhập, ô tìm** (`ui/input.tsx`, `ui/textarea.tsx`): nền `--sf`, `rounded-lg`, cao 44, `--sh-1` ở chế độ sáng, viền `--bd` ở chế độ tối. Focus là viền 2px `--ac`.
- **Chip lọc** (`common/Chip.tsx`): `rounded-full`. Chưa chọn: nền `--sf`, `--sh-1`. Đã chọn: nền `--acs`, chữ `--ac` (thay cho nền `--acb` chữ trắng như hiện tại). Chip xóa được có dấu ×.
- **Thẻ thể loại** (`story/GenreTags.tsx`): `rounded-full`, chữ 12 đậm 600, màu theo tông ở mục 6.3.
- **Segmented và tab:** rãnh nền `--sf2`, `rounded-lg`, đệm 4px; mục đang chọn nền `--sf`, `rounded-md`, `--sh-1`, chữ 700. Tab Radix ở trang truyện và tủ truyện chuyển từ kiểu gạch chân sang kiểu này, vẫn dùng `ui/tabs.tsx`.
- **Thẻ:** nền `--sf`, `rounded-2xl`, `--sh-3` (tối: viền `--bd`). Dùng cho thẻ bình luận, ô số liệu, dòng truyện ở Khám phá và Tủ truyện, khung trong khu tác giả và quản trị.
- **Bìa** (`story/Cover.tsx`): `rounded-xl`, `--sh-2`, nền chờ `--sf2`. Bìa nhỏ trong dòng truyện dùng `rounded-md`.
- **Thẻ truyện** (`story/StoryCard.tsx`): bìa, tên 13/700, dòng phụ 11–12 `--mu`. Hover web: nâng 2px.
- **Thanh tiến độ:** rãnh `--sf2`, phần đã đi `--ac`, `rounded-full`, cao 4px (6px ở khu tác giả và quản trị).
- **Bảng trượt, hộp thoại, popover** (`ui/sheet.tsx`, `ui/dialog.tsx`, `ui/popover.tsx`, `common/BottomSheet.tsx`): nền `--sf`, `--sh-3`. Bảng trượt bo `rounded-t-3xl`, hộp thoại `rounded-3xl`, popover `rounded-2xl`. Lớp phủ giữ như hiện tại.
- **Header:** nền `--sf`, viền dưới `--bd`, nội dung trong `container-page`. Mục menu đang chọn: nền `--acs`, chữ `--ac`, `rounded-full`.
- **Menu dưới (app):** nền `--sf`, viền trên `--bd`. Mục đang chọn: icon tô đặc, màu `--ac`.
- **Footer (web):** nền `--sf2`, viền trên `--bd`, nội dung trong `container-page`.
- **Khung xương** (`common/Skeleton.tsx`): nền `--sf2`, bo góc theo thứ nó thay chỗ, ánh quét theo phần tử Lucian #439 (mục 6.9).
- **Trạng thái trống, lỗi** (`common/EmptyState.tsx`, `app/error.tsx`, `app/not-found.tsx`): icon trên ô `rounded-2xl` nền `--acs`, tiêu đề 16/700, mô tả `--mu`, nút hành động. Phần tử Lucian dùng ở đâu xem mục 6.9.
- **Toast** (mới): nổi ở đáy (app, phía trên menu dưới) hoặc góc dưới phải (web), nền `--sf`, `rounded-2xl`, `--sh-3`; có `role="status"`. Một provider đặt ở layout gốc, thành phần gọi qua một hook. Toast bổ sung chứ không thay các dòng trạng thái `role="status"` đang có, để test e2e hiện tại vẫn đúng.

### 6.8. Áp vào từng màn

Các màn giữ nội dung và bố cục theo spec 6.3–6.13; dưới đây chỉ ghi phần thay đổi.

- **Trang chủ (6.3):**
  - Banner `rounded-3xl`, `--sh-3`. Thêm thẻ nhỏ ở góc dưới trái ghi thể loại · số chương và tên truyện; spec 6.3 trước đây ghi "chỉ hiện ảnh banner".
  - Ô lối tắt giữ kiểu icon trên ô `rounded-xl` nền `--acs`.
  - Thẻ bình luận mới theo kiểu thẻ ở 6.7.
- **Khám phá (6.4):**
  - Ô tìm nổi.
  - Chip lọc đang bật có nền `--acs`.
  - Dạng danh sách: mỗi dòng truyện là một thẻ, bìa 96px `rounded-md`.
  - Dạng lưới: theo thẻ truyện.
  - Không có kết quả: trạng thái trống theo Lucian #092 (mục 6.9).
- **Trang truyện (6.5):**
  - 3 ô số liệu thành thẻ.
  - Nút chính, Theo dõi và tai nghe theo kiểu nút ở 6.7. Thanh dưới đáy trên app: nền `--sf`, viền trên.
  - Tab Thông tin / Chương theo kiểu segmented.
  - Danh sách chương nằm trong một thẻ, các dòng ngăn bằng viền `--bd`.
- **Bình luận (6.6):** dòng bình luận giữ dạng danh sách. Ô viết dính đáy có nền `--sf`, ô nhập bo `rounded-lg`.
- **Đọc chữ, đọc tranh (6.7, 6.9):**
  - Nền đọc giữ nguyên.
  - App: thanh dưới thành thanh viên nổi, nền `--sf`, `rounded-2xl`, `--sh-3`, cách mép 16px.
  - Web: nút tròn giữa mép phải, các khung nổi bo `rounded-2xl`.
  - Thanh trên giữ, nội dung trong `container-page`.
- **Nghe (6.8):**
  - Bìa lớn `rounded-2xl`, `--sh-2`.
  - Nút phát là hình tròn nền `--acb`, có bóng nhuốm màu nhấn.
  - Thanh tua: rãnh `--sf2`, núm `--ac`.
  - Tốc độ và hẹn giờ là chip.
- **Tủ truyện (6.10):** tab theo kiểu segmented. Mỗi dòng là thẻ, có thanh tiến độ.
- **Tôi (6.11):** khung Giao diện là thẻ. Danh sách mục gom trong một thẻ, ngăn bằng viền.
- **Đăng nhập, đăng ký, quên mật khẩu (6.11):** thẻ giữa màn, nền `--sf`, `rounded-3xl`, `--sh-3`, trên nền `--bg`. Nút Google là `outline`.
- **Khu tác giả (6.12):**
  - Ô số liệu và các khung là thẻ. Bảng nằm trong thẻ, hàng tiêu đề nền `--sf2`.
  - Vùng kéo thả ảnh: viền nét đứt, `rounded-2xl`.
  - Nút "Đăng chương" dùng hiệu ứng nạp-xong theo Lucian #438.
- **Quản trị (6.13):**
  - Ô số liệu và bảng như khu tác giả.
  - Thanh dung lượng chuyển sang `--destructive` khi vượt 90%, như spec.

### 6.9. Lucian UX/UI

Phần tử đã chọn (mã lấy từ `node <skill-dir>/scripts/lucian-uxui.mjs search`; khi dựng phải `get` đúng mã này rồi port theo `references/porting.md`):

| Mã | Tên | Dùng ở |
|---|---|---|
| #435 | Toast notifications | toast toàn app: theo dõi / bỏ theo dõi, gửi báo cáo, đăng bình luận, lưu truyện/chương, lỗi khi gọi API |
| #439 | Skeleton card | khung xương của thẻ truyện, dòng truyện, thẻ bình luận |
| #092 | Empty search that loosens filters | Khám phá khi không có kết quả: gợi ý bỏ từng bộ lọc kèm số truyện sẽ hiện. Số đếm lấy bằng `/api/v1/stories` với `pageSize=1` (đọc `total`), mỗi bộ lọc đang bật một lần gọi, chỉ gọi khi kết quả rỗng |
| #089 | 404 that fixes the typo | `app/not-found.tsx`; gợi ý thay cho "địa chỉ gần đúng" là truyện tìm được theo slug trong URL |
| #090 | Error widget that plugs back in | `app/error.tsx` và khối lỗi của từng phần khi tải thất bại, có nút Thử lại |
| #438 | Loading to done button | nút "Đăng chương" / "Cập nhật chương" ở khu tác giả |

**Nối token:** thêm khối map `--ux-*` sang token của dự án ở cả `:root` và `[data-theme="dark"]`:
- `--ux-page` → `--bg`.
- `--ux-surface` → `--sf`.
- `--ux-surface-2` và `--ux-surface-3` → `--sf2`.
- `--ux-ink` → `--fg`.
- `--ux-ink-2` và `--ux-ink-3` → `--mu`.
- `--ux-line` và `--ux-line-2` → `--bd`.
- `--ux-accent` → `--acb`, `--ux-accent-ink` → trắng, `--ux-accent-soft` → `--acs`.
- `--ux-danger` → `--destructive`.
- `--ux-ease` và `--ux-spring` → token chuyển động ở 6.6.
- Token còn lại (`--ux-mint`, `--ux-warn`, `--ux-glass`, `--ux-shadow`…) map khi phần tử dùng tới.

Thêm `.ux{font-family:inherit}` để phần tử dùng Be Vietnam Pro.

Phần tử nào khi `get` về mà không hợp (quá khổ trên màn 375px, hành vi không áp được) thì bỏ, dựng bằng token của dự án và ghi lại lý do.

## 7. Thay đổi spec nền tảng

Sửa trong `2026-12-09-truyen-platform-design.md`:
- **6.1:** bảng màu nền theo mục 6.3 ở đây. Thay "chỉ một màu nhấn" bằng câu ở mục 6.3. Thêm dòng trỏ về tài liệu này cho bóng, bo góc, chữ, chuyển động.
- **6.2:** thêm luật container (mục 6.1 ở đây).
- **6.3:** banner có thẻ tên truyện (mục 6.8 ở đây).
- **6.14:** đánh dấu trạng thái tải, trống, lỗi, 404 đã có thiết kế ở mục 6.7 và 6.9 ở đây.

## 8. Thứ tự làm

0. **Đã làm trước (2026-12-12), theo yêu cầu người dùng:** container chung và khoảng cách (mục 6.1, 6.2), chưa đổi màu, bóng, bo góc hay chữ.
   - `container-page` và `bleed` nằm trong `globals.css`.
   - Mọi màn trong `(site)` đã dùng container.
   - Các màn trước đây có khung hẹp (tủ truyện, tôi, thông báo, quản trị, khu tác giả) giữ bề rộng tối đa cũ nhưng canh trái theo mép container. Đã bỏ ngày 2026-12-13: xem mục 6.1 và spec nền 6.10.
   - Màn đăng nhập giữ cột giữa.
   - Trình đọc chưa đổi.
1. **Demo** phong cách C để người dùng xem trước (mục 10). Duyệt xong mới đụng code app.
2. **Nền móng:** token màu, bóng, bo góc, chữ, chuyển động; `container-page`; map `--ux-*`; hàm tông thể loại. Chỉnh các thành phần ở mục 6.7. Thay mọi lề trang viết tay bằng `container-page`.
3. **Các màn:** mỗi nhóm một task, một commit:
   - khung chung, trang chủ, khám phá;
   - trang truyện, bình luận, tủ truyện, tôi, đăng nhập;
   - trình đọc chữ, trình đọc tranh, nghe;
   - khu tác giả, quản trị.
4. **Lucian:** toast, khung xương, trống, lỗi, 404, nút đăng chương.

## 9. Kiểm tra

- E2E `web: header, hero, các phần và footer chung một lề trái` (đã có trong `tests/e2e/home.spec.ts`) phải xanh. Thêm kiểm tra cùng kiểu cho trang truyện, khám phá, tủ truyện, bình luận, khu tác giả. Ở màn 1280px, mép nội dung là 80px: (1280 − 1168) / 2 + 24.
- Toàn bộ e2e hiện có vẫn xanh. Đó là hợp đồng.
- Unit test cho hàm tông thể loại: 13 slug cố định ra đúng tông, slug lạ ra tông ổn định.
- Xem bằng mắt cả sáng và tối, 3 màu nhấn, màn 375px và 1280px, bật giảm chuyển động.
- Không còn mã màu viết tay ngoài `globals.css`, nền đọc trình đọc và CSS của phần tử Lucian đã map token. Không còn `rounded-[`, `md:px-7`, `md:max-w-[1120px]` dùng làm lề trang.

## 10. Demo

Một trang HTML độc lập `docs/prototype/phong-cach-c.html`, mở thẳng bằng trình duyệt, dùng ảnh ở `docs/prototype/img/`. Có nút đổi sáng/tối, 3 màu nhấn, bề rộng app/web. Nội dung:
- Bảng token: màu, tông thể loại, bóng, bo góc, thang chữ.
- Các thành phần ở 6.7.
- Các màn tiêu biểu: trang chủ, khám phá, trang truyện, trình đọc, tủ truyện, đăng nhập, khu tác giả.
- Các phần tử Lucian đã chọn ở trạng thái đã map token. Demo nhúng #435 (toast), #439 (khung xương) và #438 (nút đăng chương), chữ đã Việt hóa. #092, #089 và #090 chưa có trong demo vì cần dữ liệu thật (số truyện theo bộ lọc, truyện tìm theo slug, lỗi tải); chúng làm luôn khi áp vào app.

Trang này là bản xem trước, không phải code app. Người dùng đã duyệt (12/12/2026); từ đây nó thay bản mẫu cũ làm nguồn tham chiếu hình ảnh cho phong cách, kể cả khi so ảnh chụp app với thiết kế.

Đã áp vào app (kế hoạch `docs/superpowers/plans/2026-12-12-ap-phong-cach-c.md`). Chỗ app khác demo, có chủ ý: thanh công cụ nổi của trình đọc giữ nền trình đọc thay vì `--sf`; toast có thêm dạng lỗi (chấm than đỏ) và nút đóng 44px trên màn cảm ứng; trang lỗi #090 không tự thử lại theo đếm ngược; 404 #089 không có hiệu ứng gõ lại địa chỉ.

## 11. Để builder tự quyết

- Tên chính xác của token cỡ chữ và chuyển động trong `@theme`.
- Cách chia commit trong từng nhóm màn ở mục 8, miễn mỗi nhóm có ít nhất một commit riêng.
- Vị trí toast trên web khi có trình phát nhỏ (trình phát nhỏ để P2).
- Chi tiết bố cục bên trong phần tử Lucian sau khi `get`, trong giới hạn của `porting.md`.
