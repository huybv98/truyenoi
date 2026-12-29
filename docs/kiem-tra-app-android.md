# Kiểm tra app Truyện Ơi trên điện thoại Android

Danh sách này dành cho người dùng thử app trên điện thoại thật. Bạn không cần biết code.

- Việc quan trọng nhất ở trên cùng. Nếu ít thời gian, chỉ cần làm hết **Phần A**.
- Mỗi dòng có một ô `[ ]`. Đúng như mô tả thì đổi thành `[x]`. Sai thì để trống và viết vào dòng **Ghi chú** ở cuối mục.
- Ghi chú tốt có ba ý: bạn vừa bấm gì, bạn thấy gì, lúc mấy giờ. Có ảnh chụp màn hình thì càng tốt.
- Trước khi báo lỗi, xem mục **"Đã biết, không cần báo"** ở cuối.

## Chuẩn bị

### 1. Bật máy chủ thử trên máy tính

App lấy truyện từ máy tính của bạn, nên máy tính phải chạy trong suốt lúc thử.

1. Điện thoại và máy tính vào **cùng một mạng Wi-Fi**. Trên điện thoại, tắt VPN nếu có.
2. Đặt máy tính để không tự ngủ.
3. Mở **Docker Desktop**, đợi đến khi nó báo đang chạy.
4. Mở thư mục của dự án trong File Explorer. Bấm vào thanh địa chỉ, gõ `powershell` rồi bấm Enter. Một cửa sổ lệnh hiện ra.
5. Gõ lệnh này rồi bấm Enter:

   ```powershell
   node apps/mobile/scripts/test-server.mjs start
   ```

6. Đợi khoảng một đến ba phút, đến khi có dòng **"Server thử đang chạy ở: http://…:3200"**. Giữ cửa sổ này mở.

Nếu dưới đó có dòng **CHÚ Ý** nói cơ sở dữ liệu đang mở cho mạng Wi-Fi: chạy một lần lệnh ghi ở dòng ngay bên dưới, bắt đầu bằng `docker compose`, ở một cửa sổ lệnh khác, lúc không làm việc với phần web. Dữ liệu giữ nguyên, và từ đó dòng này không hiện nữa.

### 2. Xem máy chủ đã chạy chưa

Trên điện thoại, mở trình duyệt và vào đúng địa chỉ vừa hiện. Thấy trang đăng nhập là được.

- **Không mở được:** xem lại Wi-Fi của hai máy. Vẫn không được thì có thể tường lửa của Windows đang chặn. Hãy báo lại, đừng tự tắt tường lửa.
- **Địa chỉ đã khác lúc làm bản cài:** app nhớ sẵn một địa chỉ, là dãy số ở cuối tên tệp cài, ví dụ `…-192.168.0.104.apk`. Nếu cửa sổ lệnh hiện số khác, app sẽ không vào được dù trình duyệt vào được. Hãy cài tệp có đúng số đó; không có thì báo số mới để làm lại bản cài.

### 3. Cài app

1. Bản cài là tệp có đuôi `.apk` trong thư mục `apps\mobile\apk` của dự án. Có nhiều tệp thì chọn tệp có số cuối tên trùng với địa chỉ trong cửa sổ lệnh. Cài tệp khác đè lên được, không cần gỡ app.
2. Nối điện thoại với máy tính bằng cáp USB, trên điện thoại chọn **Truyền tệp**, rồi chép tệp đó vào thư mục **Download** của điện thoại.
3. Trên điện thoại, mở app quản lý tệp, vào **Download**, bấm vào tệp vừa chép.
4. Điện thoại hỏi có cho cài app từ nguồn này không: cho phép. Nếu Google Play Protect cảnh báo app lạ thì chọn **Vẫn cài đặt**. Bản này chưa qua kho ứng dụng nên có cảnh báo là bình thường.

### 4. Tài khoản và truyện để thử

Mật khẩu của mọi tài khoản mẫu là `matkhau-dev`.

| Tài khoản | Tên | Dùng để |
| --- | --- | --- |
| `minhan@example.com` | Minh An | Thử hầu hết các mục. Đã có truyện đang đọc và 2 thông báo chưa đọc |
| `kiem-khach@example.com` | Kiếm Khách | Thử đổi tài khoản. Chưa đọc truyện nào |

| Truyện | Dùng để thử |
| --- | --- |
| Kiếm Tâm Vấn Đạo | Truyện chữ có audio, 500 chương, có bình luận và đánh giá |
| Mùa Hạ Năm Ấy, tác giả **Lam An** | Truyện chữ đã hết, 120 chương. Có một truyện khác trùng tên của Nhóm Hạt Dẻ, đó là chủ ý |
| Long Vương Thức Tỉnh | Truyện chữ có audio, để thử theo dõi và chấm điểm |
| Hải Tặc Biển Sương | Truyện tranh, 88 chương |
| Đêm Trắng Sài Gòn | Truyện 18+ |

Mở truyện từ mục **Truyện audio** (tab đó, hàng "Truyện audio mới" ở trang chủ, hoặc danh sách đang lọc Audio) thì vào chế độ Nghe, nút chính ghi "Nghe tiếp chương…". Mở từ chỗ khác thì là chế độ Đọc, nút ghi "Đọc tiếp chương…". Truyện chưa nghe hay chưa đọc lần nào theo chế độ đó thì nút ghi "Nghe từ đầu" hoặc "Đọc từ đầu". Web cũng vậy.

