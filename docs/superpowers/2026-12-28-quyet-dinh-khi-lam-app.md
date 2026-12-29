# Các quyết định đã tự chọn khi làm app di động

Ghi ngày 2026-12-28, sau khi code xong kế hoạch 2 (các màn hình) và kế hoạch 3 (thông báo đẩy, phát hành). Bổ sung ngày 2026-12-29: kế hoạch 4 (báo cáo truyện và người dùng, đăng nhập Google và Apple).

Khi làm theo kế hoạch, có những chỗ spec và kế hoạch không nói tới hoặc nói trái nhau. Những chỗ đó đã được chọn một cách làm và làm tiếp, không dừng lại hỏi. Bảng dưới liệt kê tất cả. Dòng nào không đúng ý thì báo lại. Cột cuối cho biết đổi lại tốn gì.

## Nên xem trước

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Truyện mở từ mục "Truyện audio" chỉ có nút Nghe, không có nút chuyển sang đọc. Web và app như nhau | Spec giao diện ghi chế độ do cách vào quyết định. Trước đó danh sách audio lại mở truyện ở chế độ đọc | Thêm một nút |
| Tủ truyện hiện chương đã **đọc**, kể cả khi vừa nghe. Nghe chỉ đưa truyện lên đầu | API không trả chương đã nghe, web cũng vậy | Thêm một trường API và một dòng ở hai bên |
| Bấm một truyện trong tủ thì mở trang truyện, không mở thẳng chương | Spec 6.10 và web như vậy, một dòng trong kế hoạch nói khác | Đổi một liên kết |
| Chương audio sau được tải ngay khi chương trước bắt đầu phát | Nếu không, nút "chương sau" trên màn hình khóa không làm gì | Thêm một lượt gọi server cho mỗi chương nghe dở |
| Chữ trong chương không chọn, không chép được, cả app và web | Bạn yêu cầu | |
| Phiên đăng nhập hết hạn quá 30 ngày thì server xóa, kèm đăng ký nhận thông báo của máy đó | Nếu không, máy đã đăng xuất lúc mất mạng sẽ nhận thông báo của người cũ mãi | Đổi một con số |
| Sentry không nhận địa chỉ IP, chữ gõ trong địa chỉ trang, nội dung ghi ra console. Vẫn nhận mã số tài khoản trong đường dẫn trang quản trị | Trang chính sách hứa đã bỏ thông tin cá nhân. Mã số không cho người ngoài biết đó là ai | Cắt thêm một chỗ, hoặc thêm một chữ vào trang chính sách |
| Chưa có cách khóa hẳn một tài khoản. Quản trị viên chỉ khóa bình luận 7 ngày | Đây là tính năng mới trên web, chờ bạn quyết. Apple (mục 1.2) đòi loại được người dùng vi phạm, và hai trang chính sách bản nháp đang nói tới "khóa tài khoản" | Apple có thể từ chối app. Cần làm thêm tính năng, hoặc sửa hai trang |
| Đăng nhập Google và Apple đã code xong nhưng tắt, tới khi có khóa | Chưa có tài khoản Google, Apple của bạn. Riêng Apple còn chờ bạn quyết 99 USD mỗi năm | Không: thiếu khóa thì không có nút |
| `docker-compose.yml` chỉ mở Postgres và kho S3 trên máy này | Mật khẩu nằm sẵn trong repo, mà cổng đang mở cho cả mạng Wi-Fi | Máy khác trong nhà không vào được cơ sở dữ liệu |

