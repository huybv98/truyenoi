# Lỗi giao diện tồn đọng sau review phong cách C

Ngày review: 2026-12-12, trên nhánh `develop` tới commit `03d7783`. Review bằng trình duyệt ở 375px (không thanh cuộn) và 1280px, sáng/tối, ba màu nhấn, cộng đọc code.

## Tình trạng sửa (2026-12-12)

Đã sửa hết trong ngày, mỗi mục một commit có test đỏ trước. Kiểm cuối: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e` đều qua (452 unit; e2e 135 qua, 31 bỏ qua). Các lỗi bố cục mục 2, 4, 5, 6, 9 có test trong `tests/e2e/app-fit.spec.ts`, đo ở 360px.

| Mục | Commit | Cách sửa |
| --- | --- | --- |
| 1 | `64f2b34` | `cn` dùng `extendTailwindMerge`, coi `text-body`, `text-2xs` là cỡ chữ. |
| 2 | `6ae0b8d` | `min-w-0` cho ô bọc thẻ trong `Rail`. |
| 3 | `e49d359` | `StoryDetail.firstAudioN`; link "Nghe từ đầu" mở chương có audio đầu tiên. Trang nghe chương không có audio không đặt tiêu đề tab. |
| 4 | `24f42bd` | Trên điện thoại ẩn "Lưu nháp" và "Xem trước" ở thanh dưới; tab Soạn/Xem trước ở đầu form vẫn có. Web giữ đủ. |
| 5 | `281aab1` | App hiện 2 chip, web 3, "+N" theo từng cỡ màn. Chip không vừa thì rơi xuống dòng ẩn, không bị cắt. |
| 6 | `0b31fd9` | Bảng `whitespace-nowrap`, cuộn ngang trong khung. |
| 7 | `c8ebdf6`, `eaed686` | Hai vùng `aria-live` (polite, assertive cho lỗi) có sẵn trong trang, chỉ đổi chữ. Toast hiển thị giữ `role="status"` với `aria-live="off"`. Vùng toast cao bằng số toast đang chồng. |
| 8 | `a1660ef` | Chỉ có từ khóa: "Không tìm thấy truyện nào cho “…”." và nút "Xóa từ khóa". Không từ khóa, không bộ lọc: "Chưa có truyện nào." |
| 9 | `43af821`, `1dec7f2` | 3 ô thống kê một hàng; link tên truyện vùng chạm 44px; "P1", "P2" đổi thành "Sắp có". |
| 10 | `fcb0e72`, `1308bff`, `631aa24` | Xem bên dưới. |

Mục 10:

- Toast `z-index: 60` trên hộp thoại: giữ nguyên, không phải lỗi. Phản hồi cần thấy được trên nền mờ; hiện không luồng nào gọi toast từ trong hộp thoại. Nếu có toast còn trên màn khi mở hộp thoại, bấm vào toast sẽ đóng hộp thoại.
- Theo dõi rồi bỏ ngay: không còn toast khi trạng thái cuối như lúc bắt đầu.
- `EmptySearch` không đếm khi transition còn pending.
- Trang lỗi: đã xem bằng mắt ở 360px sáng và 1280px tối qua một trang ném lỗi tạm (đã xóa, không commit). Hiển thị đúng.
- Khung xương: e2e kiểm có animation khi bình thường, không có khi giảm chuyển động.

Chưa làm: dòng "Tính năng P1: …" ở `/thong-bao` vẫn còn (không nằm trong danh sách này; `tests/e2e/layout.spec.ts` dùng nó làm mốc).

Thứ tự theo mức ưu tiên. Mỗi mục ghi: chỗ lỗi, cách thấy, nguyên nhân, hướng sửa, nguồn gốc.

## 1. `cn()` làm mất màu chữ hoặc cỡ chữ khi có `text-body` — ưu tiên cao

- **Nguồn gốc:** phong cách C, commit `7b968c7` (thêm token `--text-body` và dùng `text-body` trong Button).
- **Nguyên nhân:** `tailwind-merge` 3.7.3 không biết `body` là cỡ chữ nên coi `text-body` là màu chữ. Trong cùng một lời gọi `cn()`, class đứng sau thắng và class kia bị xóa:
  - màu đứng trước, `text-body` đứng sau: mất màu chữ;
  - `text-body` đứng trước, màu đứng sau: mất cỡ chữ 13px, chữ hiện 16px.
- **Chỗ bị ảnh hưởng:**
  - Mọi `<Button size="sm">` (`src/components/ui/button.tsx:27`) mất màu chữ của variant. Lộ rõ nhất ở nút "+ Chương mới" tại `/tac-gia` (`src/components/author/AuthorDashboard.tsx:36`): chữ màu `--fg` trên nền màu nhấn, tương phản 2,96 (cần 4,5). Nút outline cũng mất `text-fg` nhưng nhìn không khác vì kế thừa cùng màu.
  - `src/components/common/Segmented.tsx:16`: chữ 16px thay vì 13px (ví dụ Sáng/Tối/Theo hệ thống ở `/toi`).
  - `src/components/common/Chip.tsx:12`: chữ 16px thay vì 13px.
  - `src/components/me/ThemePanel.tsx:26`: chip màu nhấn 16px, lệch với chip vai trò 13px ngay bên dưới.
  - `src/components/story-page/ChapterTab.tsx:115`: dòng trạng thái tìm chương mất cỡ chữ.
- **Hướng sửa (một chỗ):** trong `src/lib/utils.ts` thay `twMerge` bằng
  `extendTailwindMerge({ extend: { theme: { text: ['body', '2xs'] } } })`.
  Đã thử bằng node: `cn('text-primary-foreground h-11 text-body')` giữ cả hai class, `cn('text-sm text-body')` chỉ giữ `text-body`.
- **Test đỏ trước:** unit test cho `cn` với hai trường hợp trên; kiểm tra nút "+ Chương mới" có màu chữ trắng.
- Danh sách trên lấy từ script quét mọi `cn(...)` có `text-body` cùng class màu có cùng tiền tố. Sau khi sửa `utils.ts`, mọi chỗ tự đúng, không cần sửa từng component.

## 2. Thẻ truyện trong rail trên mobile rộng hẹp không đều — ưu tiên cao

- **Chỗ:** `src/components/story/Rail.tsx:48`. Thấy rõ ở mục "Cùng tác giả, cùng thể loại" trên trang truyện, nhẹ hơn ở "BTV đề cử" trang chủ. Chỉ ở dưới 768px; trên web rail là lưới nên không lỗi.
- **Cách thấy:** ở 375px thẻ phải rộng 135px, thực tế 135–157px; bìa to nhỏ khác nhau, tiêu đề không thẳng hàng.
- **Nguyên nhân:** flex item mặc định `min-width: auto`; dòng meta dùng `truncate` (không xuống dòng) nên độ dài chữ meta kéo thẻ rộng hơn `basis`.
- **Hướng sửa:** thêm `min-w-0` vào class của thẻ bọc từng item (`flex-none snap-start ...`). Đã thử trong trình duyệt: cả 10 thẻ về đều một cỡ.

## 3. Nút "Nghe từ đầu" dẫn vào trang 404 — ưu tiên cao

- **Nguồn gốc:** có từ trước phong cách C (commit `d48f7b5`).
- **Chỗ:** `primaryAction` trong `src/components/story-page/StoryActionBar.tsx` tạo link `/truyen/<slug>/nghe/${n ?? 1}`. Trang `src/app/(reader)/truyen/[slug]/nghe/[n]/page.tsx` gọi `notFound()` khi chương không có audio.
- **Cách thấy:** trang truyện `huyet-kiem-ca`, bật chế độ nghe, bấm "Nghe từ đầu" → 404. Dữ liệu giả bỏ audio ở các chương có `n % 3 === 1`, gồm chương 1; dữ liệu thật cũng có thể vậy vì audio là tùy chọn theo chương.
- **Hướng sửa:** link "Nghe từ đầu" trỏ tới chương có audio đầu tiên, không mặc định chương 1.
- Phụ: trang 404 này vẫn có tiêu đề tab "Nghe Huyết Kiếm Ca – Chương 1" vì `generateMetadata` không kiểm audio.

## 4. Thanh nút cuối form đăng chương xuống 2 dòng trên mobile — trung bình

- **Chỗ:** `src/components/author/ChapterForm.tsx:157-162`.
- **Cách thấy:** ở 375px, "Hủy / Lưu nháp P1 / Xem trước" ở dòng 1, "Đăng chương" nằm một mình bên trái dòng 2; thanh dính đáy cao gấp đôi.
- **Hướng sửa:** gợi ý ẩn nút "Lưu nháp" (luôn bị khóa) trên mobile, hoặc cho nút đăng chiếm cả dòng có chủ đích.

## 5. Chip thể loại trong thẻ ở trang Khám phá bị cắt trên mobile — trung bình

- **Cách thấy:** ở 375px, hàng chip trong thẻ danh sách tràn và bị cắt giữa chữ (ví dụ "Phi…"); khi có chip "+1" thì chính "+1" cũng bị cắt. Trên web hiển thị đủ.
- **Hướng sửa:** tính số chip vừa chỗ ở mobile, hoặc giảm số chip hiển thị trước "+N".

## 6. Bảng người dùng ở trang quản trị quá chật trên mobile — trung bình

- **Nguồn gốc:** phong cách C (`5a26dad`) thêm `px-3` cho mọi ô nhưng giữ `min-w-[640px]` (`src/components/admin/UsersTable.tsx`).
- **Cách thấy:** ở 375px, tên, email, vai trò gãy 2–3 dòng ("Quản trị viên" 3 dòng, email gãy ở dấu gạch).
- **Hướng sửa:** tăng `min-w` của bảng, hoặc `whitespace-nowrap` cho cột tên và vai trò.

## 7. Toast — trung bình (a11y)

- **Chỗ:** `src/components/common/Toast.tsx:66-85`, `src/components/common/toast.css`.
- Phần tử `role="status"` được tạo và chèn vào khi đã có sẵn nội dung, nên trình đọc màn hình thường không đọc. Hướng sửa: giữ một vùng live cố định có sẵn trong DOM và chỉ đổi chữ bên trong; toast báo lỗi nên dùng `role="alert"`.
- `.u435-rg` cao 76px trong khi toast cao 56px, nên khi có toast thì một dải 20px phía trên toast chặn cú bấm.

## 8. Câu báo khi tìm không ra kết quả sai ngữ cảnh — thấp

- **Cách thấy:** `/kham-pha`, gõ từ khóa không có kết quả, không bật bộ lọc nào: trang vẫn báo "Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện." và không có nút xóa từ khóa.
- **Hướng sửa:** khi chỉ có từ khóa, báo không tìm thấy theo từ khóa và cho nút xóa từ khóa.

## 9. Nhỏ, ghi để cân nhắc

- `/tac-gia` trên mobile: 3 ô thống kê xếp 2+1, ô "Lượt đọc" đứng lẻ.
- `/tac-gia`: link tên truyện chỉ cao 24px, dưới mức vùng chạm 44px (có nút khác cùng đích bên dưới).
- Nhãn nội bộ "P1" hiện cho người dùng ở nút "Lưu nháp" (`ChapterForm.tsx:160`) và tùy chọn "Lật trang" (`ComicSettingsPanel.tsx:16`). Có từ trước phong cách C.

## 10. Tồn từ phiên áp phong cách C, chưa kiểm lại trong review này

Ghi chú lúc kết thúc phiên áp phong cách C có liệt kê các mục dưới đây là chưa sửa. Review này chỉ xác nhận lại z-index bằng code; các mục còn lại chưa kiểm.

- Toast `z-index: 60` (`toast.css`) nằm trên hộp thoại `z-50` (`src/components/ui/dialog.tsx`). Đã thấy trong code; chưa quyết có phải lỗi không.
- Bấm theo dõi / bỏ theo dõi liên tiếp nhanh thì thông báo không khớp trạng thái cuối.
- Bấm chip gợi ý ở trạng thái không có kết quả (`EmptySearch`) gửi thừa request đếm.
- Trang lỗi (`src/app/error.tsx`, `ErrorWidget`) chưa được xem bằng mắt vì chế độ dữ liệu giả không ném lỗi; mới có unit test.
- Chưa có test cho khung xương (skeleton) ở chế độ giảm chuyển động, vì jsdom không đánh giá media query CSS.

## Đã kiểm và đạt

- Tương phản chữ trên 9 trang mobile (`/`, `/kham-pha`, `/toi`, `/tac-gia`, `/quan-tri`, `/tu-truyen`, `/thong-bao`, trình đọc, `/tac-gia/truyen/moi`) và trang truyện, với 3 màu nhấn × sáng/tối: chỉ lỗi ở mục 1.
- Không trang nào tràn ngang ở 375px. Nút icon đều có tên, ảnh đều có alt.

## Chưa kiểm

- Chế độ giảm chuyển động, điện thoại thật (vùng an toàn iOS), trình đọc màn hình thật.