Muốn đưa dữ liệu về như ban đầu: mở thêm một cửa sổ lệnh như ở bước 1 và chạy `node apps/mobile/scripts/test-server.mjs reset`. Sau đó mọi người phải đăng nhập lại.

Thử xong: bấm **Ctrl+C** trong cửa sổ đang chạy máy chủ. Đừng để máy chủ chạy khi dùng Wi-Fi ở nơi công cộng.

---

## Phần A. Quan trọng nhất

### A1. Đăng nhập

- [ ] Mở app lần đầu. Thấy màn đăng nhập, chữ có dấu không bị cắt.
- [ ] Nhập email của Minh An và một mật khẩu sai. App báo "Email hoặc mật khẩu không đúng" và vẫn giữ email bạn đã gõ.
- [ ] Nhập mật khẩu đúng. Thấy "Xin chào, Minh An" và ảnh bìa các truyện.
- [ ] Tắt hẳn app (vuốt khỏi danh sách app đang mở) rồi mở lại. App vào thẳng trang chủ, không bắt đăng nhập, không nháy màn đăng nhập.

Ghi chú:

### A2. Đổi tài khoản

- [ ] Vào tab **Tôi**, bấm **Đăng xuất**. Thấy màn đăng nhập ngay. Bấm nút Quay lại của điện thoại: không quay về được màn cũ.
- [ ] Đăng nhập bằng Kiếm Khách. Không thấy gì của Minh An, dù chỉ thoáng qua: không có mục "Đang đọc", tủ truyện trống, tab Tôi hiện đúng tên và email của Kiếm Khách.
- [ ] Đăng xuất, đăng nhập lại Minh An. Tủ truyện và mục "Đang đọc" có lại đủ.

Ghi chú:

### A3. Nhớ chỗ đang đọc

- [ ] Vào tab **Tủ truyện**, mở **Kiếm Tâm Vấn Đạo**, bấm **Đọc tiếp chương 312**. Cuộn tới giữa chương, quay lại trang truyện, bấm **Đọc tiếp**. Đoạn văn lúc nãy nằm ở đầu màn hình.
- [ ] Đọc thêm một chút, vuốt tắt app, mở lại truyện từ **Tủ truyện** và bấm **Đọc tiếp**. Vẫn đúng chỗ.
- [ ] Mở trang web trên trình duyệt của điện thoại, đăng nhập cùng tài khoản, cũng mở truyện từ **Tủ truyện** và bấm **Đọc tiếp**. Đúng đoạn vừa đọc trong app. Cuộn đi chỗ khác trên web, đợi vài giây rồi thử ngược lại từ web sang app.
- [ ] Đọc quá cuối chương sang chương sau. Tên chương ở thanh trên đổi đúng lúc, trang không giật. Quay ra: nút ghi "Đọc tiếp" với chương mới.
- [ ] Từ **Tủ truyện** mở **Hải Tặc Biển Sương**, bấm **Đọc tiếp chương 60**, xem tới giữa chương, quay ra rồi vào lại. Đúng trang tranh lúc nãy.

Ghi chú:

### A4. Nghe khi khóa màn hình 30 phút

Audio mẫu chỉ là một tiếng "tút" kéo dài, mỗi chương 1 phút. Một số chương không có audio, nên số chương nhảy cách (305, 306, 308…) là đúng.

- [ ] Vào tab **Truyện audio**. Kiếm Tâm Vấn Đạo đứng thứ hai trong danh sách, sau Huyết Kiếm Ca. Mở nó, bấm **Nghe tiếp chương 305**, rồi bấm nút phát. Nghe thấy tiếng, thanh thời gian chạy.
- [ ] Khóa màn hình, để yên **30 phút**. Tiếng không dừng, chương nào hết thì sang chương sau.
- [ ] Mở app lại. App hiện đúng chương đang phát.
- [ ] Mở trang web trên trình duyệt của điện thoại, vào mục **Truyện audio**, mở Kiếm Tâm Vấn Đạo. Nút ghi "Nghe tiếp chương" với đúng chương vừa nghe. Nếu trang đã mở từ trước thì tải lại trang.

Nếu tiếng tự dừng: ghi lại sau bao nhiêu phút, tên điện thoại, và điện thoại có đang bật tiết kiệm pin không.

Ghi chú:

### A5. Nút trên màn hình khóa

- [ ] Đang nghe như ở A4, khóa máy rồi bật sáng màn hình. Màn khóa hiện ảnh bìa, tên chương, tên truyện.
- [ ] Bấm dừng rồi bấm phát. Tiếng dừng và chạy tiếp đúng chỗ.
- [ ] Bấm lùi: lùi 15 giây. Bấm tiếp: sang chương sau, tên chương đổi theo. Ảnh bìa giữ nguyên, vì vẫn là truyện đó.

Ghi chú:

### A6. Có cuộc gọi khi đang nghe

- [ ] Nhờ ai đó gọi vào máy khi app đang phát. Tiếng dừng khi chuông reo.
- [ ] Sau cuộc gọi, tiếng tự chạy tiếp hoặc đứng yên. Cách nào cũng được, nhưng nút trong app phải đúng: đang kêu thì là "Tạm dừng", đang im thì là "Phát". Ghi lại máy bạn theo cách nào.