## Đăng nhập và nhiều người dùng chung máy

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Không có thông báo "tài khoản bị khóa" lúc đăng nhập | Server không chặn đăng nhập vì lý do này, "khóa" chỉ là cấm bình luận | Một dòng chữ |
| Mở app thì gia hạn phiên, nhiều nhất mỗi giờ một lần | Nếu không, người chỉ dùng app bị đăng xuất sau 7 ngày | Một lượt gọi |
| Lỗi còn sót ở phần gọi server được sửa trong app, không sửa gói dùng chung | Ít chỗ bị ảnh hưởng hơn | Một sửa nhỏ ở gói chung |
| Câu trả lời đến muộn của phiên cũ không được đụng vào phiên mới | Tránh lẫn dữ liệu khi đổi tài khoản | Không |
| Mọi màn cần đăng nhập nằm trong một nhóm có canh cửa, có test giữ | Quên một dòng cũng không mở màn cho khách | Chuyển vài tệp |
| Cài đặt đọc thuộc về tài khoản, đăng xuất là xóa khỏi máy | Nếu không, người sau bị ghi đè cài đặt của người trước | Một dòng |
| Khi đã có người đăng nhập thì chỉ câu trả lời mới nhất của server được tính. Trước đó thì câu trả lời đúng nào cũng cho vào | Tên cũ không hiện lại, mà mạng chậm cũng không chặn đăng nhập | Một điều kiện |
| Đăng xuất khi còn một lượt theo dõi đang chờ: có test riêng | Lượt đó không được gửi dưới tên người sau | Hai test |

## Trang chủ, tìm truyện, trang truyện

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Hợp đồng API của trang chủ có thêm mục "Đọc tiếp" | Server đã trả, web đã hiện | Một trường |
| Một mục hỏng trong danh sách thì bỏ mục đó, không bỏ cả trang | Spec 6.6 | Một hàm |
| Chuông hiện "9+" từ 10 trở lên | Spec thông báo và web như vậy, kế hoạch ghi nhầm "99+" | Một con số |
| Có màn tìm kiếm toàn màn hình kèm gợi ý, và màn viết đánh giá riêng | Web có, kế hoạch quên | Hai màn |
| Danh sách xếp hạng dùng `list=rank` | Kế hoạch ghi sai tên | Không |
| Quay lại app sau hơn một phút thì trang chủ và chuông tự tải mới | Mở app sáng hôm sau không thấy tin hôm qua | Một lượt gọi |
| Danh sách khám phá chỉ tự tải lại sau một giờ | Sớm hơn thì người vừa đọc xong một truyện quay lại bị mất chỗ | Một con số |
| Xóa bộ lọc cuối cùng thì về lại danh sách ban đầu của tab | Đúng yêu cầu trong kế hoạch, trước đó bị kẹt | Một dòng |
| Truyện 18+: một lớp chắn chung cho trang truyện, đọc, nghe, bình luận; app hỏi lại server mỗi lần mở lên | API không tự ẩn chương 18+, chỉ web ẩn. Tắt 18+ trên web thì app phải theo | Một lượt gọi mỗi lần mở app |
| Màn chắn 18+ nói rõ cài đặt "Hiện truyện 18+" nằm trên web | Spec yêu cầu câu đó | |
| Lựa chọn dài trong nút chia ô được rộng hơn | "Truyện tranh" bị xuống dòng | Độ rộng ở 13 chỗ |

## Đọc, nghe, bình luận

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Mở lại chương thì hỏi server chỗ đang đọc, và không gửi vị trí mới trước khi đã về đúng chỗ | Nếu không, chỗ cũ bị ghi đè | Không |
| Đổi giữa cuộn và lật trang thì quy đổi chỗ đang đọc | Web chỉ hiện chỗ của đúng kiểu đọc đó | Nhỏ |
| Cuộn tới đáy ở chương cuối thì chương đó tính là đã đọc | Chương cuối ngắn sẽ không bao giờ được tính | Tính sớm vài dòng |
| Hẹn giờ đã hết mà bấm Phát thì tắt hẹn giờ và phát | Người bấm Phát là muốn nghe | Một dòng |
| Ba lỗi làm mất chỗ đang nghe được sửa ngay trong đợt review | Mất chỗ là lỗi người dùng thấy rõ | Đợt sửa dài hơn |
| Thử khóa màn hình 30 phút và chọn thư viện phát audio chờ máy thật | Máy ảo không cho kết quả đúng | |
| Bình luận chỉ hiện sau khi server nhận | Server có thể từ chối, web cũng vậy | Một chỗ hiện sớm |
| Bình luận: tuổi đếm từ lúc tải, có test thật cho bàn phím, server bớt đọc truyện hai lần | Đúng quy tắc chung, đỡ tải cho cả web | Đợt sửa dài hơn |

