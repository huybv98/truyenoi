# Đăng chương: nhập từ tệp, xem trước song song, Lưu nháp, sao lưu trên máy (P1)

Ngày 2026-12-13. Chủ dự án chọn hướng trong hội thoại; chỗ nào ghi "(đề xuất)" là quyết định của người viết, chủ dự án chưa nói riêng.

## Vì sao

Tác giả thường soạn chương sẵn trong Word hoặc tệp chữ, rồi mới lên trang. Hiện trang đăng chương bắt dán tay vào ô nội dung, phải bấm qua lại hai tab Soạn / Xem trước, nút "Lưu nháp" thì tắt với nhãn "Sắp có", và lỡ đóng tab hay mất mạng là mất hết chữ đã gõ.

Luồng chủ dự án muốn: **tải tệp lên → nội dung tự vào form → xem trước, sửa được ngay → ổn thì Lưu nháp hoặc Đăng luôn.** Trong lúc làm, chữ không mất.

## Hiện trạng (để builder khỏi tìm)

- Form: `src/components/author/ChapterForm.tsx` (168 dòng), dùng cho `/tac-gia/truyen/{id}/chuong/moi` và `/tac-gia/chuong/{chapterId}/sua` (`?xem=1` mở thẳng tab Xem trước).
- Backend đã có nháp: `POST /author/stories/{id}/chapters` tạo chương `draft`, `PATCH /author/chapters/{id}` sửa, `POST /author/chapters/{id}/publish` đăng; audio gắn bằng `PUT|DELETE /author/chapters/{id}/audio`. Trang quản lý truyện đã hiện nhãn Nháp. "Đăng chương" hiện tại = POST (hoặc PATCH) + audio + publish.
- Server kiểm chương mới đầy đủ (`validateChapter(..., full=true)`): số chương, tên, nội dung đều bắt buộc.
- `ChapterPreview` vẽ giống trình đọc (màu, font mặc định), rộng tối đa 720px.
- Ảnh trang truyện tranh và audio tải lên S3 qua presign; khóa chưa gắn vào chương bị cron dọn sau một thời gian.

## Mục tiêu

1. **Nhập từ tệp** (chỉ truyện chữ): nút "Nhập từ tệp" ngay trên ô Nội dung.
   - Nhận `.txt` (UTF-8) và `.docx`. Đọc ngay trên máy tác giả, không gửi tệp lên server.
   - Mỗi đoạn trong tệp thành một đoạn trong ô Nội dung. Với `.docx`, chữ **đậm** và *nghiêng* giữ lại, chuyển sang `**…**` và `*…*` như nút B / I đang chèn. Ảnh, bảng, chú thích trong tệp bị bỏ.
   - Nếu dòng đầu có dạng tiêu đề chương ("Chương 12: Gió nổi", "Chương 12 - Gió nổi", "Chương 12. Gió nổi", không phân biệt hoa thường) thì bỏ dòng đó khỏi nội dung, và (đề xuất):
     - Tên chương: điền từ dòng đó chỉ khi ô Tên chương đang trống.
     - Số chương: chỉ điền khi đăng chương mới (ô này chỉ là số gợi ý); trùng số thì server trả lỗi "Số chương đã tồn tại" ngay dưới ô như hiện nay. Khi sửa một chương có sẵn, nhập tệp không bao giờ đổi Số chương, để không đánh số lại chương đang có người đọc.
   - Nhập tệp dùng được cả cho chương đã đăng (sửa lỗi chính tả bằng tệp mới); khi đó chỉ thay Nội dung, và Tên nếu đang trống.
   - Ô Nội dung đang có chữ thì hỏi xác nhận trước khi thay (đề xuất: hộp thoại "Thay nội dung hiện tại bằng nội dung tệp?").
   - Tệp sai loại, hỏng, quá lớn, hay `.txt` không phải UTF-8 (giải mã ra ký tự `�`) thì báo lỗi ngay dưới nút, không đổi gì trong form.
2. **Xem trước song song trên web** (từ cỡ `md` trở lên): trái là phần soạn, phải là `ChapterPreview` cập nhật theo từng chữ gõ. Áp dụng cho cả truyện chữ và truyện tranh. Ở cỡ này bỏ ô chọn Soạn / Xem trước và nút "Xem trước" ở thanh dưới. Điện thoại giữ hai tab như hiện nay; `?xem=1` vẫn mở tab Xem trước trên điện thoại.
3. **Lưu nháp**: nút hiện trên cả điện thoại và web, cho chương mới và chương đang là nháp. **Ẩn với chương đã đăng** (chương đã đăng không quay về nháp).
   - Bấm thì kiểm như khi đăng (số chương, tên, nội dung bắt buộc; đề xuất, vì server đã đòi vậy và không đổi API), rồi POST hoặc PATCH, gắn / gỡ audio như luồng đăng, **không** gọi publish.
   - Thành công: báo "Đã lưu nháp", ở lại form. Chương mới thì đổi địa chỉ sang `/tac-gia/chuong/{id}/sua` (thay, không thêm vào lịch sử) để tải lại trang không tạo chương trùng; từ đó "Đăng chương" sẽ đăng chính nháp này.
   - Lỗi (kể cả mất mạng): báo lỗi như luồng đăng, chữ giữ nguyên trong form.