Ghi chú:

### A7. Tai nghe

- [ ] Đang nghe bằng tai nghe, rút dây hoặc tắt Bluetooth. Tiếng dừng, không phát ra loa ngoài.
- [ ] Bấm nút trên tai nghe: dừng, phát, sang chương sau đều đúng.
- [ ] Bấm lùi về chương trước rồi bấm dừng ngay. App hiện chương trước với nút **Phát**, không đứng ở "Đang tải…".

Ghi chú:

### A8. Ô bình luận và bàn phím

- [ ] Mở **Kiếm Tâm Vấn Đạo**, cuộn xuống và bấm dòng **Bình luận (…)**, rồi bấm vào ô viết. Bàn phím hiện lên, ô viết và nút **Gửi** nằm ngay trên bàn phím.
- [ ] Gõ khoảng bảy dòng. Ô cao dần rồi cuộn bên trong, nút **Gửi** luôn nhìn thấy.
- [ ] Bấm **Gửi**. Bình luận của bạn hiện ở trên cùng.
- [ ] Bấm **Trả lời** ở bình luận của người khác, viết rồi gửi. Câu trả lời nằm dưới bình luận đó.

Ghi chú:

### A9. Ảnh đại diện

- [ ] Tab **Tôi**, **Sửa hồ sơ**, **Chọn ảnh**. Điện thoại mở kho ảnh mà **không hỏi xin quyền**.
- [ ] Chọn một ảnh dọc chụp bằng máy ảnh, bấm **Lưu**. Ảnh đứng thẳng, không méo, và hiện cả ở tab Tôi.
- [ ] Chọn ảnh khác thật nặng (vài chục MB nếu có). App không tắt đột ngột.
- [ ] Bấm **Gỡ ảnh**. Ảnh biến mất, còn hai chữ cái đầu của tên.

Ghi chú:

### A10. Xóa tài khoản

**Tạo một tài khoản mới để thử mục này. Đừng xóa tài khoản mẫu.** Email có thể bịa, ví dụ `thu1@example.com`; mật khẩu từ 8 ký tự.

- [ ] Ở màn đăng nhập bấm **Đăng ký**, điền thông tin. Tạo xong thì vào thẳng app.
- [ ] Vào **Tôi**, **Sửa hồ sơ**, **Xóa tài khoản**. Nút đỏ **Xóa vĩnh viễn** mờ cho đến khi gõ đúng email.
- [ ] Bật chế độ máy bay rồi thử xóa. App không xóa: nút vẫn mờ, hoặc báo không kết nối được. Bạn vẫn đang đăng nhập.
- [ ] Tắt chế độ máy bay, vào tab **Truyện audio**, mở một truyện, bấm **Nghe từ đầu** và cho phát, rồi quay lại xóa. Tiếng tắt ngay, app về màn đăng nhập.
- [ ] Đăng nhập lại bằng tài khoản vừa xóa: không vào được nữa.

Ghi chú:

---

## Phần B. Từng màn hình

Mở web trên trình duyệt để so khi thấy nghi ngờ. Hai bên nên giống nhau về thứ tự, chữ và khoảng cách.

### B1. Trang chủ

- [ ] Biểu tượng app trên màn hình chính của điện thoại hiện trọn quyển sách, không bị cắt ở mép.
- [ ] Cuộn lên xuống, đặt ngón tay lên hàng ảnh bìa hoặc ảnh lớn. Trang vẫn cuộn, không bị kẹt.
- [ ] Vuốt ngang một hàng truyện. Hàng dừng với một ảnh bìa sát mép trái, và tới được ảnh cuối.
- [ ] Không chạm gì khoảng 5 giây: ảnh lớn tự đổi. Chạm vào thì nó đứng yên một lúc.
- [ ] Kéo từ trên xuống: có vòng quay, rồi nội dung mới.
- [ ] Bấm **Thể loại**: tờ danh sách trượt lên từ dưới. Chọn một thể loại thì tờ đóng và danh sách mở ra.
- [ ] Đang ở dưới trang, bấm lại tab **Trang chủ**: về đầu trang.
- [ ] Thanh tab ở dưới không bị thanh điều hướng của điện thoại che.

Ghi chú:

### B2. Tìm kiếm và danh sách truyện

- [ ] Bấm kính lúp. Bàn phím tự hiện. Gõ `mua ha` (không dấu): gợi ý có hai truyện cùng tên **Mùa Hạ Năm Ấy**. Mở truyện của **Lam An** rồi quay lại: về đúng chỗ trước khi tìm.
- [ ] Tab **Truyện tranh**, cuộn thật nhanh. Không có khoảng trắng kéo dài, không truyện nào hiện hai lần.
- [ ] Đổi giữa dạng hàng và dạng lưới. Tắt app mở lại: vẫn giữ dạng đã chọn.
- [ ] Mở bộ lọc, chọn vài mục. Nút dưới cùng cho biết có bao nhiêu truyện. Ở "Số chương" chọn **Tự nhập**, rồi bấm ô tác giả: bàn phím không che ô đang gõ.
- [ ] Cuộn xuống ở **Truyện tranh**, sang **Truyện audio** rồi quay lại: còn đúng chỗ.

Ghi chú:

### B3. Trang truyện