## Giao diện chung

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Bóng đổ đi theo nền sáng tối và màu nhấn | Web như vậy | Một hàm |
| App chỉ giữ các màu có dùng | Bớt thứ thừa | Vài dòng |
| Màn lỗi và thông báo ngắn giữ chữ, trạng thái, thời gian của web, bỏ hình trang trí | Đủ dùng | Thêm trang trí sau |
| Thông báo ngắn hiện cả khi bảng đang mở, không che nút của biểu mẫu | Nếu không, người dùng không thấy lỗi | Một khoảng cách |
| Màn Thông báo và chuông: bốn lỗi nhỏ sửa cùng lúc | Cùng tệp | Vài dòng |
| Ảnh đại diện được thu nhỏ trước khi mở, tệp tạm được dọn cả lúc mở app | Ảnh 50 đến 200 MP có thể làm app tắt | Vài dòng |
| Mục "Thông báo" ở Tôi luôn hiện; công tắc email chỉ hiện khi server có gửi email | Các loại thông báo còn dùng cho web và app | Trên server không gửi gì, ô chọn vẫn lưu |
| Tải lại danh sách thông báo thì tải đủ các trang đã mở | Đã thử chỉ tải trang đầu: người đang ở trang 3 bị mất chỗ | Thêm vài lượt gọi |

## Thông báo đẩy

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Truyện 18+ trong thông báo: không gửi tên, đường dẫn hay nhãn của truyện. Bấm vào thì mở danh sách thông báo | Expo và Google đọc được nội dung thông báo | Thêm một lần bấm. Hai thông báo 18+ đè lên nhau |
| Server chưa có `EXPO_ACCESS_TOKEN` thì app ẩn công tắc. **Đừng gỡ khóa này sau khi phát hành**, công tắc sẽ mất với cả người đã bật | Không hiện công tắc vô dụng | Một trường API |
| Mỗi lần vào app thì máy đăng ký lại | Server bỏ đăng ký cùng với phiên cũ | Một lượt gọi |
| Đăng xuất thì gỡ máy khỏi danh sách nhận. Mất mạng thì thử lại khi có mạng | Người sau không nhận thông báo của người trước | Trong lúc chờ, thông báo cũ vẫn có thể tới |
| Gửi với mức ưu tiên cao | Nếu không, máy đang ngủ nhận muộn | Một chữ |
| Mã nhóm chỉ dùng cho iOS, Android dùng nhãn thay thế | Android giới hạn bốn nhóm, quá thì mất thông báo | Một trường |
| Máy của dự án Expo khác được gửi riêng | Nếu không, một máy lạ làm hỏng thông báo của mọi người | Vài dòng. Bị phá thì gửi chậm hơn |
| Phiếu báo cũ không xóa máy vừa đăng ký lại. Phiếu quá 24 giờ thì bỏ | Nếu không, máy mất thông báo mà không ai biết | Không |
| Từ chối quyền một lần thì lần sau vẫn hỏi lại được. Chỉ khi máy chặn hẳn mới chỉ sang phần cài đặt | Android 13 trở lên báo "từ chối" cả khi chưa hỏi | Hỏi thêm một lần |
| Bản cài chưa có Firebase thì ghi "Bản app này chưa nhận được thông báo đẩy." | Nói thật thay vì báo lỗi | Câu chữ |
| Bấm thông báo khi phiên hết hạn: đăng nhập lại rồi mở đúng truyện. Thông báo đã mở không mở lại cho người sau | Đúng điểm cần giữ của kế hoạch | Không |
| Thông báo **chưa** mở mà bấm ở màn đăng nhập thì mở cho người đăng nhập tiếp theo | Cần đúng hai người trong một lần, chỉ lộ một trang truyện | Một điều kiện |
| Google không tự lấy mã nhận thông báo khi chưa ai bật | Người không bật thì không gửi gì cho Google | Không |