4. **Sao lưu trên máy** (truyện chữ): form tự ghi Số chương, Tên chương, Nội dung vào `localStorage` khoảng 1 giây sau lần sửa cuối.
   - Mỗi chương một khóa: chương mới theo truyện (`{storyId}` + "mới"), chương đang sửa theo `{chapterId}`.
   - Mở form mà có bản sao lưu khác với dữ liệu đang có: hiện dải báo phía trên form "Có bản chưa lưu lúc HH:mm, ngày dd/mm." với hai nút **Khôi phục** và **Bỏ**. Chưa chọn thì form giữ dữ liệu từ server và **chưa ghi đè** bản sao lưu.
   - Tác giả gõ tiếp khi dải báo còn hiện (đề xuất): dải báo vẫn hiện, bản sao lưu cũ giữ nguyên, việc tự ghi tạm dừng cho tới khi chọn Khôi phục hoặc Bỏ. Chữ mới gõ lúc đó vẫn được cảnh báo rời trang che. Lý do: không âm thầm xóa bản cũ mà tác giả chưa kịp xem.
   - Xóa bản sao lưu khi: Lưu nháp thành công, Đăng / Cập nhật thành công, hoặc bấm Bỏ. Bấm "Hủy" không xóa (đề xuất: lỡ tay bấm Hủy vẫn còn chữ).
   - Còn thay đổi chưa lưu lên server mà đóng tab, tải lại hay rời sang trang khác của trình duyệt: trình duyệt hiện cảnh báo rời trang mặc định. Chuyển trang trong app (bấm link) không cảnh báo; bản sao lưu lo phần đó.

## Không làm

- Không nhận `.doc`, `.odt`, `.pdf`, `.md`; không nhập nhiều chương trong một tệp (nhập hàng loạt là mục P1 khác).
- Không nhập tệp cho truyện tranh (đã có kéo thả ảnh).
- Không tự lưu lên server; không sửa thẳng trên bản xem trước (chủ dự án chọn chia đôi màn hình thay vì cách này).
- Không sao lưu trên máy ảnh trang truyện tranh và audio: tệp đã lên S3 nhưng chưa gắn vào chương sẽ bị cron dọn, và đường dẫn xem trước `blob:` mất khi tải lại trang. Truyện tranh không có sao lưu trên máy.
- Không đồng bộ bản sao lưu giữa các máy hay các trình duyệt.
- Không cho chương đã đăng quay về nháp; không đổi luật kiểm của server cho nháp.

## Ràng buộc

- Không đổi `/api/v1`. Mọi thứ dùng endpoint đã có.
- Thêm một thư viện: `mammoth` để đọc `.docx`, chỉ tải khi tác giả chọn tệp `.docx` (import động), để trang đăng chương không nặng thêm.
- Luật dự án trong `AGENTS.md`: primitive shadcn có sẵn trước khi tự viết, icon Phosphor, màu từ token theme (sáng và tối), vùng chạm ≥ 44px trên màn cảm ứng, file quá khoảng 500 dòng thì tách. `ChapterForm.tsx` sẽ lớn thêm: phần đọc tệp và phần sao lưu nên ở module riêng.
- Thanh nút dưới trên điện thoại (390px) phải vừa một hàng: Hủy, Lưu nháp, Đăng chương.
- E2E `tests/e2e/author.spec.ts` "đăng chương: soạn, xem trước, nút đăng" bấm nút "Xem trước", nút này không còn trên web theo thiết kế chủ dự án đã chọn. Đây là hợp đồng đổi theo thiết kế, không phải sửa test cho xanh: bước bấm "Xem trước" chỉ chạy trên điện thoại; trên web test kiểm bản xem trước hiện sẵn bên phải.

## Các cách đã cân nhắc

Về **xem trước có thể sửa**:
1. **Web chia đôi màn hình**, điện thoại giữ hai tab. Gõ bên trái, thấy ngay bên phải. **Chủ dự án chọn.**
2. Sửa thẳng trên bản xem trước (bấm vào đoạn để sửa). Phải tự làm trình soạn kiểu Word, dễ lỗi khi chọn và dán chữ.
3. Giữ hai tab như hiện nay. Không đáp ứng "xem trước thì sửa được".

Về **chống mất chữ**: chủ dự án chọn **Lưu nháp lên server (A) cộng sao lưu trên máy (B)**. Đã bỏ: chỉ Lưu nháp (đóng tab vẫn mất chữ chưa lưu) và tự lưu lên server theo chu kỳ (cần mạng lúc gõ, đụng trùng số chương, tạo chương nháp rác khi tác giả gõ thử).

Về **đọc `.docx`**: đọc trên máy bằng `mammoth` (đề xuất). Đã bỏ: gửi tệp lên server để đọc (thêm endpoint, tốn băng thông, kết quả như nhau) và tự giải nén XML của Word (dễ hỏng với tệp lạ).

Về **nơi sao lưu**: `localStorage` (đề xuất). Đủ cho chữ; IndexedDB chỉ cần khi giữ tệp lớn, mà ở đây không giữ tệp.

## Để builder tự quyết

- Tên và chỗ đặt module đọc tệp và hook sao lưu; cách chuyển kết quả `mammoth` sang `**`/`*`; biểu thức nhận dòng tiêu đề chương.
- Kích thước tệp tối đa (gợi ý 5 MB) và lời báo lỗi cụ thể.
- Thời gian chờ trước khi ghi sao lưu (khoảng 1 giây), định dạng giá trị lưu, tiền tố khóa.
- Bố cục chia đôi: tỷ lệ cột, phần xem trước dính khi cuộn hay cuộn riêng, miễn là đọc được ở 1280px và không cuộn ngang.
- Hộp xác nhận khi thay nội dung: dùng primitive shadcn có sẵn hay `window.confirm`.
- Test: unit cho đọc tệp và sao lưu, e2e cho luồng nhập tệp → Lưu nháp → mở lại trang sửa, và cho khôi phục bản sao lưu sau khi tải lại trang.