- [ ] Mở **Long Vương Thức Tỉnh**, bấm trái tim: tim đầy ngay, có thông báo ngắn không che nút. Bấm nhanh hai lần: trở về như trước.
- [ ] Phần giới thiệu dài có "… Xem thêm". Bấm vào thì hiện đủ.
- [ ] Tab **Chương** của Kiếm Tâm Vấn Đạo: tới trang khác bằng ô số, tìm theo số chương, đổi thứ tự. Danh sách mượt, bàn phím không che ô nhập.
- [ ] Ở **Long Vương Thức Tỉnh**, bấm **Chấm điểm của bạn**, chọn số sao, viết vài chữ, gửi. Rồi bấm **Sửa**, sau đó **Xóa**: trước khi xóa app có hỏi lại. (Truyện của chính Minh An, như Kiếm Tâm Vấn Đạo và Hải Tặc Biển Sương, không có nút chấm điểm. Đó là đúng.)
- [ ] Vẫn ở **Long Vương Thức Tỉnh**, cuối phần thông tin có **Báo cáo truyện** và **Báo vi phạm bản quyền** nằm cạnh nhau. Bấm **Báo cáo truyện**, rồi bấm **Gửi báo cáo** khi chưa chọn gì: dòng "Chọn một lý do" hiện ngay trên nút đó.
- [ ] Chọn một lý do, viết ghi chú vài dòng. Bàn phím không che ô đang gõ và nút **Gửi báo cáo**. Bật chế độ máy bay rồi gửi: ngay trên nút có dòng báo lỗi, chữ vừa viết còn nguyên. Tắt chế độ máy bay, gửi lại: có lời cảm ơn. Đóng tờ: nút ghi **Đã báo cáo truyện** và không bấm được.
- [ ] Mở **Kiếm Tâm Vấn Đạo** (truyện của chính Minh An): không có **Báo cáo truyện**, vẫn có **Báo vi phạm bản quyền**.
- [ ] Bấm **Báo vi phạm bản quyền** và gửi khi còn trống. Mỗi ô báo thiếu gì. Bàn phím đang mở vẫn cuộn được tới ô cuối.

Ghi chú:

### B4. Đọc truyện chữ

- [ ] **Chạm hai lần** thật nhanh: thanh công cụ hiện, chạm hai lần nữa thì ẩn. Chạm một lần không có gì xảy ra.
- [ ] Mở **Chữ và màu**. Đổi cỡ chữ và phông: đoạn đang đọc vẫn ở đầu màn hình. Đổi từng màu nền: đồng hồ và pin ở mép trên vẫn đọc được.
- [ ] Mở **Mục lục**: danh sách mở ngay ở chương đang đọc. Nhảy tới một chương khác bằng ô số.
- [ ] Đang mở Mục lục, bấm Quay lại của điện thoại: chỉ tờ đó đóng. Bấm lần nữa mới ra khỏi trang đọc.
- [ ] Đặt điện thoại xuống khi đang đọc, lâu hơn thời gian tự tắt màn hình: màn hình vẫn sáng.
- [ ] Nhấn giữ vào một đoạn trong chương: không bôi đen, không có nút sao chép. Đây là chủ ý.
- [ ] Cuối chương, bấm ô **Viết bình luận…**: một tờ mở ra và bàn phím tự hiện. Gửi xong vẫn ở đúng chỗ đang đọc.

Ghi chú:

### B5. Đọc truyện tranh

Dùng **Hải Tặc Biển Sương**.

- [ ] Kiểu cuộn dọc: ảnh hiện đủ, cuộn mượt. Chạm hai lần để hiện công cụ.
- [ ] Vào **Cài đặt đọc**, chọn **Lật trang**: vẫn đúng trang đang xem.
- [ ] Chạm bên phải: trang sau. Bên trái: trang trước. Vuốt cũng được. Chạm giữa: hiện công cụ.
- [ ] Chạm nhanh hai lần cùng một chỗ, hoặc dùng hai ngón: phóng to. Kéo ảnh đi mọi hướng mà trang không bị lật.
- [ ] Kéo thanh trượt chọn trang: trang chạy theo, không nhảy ngược.
- [ ] Ở trang cuối, lật tiếp: sang chương sau. Ở trang đầu, lật lùi: về trang cuối của chương trước.
- [ ] Chọn **Phải → trái**: chạm, vuốt và thanh trượt đều đổi chiều.
- [ ] Nhấn giữ vào trang tranh: không có gì xảy ra, không có nút lưu ảnh.

Ghi chú:

### B6. Nghe

- [ ] Ở màn **Đang nghe**, kéo thanh thời gian, lùi và tới 15 giây, đổi tốc độ. Tất cả có tác dụng ngay.
- [ ] Ra khỏi màn nghe: trình phát nhỏ nằm trên thanh tab, không che dòng cuối của danh sách nào. Chạm vào nó thì về lại màn nghe.
- [ ] Bấm **Hẹn giờ** đến khi ghi **15'**, khóa máy: sau 15 phút thì im.
- [ ] Chọn hẹn giờ **Hết chương**: dừng khi hết chương, và hẹn giờ tự về "Tắt".
- [ ] Chọn lại **Hết chương**, khóa máy và đợi hết chương. Bấm Phát trên màn hình khóa, nghe nửa phút, bấm dừng rồi mở app: đúng chỗ vừa nghe.
- [ ] Đang nghe, mở app nhạc khác và phát nhạc: Truyện Ơi dừng. Không bao giờ có hai tiếng cùng lúc.
- [ ] Làm ngược lại: đang phát nhạc ở app khác thì mở Truyện Ơi, chưa bấm phát. Ghi lại nhạc kia có bị dừng không.
- [ ] Đang nghe thì đăng xuất: im ngay, màn khóa không còn gì.
- [ ] Đang nghe, vuốt app khỏi danh sách app đang mở. Ghi lại chuyện gì xảy ra. Nếu tiếng còn chạy thì phải còn nút để dừng nó.