## Server và cơ sở dữ liệu

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Sửa thứ tự khóa khi thích, bình luận và xóa | Hai việc cùng lúc có thể làm một bên báo lỗi | Không |
| Người vừa được đặt làm quản trị không tự xóa được tài khoản | Kiểm vai trò phải nằm trong cùng giao dịch | Không |
| Hai quản trị xử lý cùng một truyện, hoặc xóa truyện đúng lúc đang đăng chương: một bên có thể gặp lỗi, bấm lại là được | Hiếm, không hỏng dữ liệu | Một trang lỗi hiếm gặp |
| App thử dùng cơ sở dữ liệu `truyen_app` và kho riêng | Không đụng dữ liệu của bạn trong `truyen` | Không |
| Ghim phiên bản một số thư viện trong `pnpm-workspace.yaml` | React Native và bản React thứ hai lọt vào web | Thư viện mới cần thêm một dòng |
| `lint` và hook commit kiểm cả app | Bắt lỗi sớm | Commit chậm hơn |

## Báo cáo, đăng nhập Google và Apple

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Google trên Android dùng hộp chọn tài khoản của máy, không mở trình duyệt như spec ghi | Cách qua trình duyệt để người khác lừa bạn đăng nhập vào tài khoản của họ | Đổi một thư viện |
| Thư viện Google là bản miễn phí, dùng cách đăng nhập kiểu cũ của Google | Google gọi cách này là lỗi thời nhưng chưa công bố ngày ngừng | Viết lại một tệp |
| Không gửi mã chống dùng lại (nonce) cho Google | Bản miễn phí không gửi được. Mã đăng nhập chỉ dùng cho app này và sống nhiều nhất một giờ | Đổi thư viện |
| Báo cáo một người từ menu bình luận hoặc đánh giá của họ. Truyện của một tác giả thì báo cáo truyện | App và web không có trang hồ sơ công khai | Thêm một chỗ bấm |
| Điều hành viên khóa bình luận được cả quản trị viên và điều hành viên khác | Quyền này có từ trước, và ai trong họ cũng gỡ được | Một điều kiện |
| Điều hành viên xem và bỏ qua được báo cáo về chính mình | Như trên, chưa chặn | Một điều kiện |
| Hai bảng báo cáo chưa có chỉ mục cho lúc xóa tài khoản | Bảng còn nhỏ, giống bảng báo lỗi chương | Xóa tài khoản chậm nếu có rất nhiều báo cáo; thêm một migration |
| `APPLE_CLIENT_ID` điền giống mã app, không cần tạo Services ID | Web không có nút Apple | Tạo thêm một mã ở Apple |
| Đặt lại mật khẩu thì mọi máy đang đăng nhập đều bị thoát. Tài khoản chưa xác nhận còn bị gỡ mọi liên kết Google, Apple có từ trước | Người chiếm email của người khác từ trước không giữ được đường vào | Đăng nhập lại trên các máy |
| Đăng nhập bằng mật khẩu chậm thêm khoảng 0,1 giây | Server kiểm mật khẩu lần nữa, để mật khẩu cũ không lọt qua đúng lúc đang đặt lại | Vài dòng code |
| Tên không hợp lệ lúc đăng ký được sửa cho hợp lệ, không bị từ chối. Tên một chữ cái thành "Bạn đọc" | Form không có câu báo cho lỗi này | Một câu báo ở hai form |
| Apple không xác nhận được thì bấm lần nữa vẫn xóa được tài khoản | Nếu không, Apple hỏng là không xóa được. App có thể còn nằm trong danh sách ở tài khoản Apple của người đó | Vài dòng code |
| Bản cài có mã Google mà server chưa có khóa thì trên form còn một khoảng trống | Thu lại sẽ đẩy ô đang gõ. Chỉ xảy ra khi cài đặt lệch nhau | Một điều kiện |