Ghi chú:

### B7. Bình luận, báo cáo, chặn

- [ ] Bấm trái tim ở một bình luận: tim đầy, số tăng một. Bấm lại: như cũ.
- [ ] Ở bình luận của **Lam Nhi** (truyện Kiếm Tâm Vấn Đạo), bấm **…**, chọn **Báo cáo**: có thông báo "Đã gửi báo cáo". Mở lại: mục đó ghi "Đã báo cáo" và không bấm được.
- [ ] Cũng ở đó, bấm **…**, chọn **Báo cáo người này**: tờ đang mở đổi thành "Báo cáo Lam Nhi", không nháy, không đóng rồi mở lại. Chọn một lý do, bấm **Gửi báo cáo**: có lời cảm ơn. Đóng tờ, bấm **…** ở một bình luận hoặc đánh giá khác của Lam Nhi nếu có: mục đó ghi **Đã báo cáo người này**.
- [ ] Bấm **…**, chọn **Chặn Lam Nhi**, xác nhận. Bình luận và đánh giá của người này biến mất.
- [ ] Vào **Tôi**, **Người đã chặn**, bấm **Bỏ chặn**. Bình luận của Lam Nhi có lại.
- [ ] Bình luận của chính bạn không có nút **…**.

Ghi chú:

### B8. Tủ truyện và Thông báo

- [ ] Tủ truyện có hai tab kèm số. Đọc thêm một chương rồi quay lại: số chương đã mới.
- [ ] Bấm chuông. Bấm một thông báo chưa đọc: mở đúng chỗ. Quay lại: chấm của nó mất và số trên chuông giảm một.
- [ ] Bấm **Đánh dấu đã đọc hết**: mọi chấm và số biến mất.

Ghi chú:

### B9. Tôi

- [ ] Đổi tên trong **Sửa hồ sơ** rồi **Lưu**: tên mới hiện ngay ở lời chào.
- [ ] Chọn **Sáng**, **Tối**, rồi từng màu nhấn. Tắt app mở lại: vẫn giữ lựa chọn.
- [ ] Bấm biểu tượng mặt trăng ở trên: cả app chuyển tối. Đi qua tất cả các màn trong nền tối: chữ nào cũng đọc được.
- [ ] Bấm **Trợ giúp và chính sách** và **Khu tác giả**: mở trang web. Đóng lại thì về app. Trang web có thể đòi đăng nhập riêng.

Ghi chú:

### B10. Truyện 18+

App không có công tắc 18+. Công tắc nằm ở mục Tôi trên trang web.

- [ ] Khi công tắc tắt, tìm "Đêm Trắng Sài Gòn" trong app: không thấy.
- [ ] Bật **Hiện truyện 18+** trên web, trở lại app, tìm lại: thấy và mở được.
- [ ] Để trang truyện đó mở, tắt công tắc trên web rồi trở lại app: truyện được thay bằng màn chặn, chỉ có nút **Quay lại**.

Ghi chú:

### B11. Quên mật khẩu

Máy chủ thử không gửi email. Nội dung thư hiện trong cửa sổ lệnh đang chạy trên máy tính.

Hãy tạo một tài khoản mới để thử, như ở A10. Đổi mật khẩu của tài khoản mẫu thì `matkhau-dev` không còn dùng được cho nó, cho tới khi đưa dữ liệu về như ban đầu.

- [ ] Ở màn đăng nhập bấm **Quên mật khẩu?**, nhập email của tài khoản mới đó. App báo đã gửi liên kết.
- [ ] Trong cửa sổ lệnh có một liên kết. Mở nó trên máy tính, đặt mật khẩu mới, rồi đăng nhập vào app bằng mật khẩu đó.

Ghi chú:

### B12. Tài khoản bị khóa

Trên máy tính, mở địa chỉ của máy chủ thử và đăng nhập bằng quản trị viên mẫu `thu-ha@example.com` (mật khẩu `matkhau-dev`), rồi vào `/quan-tri`. Trên điện thoại, đăng nhập **Kiếm Khách**.

- [ ] Trên web, ở bảng **Người dùng**, tìm Kiếm Khách, bấm **Khóa tài khoản** và xác nhận. Dưới tên hiện "Đã khóa từ …".
- [ ] Trên điện thoại, bấm nút Home rồi mở lại app: app về màn đăng nhập, không nháy qua lại.
- [ ] Đăng nhập lại Kiếm Khách với mật khẩu đúng: app báo "Tài khoản này đã bị khóa do vi phạm quy định…". Gõ sai mật khẩu thì vẫn là câu "Email hoặc mật khẩu không đúng".
- [ ] Trên web bấm **Mở khóa**. Trên điện thoại đăng nhập lại được như trước.

Ghi chú:

---

## Phần C. Khi mạng yếu, và cài đặt đặc biệt của máy

### C1. Mất mạng

- [ ] Bật chế độ máy bay rồi mở app: có thẻ báo lỗi và nút **Thử lại**, không phải màn trắng. Ra khỏi app, bật mạng, quay lại: app tự vào.
- [ ] Đang ở trang chủ, mất mạng, kéo xuống: nội dung cũ vẫn còn, có thông báo ngắn.
- [ ] Mất mạng, gửi bình luận: có dòng báo lỗi, chữ bạn gõ vẫn còn. Bấm trái tim: tim trở lại như cũ và có thông báo.
- [ ] Mất mạng khi đang nghe: tiếng chạy hết phần đã tải, sau đó báo lỗi kèm **Thử lại**. Có mạng, bấm **Thử lại**: phát tiếp đúng chỗ.
- [ ] Mất mạng ngay khi một chương audio vừa bắt đầu: hết chương thì app báo không tải được chương sau, hoặc không phát được, chứ không im lặng. Có mạng, bấm **Thử lại**: phát chương sau.
- [ ] Đang đọc tranh thì mất mạng: trang chưa tải có nút **Thử lại**.

Ghi chú:

### C2. Để app lâu

- [ ] Để app ở trang chủ hơn một phút, đọc hoặc bình luận gì đó trên web, rồi trở lại app: trang chủ và chuông tự mới.
- [ ] Để app mở ở tab **Truyện tranh** hơn một giờ rồi quay lại: danh sách được tải mới và về đầu trang. Chỉ rời đi vài phút thì vẫn đúng chỗ cũ.
- [ ] Cũng để hơn một giờ, nhưng bật chế độ máy bay trước khi quay lại: danh sách vẫn đủ và vẫn ở chỗ cũ. Có mạng, ra khỏi app rồi quay lại: danh sách mới, ở đầu trang.

Ghi chú:

### C3. Chữ lớn nhất

Mở một chương truyện chữ, đọc tới giữa chương. Không tắt app: ra cài đặt của điện thoại, đặt cỡ chữ lên lớn nhất, rồi quay lại app.

- [ ] App vẫn ở chương đó, không chạy lại từ đầu. Chữ to lên, đoạn đang đọc vẫn ở đầu màn hình.
- [ ] Trang chủ, danh sách, trang truyện, tủ truyện, màn nghe, Tôi: không chữ nào bị cắt hay đè lên nhau. Tên dài có thêm một dòng.
- [ ] Ở danh sách chương audio và gợi ý tìm kiếm, bấm sát mép dưới của một hàng: mở đúng hàng đó.
- [ ] Ở ô viết bình luận, nút **Gửi** vẫn nằm trên bàn phím.

Ghi chú:

### C4. Giảm chuyển động, trình đọc màn hình

- [ ] Bật "Xóa ảnh động" (hoặc "Giảm chuyển động") trong phần Hỗ trợ tiếp cận của máy rồi quay lại app, không cần tắt app: không gì tự chạy, trang tranh đổi mà không trượt. Ở trang chủ, cuộn xuống rồi bấm lại tab **Trang chủ**: danh sách nhảy ngay lên đầu.
- [ ] Nếu bạn biết dùng TalkBack: đi qua trang chủ, trang truyện, trang đọc, màn nghe. Mọi nút đều được đọc tên, theo thứ tự từ trên xuống. Trong trang đọc có nút "Hiện công cụ".

Ghi chú:

### C5. Bấm ngay sau thông báo ngắn

- [ ] Gửi một báo cáo ở bình luận. Trong lúc thông báo ngắn còn hiện, bấm ngay vào nút khác. Nút đó phải nhận, không phải bấm lần hai.

Ghi chú:

---

## Phần D. Thông báo đẩy

**Phần này chỉ thử được khi có đủ hai thứ.** Cách làm nằm ở bước 13, mục "Việc của chủ dự án lúc deploy" trong `README.md` của dự án.

1. Bản cài được làm **sau khi** có dự án Firebase và mã dự án Expo. Bản cài cũ không dùng được cho phần này.
2. Máy chủ thử được bật kèm khóa của Expo. Trong cửa sổ PowerShell, gõ hai dòng này thay cho lệnh `start` ở phần Chuẩn bị, với mã truy cập ở bước 13.7 nằm giữa hai dấu nháy. Máy tính cần có Internet, và đừng chụp màn hình cửa sổ này.

   ```powershell
   $env:EXPO_ACCESS_TOKEN = 'mã truy cập'
   node apps/mobile/scripts/test-server.mjs start
   ```

Khi còn thiếu, phần còn lại của app vẫn chạy như thường. Mục **Thông báo** trong tab Tôi cho biết thiếu gì:

| Bạn thấy | Nghĩa là |
| --- | --- |
| Không có dòng **Thông báo trên thiết bị này** | Máy chủ chưa có khóa |
| Có dòng đó, ghi "Bản app này chưa nhận được thông báo đẩy." (có khi chỉ sau lần đầu gạt bật) | Bản cài chưa có Firebase hoặc chưa có mã dự án |