## Phát hành

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Làm sẵn mọi tệp không cần tài khoản: cấu hình build, danh sách quyền, bài giới thiệu, phần khai dữ liệu, biểu tượng | Phần còn lại cần tài khoản và quyết định của bạn | Một commit nhỏ sau |
| Build dừng khi địa chỉ server viết sai, hoặc bản phát hành không dùng `https://` | Tránh một bản cài không kết nối được | Không |
| App chỉ xin 10 quyền, chặn 25 quyền do thư viện kéo vào | Kho ứng dụng hỏi lý do từng quyền | Không |
| Bản iPhone (Task 3) chưa làm | Chờ bạn quyết, tốn 99 USD mỗi năm | |
| Bỏ hẳn: kiểm phiên bản thư viện của web trong CI, mở liên kết web khi chưa đăng nhập, nút Quay lại sau khi mở app từ liên kết | Chưa có trang nào dẫn vào app | Nhỏ, đã biết |

## Những chỗ nhỏ biết mà để lại

- Mở app bằng biểu tượng trong vòng một phút sau lần tải trước: chuông có thể còn số cũ, tới một phút.
- Đóng danh sách thông báo khi nó đang tải lại: các lần tải sau gọi server ba lần thay vì một.
- Vị trí đọc gửi lỗi thì không gửi lại, giống web. Chữ đang gõ mất khi phiên hết hạn, theo spec.
- Nhãn nút có tên tác giả hoặc thẻ truyện vẫn vào nhật ký của Sentry. Đó là tên công khai.
- Expo ngừng chạy đúng lúc gửi thì thông báo đó mất, không gửi lại. Spec chọn "nhiều nhất một lần".
- Lý do tự gõ khi báo cáo bình luận hoặc đánh giá mà có ký tự NUL thì server báo lỗi 500. Bàn phím thường không gõ được ký tự này.
- `/get-access-token` và `/refresh-token` của thư viện đăng nhập còn mở dù không ai dùng. Chúng chỉ chạm tới tài khoản của chính người gọi.
- Trang hướng dẫn xóa tài khoản còn thiếu hai trường hợp app vẫn nằm trong tài khoản Apple: iPhone đang dùng tài khoản Apple khác, và Apple từ chối gỡ.
- `apps/mobile/store/quyen-rieng-tu.md` chưa nói phải trả lời mục "Chia sẻ" thế nào cho ảnh lấy từ Google. Cần điền trước khi gửi lên kho một bản có đăng nhập Google.
- Hai câu ghi chú trong `apps/web/src/server/auth.ts`, chỗ xử lý tên lúc đăng ký, chưa đúng hẳn với code.

## Cách làm

| Quyết định | Vì sao | Nếu sai thì mất gì |
| --- | --- | --- |
| Không build và không thử máy ảo theo từng việc. Build sau khi xong hết | Bạn yêu cầu | |
| Model mạnh làm và review các việc khó. Có lúc định dùng model nhẹ hơn cho nhanh, rồi bỏ khi bạn nói ưu tiên chất lượng | Bạn yêu cầu | Thời gian |
| Các việc ở khác thư mục được làm cùng lúc với review chỉ đọc | Nhanh hơn, không giảm chất lượng | Một lần chờ |
| Mỗi kế hoạch có một lần review tổng và một đợt sửa cuối. Lỗi nhỏ thấy sau đó được ghi lại, chuyển sang việc sau | Tránh sửa vòng vòng | Vài lỗi nhỏ đã biết |
| Thêm hai đợt dọn lỗi nhỏ, cho server và cho app | Gom những lỗi các đợt review để lại | Thời gian |
| Ngày 28-12 Postgres của bạn đang tắt nên để yên. Test chạy trên một Postgres tạm | Bật lên là cổng lại mở ra Wi-Fi | Không |
| Tải một máy ảo Android về ổ D | Lúc đầu chưa có điện thoại để thử | Vài GB, xóa được |