**Hai tài khoản.** Trên điện thoại đăng nhập **Kiếm Khách**, người nhận thông báo. Trên máy tính mở địa chỉ của máy chủ thử, đăng nhập **Minh An**, tác giả của Kiếm Tâm Vấn Đạo. Tác giả không nhận thông báo về truyện của chính mình, nên không dùng Minh An trên điện thoại.

**Đăng một chương mới**, việc này lặp lại ở nhiều mục dưới đây: trên máy tính, vào **Tôi**, **Khu tác giả**. Ở truyện **Kiếm Tâm Vấn Đạo** bấm **Chương mới**, gõ tên chương và vài chữ nội dung, bấm **Đăng chương**. Thông báo thường tới sau vài giây.

### D1. Bật

- [ ] Trên điện thoại, mở **Kiếm Tâm Vấn Đạo** và bấm trái tim để theo dõi.
- [ ] Tắt hẳn app, mở lại, đi qua vài màn. App **không** tự hỏi xin quyền gửi thông báo.
- [ ] Vào **Tôi**, mục **Thông báo**, gạt **Thông báo trên thiết bị này**. Điện thoại hỏi có cho phép không (Android 12 trở về trước thì không hỏi). Chọn **Cho phép**. Công tắc mờ một lúc rồi mới chuyển sang bật.
- [ ] Tắt hẳn app rồi mở lại: công tắc vẫn bật.

Ghi chú:

### D2. Từ chối

Gỡ app rồi cài lại và đăng nhập **Kiếm Khách**, để điện thoại hỏi lại từ đầu. Android 12 trở về trước không hỏi, nên bỏ qua hai ô đầu.

- [ ] Gạt bật, chọn **Không cho phép**. Công tắc biến mất, có câu "Bạn đã chặn thông báo. Mở cài đặt của điện thoại để cho phép." và nút **Mở cài đặt**.
- [ ] Bấm **Mở cài đặt**. Điện thoại mở trang cài đặt của đúng app này. Bật thông báo ở đó rồi quay lại app: công tắc hiện lại, và gạt thì bật được mà không hỏi nữa.
- [ ] Đang bật, vào cài đặt của điện thoại tắt thông báo của app rồi quay lại: công tắc không còn ở trạng thái bật. Cho phép lại trước khi sang mục sau.

Ghi chú:

### D3. Có chương mới

- [ ] App đang mở ở trang chủ, đăng một chương. Không có gì hiện đè lên màn hình, không có tiếng. Số trên chuông tăng một.
- [ ] Bấm nút Home để app chạy nền, đăng một chương. Thông báo hiện ra, có hình quyển sách nhỏ, tên truyện và số chương vừa đăng. Bấm vào: app mở đúng chương đó. Bấm Quay lại thì về màn trước đó, và số trên chuông không tính thông báo vừa bấm.
- [ ] Vuốt app khỏi danh sách app đang mở, đăng một chương. Thông báo vẫn tới. Bấm vào: app mở thẳng chương đó, chỉ một lần. Bấm Quay lại thì về trang chủ.
- [ ] Sau đó bấm Quay lại cho tới khi ra khỏi app (đừng vuốt tắt), rồi mở lại từ danh sách app gần đây: app ở trang chủ, không tự mở lại chương lúc nãy. Làm lại một lần nữa, lần này mở từ biểu tượng: cũng vậy.
- [ ] Để app chạy nền, đăng **hai chương liền nhau**. Danh sách thông báo của điện thoại chỉ còn một dòng, là chương sau.

Nếu thông báo không tới khi app đã tắt: ghi lại tên điện thoại và máy có đang bật tiết kiệm pin không. Nếu bạn đã bấm **Buộc dừng** trong cài đặt thì Android không giao thông báo cho tới khi mở lại app. Đó là đúng.

Ghi chú:

### D4. Truyện 18+ không bị nêu tên

Trên máy tính, ở **Khu tác giả**, bấm **Sửa truyện** ở **Kiếm Tâm Vấn Đạo**, bật **Truyện có nội dung 18+**, bấm **Lưu thay đổi**. Thử xong thì tắt lại.

- [ ] Để app chạy nền, đăng một chương. Thông báo chỉ ghi "Truyện bạn theo dõi vừa có chương mới.", không có tên truyện.
- [ ] Bấm vào: app mở màn **Thông báo**. Tin đó còn chấm chưa đọc.

Ghi chú:

### D5. Đăng xuất

App đang mở thì không bao giờ hiện thông báo, kể cả ở màn đăng nhập. Vì vậy phải bấm nút Home **trước khi** đăng chương thì các ô "không có gì tới" mới có nghĩa.

- [ ] Để app chạy nền, đăng một chương và **chưa bấm** vào thông báo. Mở app bằng biểu tượng, đăng xuất. Thông báo đó biến mất khỏi danh sách của điện thoại.
- [ ] Vẫn đang đăng xuất, bấm nút Home, đăng thêm một chương rồi chờ nửa phút. Không có gì tới.
- [ ] Đăng nhập **Minh An** trên điện thoại. Công tắc **Thông báo trên thiết bị này** đang tắt.
- [ ] Đăng xuất, đăng nhập lại **Kiếm Khách**, gạt bật. Bật chế độ máy bay, đăng xuất, chờ một phút. Tắt chế độ máy bay, vẫn để app mở ở màn đăng nhập thêm nửa phút. Bấm nút Home, đăng một chương rồi chờ nửa phút. Không có gì tới.
- [ ] Đăng nhập lại **Kiếm Khách**. Công tắc vẫn bật như trước, không phải gạt lại. Bấm nút Home rồi đăng một chương: có thông báo.

Ghi chú:

### D6. Bấm thông báo khi đã đăng xuất

Bình thường đăng xuất rồi thì không còn thông báo nào tới. Muốn có một cái để bấm thì phải đăng xuất lúc mất mạng rồi tắt app ngay, vì app còn mở thì có mạng lại là nó tự gỡ nốt.

- [ ] Đăng nhập **Kiếm Khách**, công tắc đang bật. Bật chế độ máy bay, đăng xuất, vuốt app khỏi danh sách app đang mở. Tắt chế độ máy bay, **chưa mở app**, rồi đăng một chương. Thông báo tới. Bấm vào: app hiện màn đăng nhập. Đăng nhập lại Kiếm Khách: app mở chương đó, và bấm Quay lại thì về trang chủ.

Ghi chú:

---

## Phần E. Đăng nhập bằng Google

**Bản cài không có mã của Google** chỉ cần một ô này, rồi bỏ qua phần còn lại:

- [ ] Màn đăng nhập và màn đăng ký giống như trước: không có chữ "Google", không có chữ "hoặc", không có khoảng trống lạ phía trên ô Email.

**Bản cài có mã** cần khóa Google ở cả bản cài và máy chủ thử: xem mục "Đăng nhập Google và Apple" trong `apps/mobile/README.md`. Điện thoại phải có Dịch vụ Google Play. Dùng tài khoản Google của chính bạn; tốt nhất là máy có hai tài khoản.

### E1. Vào app

- [ ] Mở màn đăng nhập. Nút **Tiếp tục với Google** có chữ G nhiều màu, nằm trên ô Email. Lúc nút hiện ra, ô Email không nhảy chỗ. Xem cả giao diện tối.
- [ ] Bấm nút, rồi đóng khung chọn tài khoản. Không có thông báo lỗi nào, chữ đã gõ trong ô Email còn nguyên, bấm lại được.
- [ ] Bấm nút, chọn tài khoản. Vào thẳng trang chủ với tên ở Google.
- [ ] Tắt hẳn app rồi mở lại. Vẫn đăng nhập.
- [ ] Đăng xuất, bấm lại nút Google. Điện thoại **hỏi chọn tài khoản**, không tự vào bằng tài khoản cũ.
- [ ] Chọn tài khoản Google thứ hai. Không thấy gì của người trước.

Ghi chú:

### E2. Khi có trục trặc

- [ ] Bật chế độ máy bay, bấm nút Google. Có một dòng chữ đỏ tiếng Việt trên màn đăng nhập, app không treo. Tắt chế độ máy bay, bấm lại thì vào được.
- [ ] Bấm nút, để nguyên khung chọn tài khoản, bấm nút Home, mở lại app từ biểu tượng rồi mới chọn. Vào được, hoặc phải bấm lại nút; app không treo.
- [ ] Nếu hiện "(mã 10)": dừng lại và báo. Google chưa biết khóa ký của bản cài này.

Ghi chú:

### E3. Email đã có tài khoản

- [ ] Đăng ký bằng email và mật khẩu, dùng đúng địa chỉ Gmail của bạn. Đăng xuất, bấm nút Google, chọn tài khoản đó. App không cho vào mà nói email này chưa xác nhận và chỉ cách dùng "Quên mật khẩu".
- [ ] Làm theo: **Quên mật khẩu**, lấy liên kết trong cửa sổ đang chạy máy chủ, đặt mật khẩu mới. Bấm nút Google lần nữa thì vào đúng tài khoản cũ.

Ghi chú:

### E4. Xóa tài khoản

- [ ] Đăng nhập bằng Google, xóa tài khoản như ở A10. App về màn đăng nhập và báo "Đã xóa tài khoản."
- [ ] Bấm nút Google, chọn lại đúng tài khoản đó. App tạo một tài khoản mới, trống.

Ghi chú:

---

## Đã biết, không cần báo

**Do máy chủ và dữ liệu thử**

- Không có nút **Tiếp tục với Google** nếu bản cài làm không có mã của Google. Hãy dùng email. Có nút thì thử Phần E.
- Audio chỉ là tiếng "tút" dài một phút. Chương truyện chữ chỉ có vài đoạn văn giống nhau.
- Số bình luận, lượt đọc của truyện mẫu lớn hơn nhiều so với số bình luận thật sự có.
- Các ô chọn ở mục **Thông báo** trong Tôi được lưu lại, nhưng máy chủ thử không gửi email, và chỉ gửi thông báo đẩy khi được bật kèm khóa (đầu Phần D).
- Đăng nhập sai liên tiếp nhiều lần thì phải đợi một chút mới thử tiếp được.

**Do chủ ý**

- Chữ trong chương không chép được.
- Tủ truyện hiện chương đã **đọc**, kể cả khi bạn vừa nghe. Nghe chỉ đưa truyện lên đầu danh sách.
- Đọc tranh kiểu lật trang: hai cái chạm nhanh ở hai chỗ xa nhau thì chỉ cái sau được tính.
- Chọn chất lượng **Tiết kiệm** thì trang tranh kế tiếp hiện chậm hơn một chút.
- Khu tác giả và quản trị chỉ có trên web.
