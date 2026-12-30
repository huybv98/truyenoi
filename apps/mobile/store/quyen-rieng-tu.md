# Trả lời các biểu mẫu của Google Play và App Store

Tệp này dành cho người điền biểu mẫu. Mỗi câu trả lời đã được đối chiếu với code của app (`apps/mobile/src`, `packages/api`), của server và với trang Chính sách bảo mật (`apps/web/src/lib/info-pages.ts`). Câu hỏi lấy từ tài liệu của hai kho, đọc ngày 28/12/2026; nguồn ở cuối tệp. Chưa ai mở biểu mẫu thật, nên thứ tự và tên nút có thể khác một chút. Mục có dấu * là theo hiểu biết chung, tài liệu đã đọc không ghi rõ câu hỏi.

Chỗ có dấu **[CHƯA CHỐT]** là việc bạn phải quyết định hoặc phải làm trước khi nộp.

App thêm một gói, một quyền hay gửi thêm một loại dữ liệu thì phải sửa tệp này và cả biểu mẫu. Google có thể gỡ app khi câu trả lời không đúng với thực tế.

## 1. Việc phải có trước

| Cần | Hiện giờ |
| --- | --- |
| Tên miền chính thức | **[CHƯA CHỐT]** Bên dưới viết là `TÊN-MIỀN` |
| Chính sách bảo mật: `https://TÊN-MIỀN/thong-tin/bao-mat` | **[CHƯA CHỐT]** Trang đang ghi là bản nháp chờ duyệt. Trang mở được không cần đăng nhập, đúng yêu cầu của Google |
| Trang xóa tài khoản: `https://TÊN-MIỀN/thong-tin/xoa-tai-khoan` | Đã viết xong, mở được không cần đăng nhập |
| Email liên hệ, hiện công khai trên cả hai kho | **[CHƯA CHỐT]** Đặt cùng địa chỉ đó vào biến `CONTACT_EMAIL` của web. Thiếu biến này thì trang xóa tài khoản chưa có địa chỉ cho người không đăng nhập được |
| Độ tuổi và truyện 18+ | **[CHƯA CHỐT]** Xem mục 6, nên đọc trước khi điền gì khác |

Khi duyệt trang Chính sách bảo mật, nên thêm một ý: chữ người dùng gõ vào ô tìm kiếm được gửi tới máy chủ. Biểu mẫu bên dưới có khai việc này, còn trang thì chưa nhắc tới.

## 2. Google Play: An toàn dữ liệu (Data safety)

### Câu hỏi chung

| Câu hỏi | Trả lời |
| --- | --- |
| App có thu thập hoặc chia sẻ loại dữ liệu nào trong danh sách không? | Có |
| Mọi dữ liệu thu thập có được mã hóa trên đường truyền không? | Có. Bản build trên Expo chỉ nhận địa chỉ `https://` |
| Có cách để người dùng yêu cầu xóa dữ liệu không? | Có |
| App có cho tạo tài khoản không, bằng cách nào? * | Có, bằng email và mật khẩu. Bản build có mã Google (README, mục "Đăng nhập Google và Apple") thì chọn thêm OAuth |
| Đường dẫn để yêu cầu xóa tài khoản | `https://TÊN-MIỀN/thong-tin/xoa-tai-khoan` |

### Từng loại dữ liệu

Chọn đúng các loại trong bảng. Với mọi loại: **Thu thập: có. Chia sẻ: không. Xử lý tạm thời (ephemeral): không.**

| Loại trong biểu mẫu | Bắt buộc hay tùy chọn | Mục đích cần chọn | App gửi gì |
| --- | --- | --- | --- |
| Personal info: Name | Bắt buộc | App functionality; Account management; Fraud prevention, security, and compliance | Tên hiển thị khi đăng ký, hiện công khai cạnh bình luận. Họ tên trong đơn báo vi phạm bản quyền |
| Personal info: Email address | Bắt buộc | App functionality; Account management; Fraud prevention, security, and compliance | Email để đăng nhập, đặt lại mật khẩu và nhận email tóm tắt nếu bật. Email liên hệ trong đơn báo vi phạm bản quyền |
| Personal info: User IDs | Bắt buộc | App functionality; Account management; Fraud prevention, security, and compliance | Mã tài khoản. Server còn dùng nó để đếm và chặn thao tác quá nhanh |
| Photos and videos: Photos | Tùy chọn | App functionality; Account management | Ảnh đại diện, chỉ khi người dùng chọn một ảnh (bản build có mã Google thì khác, xem dưới bảng). App cắt vuông và thu nhỏ trước khi gửi, không đọc ảnh nào khác |
| App activity: App interactions | Bắt buộc | App functionality; Analytics; Fraud prevention, security, and compliance | Chương và chỗ đang đọc, đang nghe. Mỗi lần mở chương còn được đếm vào lượt đọc của truyện (không kèm tên người đọc) và vào giới hạn chống sao chép hàng loạt. Tác giả xem được số người đọc tới từng chương, không kèm tên |
| App activity: In-app search history | Tùy chọn | App functionality | Chữ gõ vào ô tìm kiếm. Xem ghi chú ở dưới |
| App activity: Other user-generated content | Tùy chọn | App functionality; Fraud prevention, security, and compliance | Bình luận, trả lời, nhận xét, ghi chú khi báo lỗi chương, báo cáo truyện hay báo cáo một người, nội dung đơn báo vi phạm bản quyền |
| App activity: Other actions | Tùy chọn | App functionality; Analytics | Thích, theo dõi, chấm sao, báo cáo, chặn người khác, cài đặt đọc và cài đặt thông báo |
| Device or other IDs | Tùy chọn | App functionality | Chỉ khi người dùng bật "Thông báo trên thiết bị này": mã nhận thông báo, mã bản cài của Expo và của Firebase |

**Đăng nhập Google và Apple** (chỉ khi bản build có mã): không thêm loại nào vào bảng. App gửi máy chủ một mã xác nhận của Google hoặc Apple, trong đó có email, tên và mã số của người đó ở bên ấy; Google còn kèm địa chỉ ảnh đại diện. Chúng thuộc Name, Email address, User IDs và Photos, đều đã khai. App không gửi gì về truyện đang đọc cho Google hay Apple.

Riêng dòng **Photos** khác đi với bản build có mã. Người đăng ký bằng Google có sẵn ảnh đại diện lấy từ tài khoản Google: máy chủ lưu địa chỉ ảnh đó mà họ không chọn, và ảnh hiện công khai cạnh bình luận. Khi điền cho bản này:

- Cột "Bắt buộc hay tùy chọn": chọn **Bắt buộc**, vì người đăng ký bằng Google không tắt được việc này lúc đăng ký. Bản không có mã thì vẫn là **Tùy chọn**.
- Cột "App gửi gì": ảnh đại diện do người dùng chọn, và địa chỉ ảnh đại diện ở Google. Apple không gửi ảnh.

Mật khẩu cũng được gửi khi đăng nhập, nhưng biểu mẫu không có loại nào cho mật khẩu. Server chỉ giữ dạng băm.

**Vì sao chữ tìm kiếm không chọn "xử lý tạm thời":** server không lưu nó vào cơ sở dữ liệu, nhưng nó nằm trong địa chỉ của lần gọi, và nơi đặt máy chủ có thể ghi địa chỉ đó vào nhật ký. Google chỉ cho chọn "tạm thời" khi dữ liệu không rời bộ nhớ.

**Địa chỉ IP:** server lưu IP cùng phiên đăng nhập và dùng nó để giới hạn tốc độ của người chưa đăng nhập. Biểu mẫu không có loại riêng cho IP; Google chỉ yêu cầu khai theo cách dùng, ví dụ khai vị trí nếu suy ra vị trí từ IP. Server không làm việc đó nên không khai vị trí.

### Vì sao "Chia sẻ" là không

- **Expo và Google (Firebase)** nhận mã nhận thông báo, cùng chữ và đường dẫn của thông báo, để chuyển tới điện thoại. **Nơi đặt máy chủ, cơ sở dữ liệu, kho ảnh và dịch vụ gửi email** giữ dữ liệu thay bạn. Google gọi các bên này là nhà cung cấp dịch vụ (service provider) và không tính là chia sẻ, miễn là họ chỉ xử lý dữ liệu theo việc bạn giao.
- Tên, ảnh đại diện, bình luận và nhận xét hiện cho người dùng khác vì chính người đó bấm gửi. Google cũng không tính trường hợp này. Ảnh đại diện lấy từ Google thì không ai bấm gửi; xem ghi chú về dòng Photos ở trên.
- Firebase còn đọc kiểu máy và phiên bản Android khi máy đăng ký nhận thông báo. Theo Google, thông tin này không gắn với người dùng hay máy nào.

### Những loại để trống

Vị trí, số điện thoại, địa chỉ, thông tin tài chính, sức khỏe, tin nhắn, video, âm thanh, tệp, lịch, danh bạ, ứng dụng đã cài, lịch sử duyệt web, nhật ký lỗi và hiệu năng. App không có thư viện báo lỗi, thống kê hay quảng cáo nào. Sentry chỉ có ở web và server.

## 3. App Store: App Privacy

Chỉ cần khi làm bản iPhone. Đăng nhập Google và Apple không thêm loại nào vào bảng dưới: tên, email, ảnh đại diện (Google) và mã số tài khoản đã có. **[CHƯA CHỐT]** Bản có mã thì trước khi nộp, xem báo cáo quyền riêng tư mà Xcode tạo ra từ các thư viện (Generate Privacy Report): thư viện của Google tự khai phần của nó ở đó, và chưa ai xem vì chưa build bản iPhone.

Câu đầu tiên, "app có thu thập dữ liệu không": **có**. Câu về theo dõi (tracking): **không** với mọi loại, vì không có quảng cáo và không đưa dữ liệu cho bên môi giới nào. Mọi loại đều **gắn với danh tính** (linked to the user), vì app luôn chạy dưới một tài khoản.

| Loại trong biểu mẫu | Mục đích cần chọn |
| --- | --- |
| Contact Info: Name | App Functionality |
| Contact Info: Email Address | App Functionality |
| User Content: Photos or Videos | App Functionality |
| User Content: Other User Content | App Functionality |
| Search History | App Functionality |
| Identifiers: User ID | App Functionality |
| Identifiers: Device ID | App Functionality |
| Usage Data: Product Interaction | App Functionality; Analytics |

App gửi gì trong từng loại thì như bảng ở mục 2. Apple xếp chống gian lận và bảo mật vào App Functionality. Trên iPhone, thông báo đi qua Expo rồi tới Apple, không qua Firebase.

## 4. Các quyền app xin trên Android

Danh sách này đọc từ manifest đã gộp của bản release, ngày 28/12/2026. Google không bắt giải trình riêng từng quyền ở đây, trừ dịch vụ chạy nền (mục 5). Trong các quyền này, điện thoại chỉ hỏi người dùng một: thông báo.

| Quyền | Vì sao cần |
| --- | --- |
| `INTERNET` | Tải truyện, ảnh và audio |
| `ACCESS_NETWORK_STATE` | Biết khi nào mất mạng và có mạng lại |
| `POST_NOTIFICATIONS` | Hiện thông báo. App chỉ hỏi khi người dùng bật công tắc ở màn Tôi |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Phát tiếp truyện audio khi khóa màn hình hoặc mở app khác |
| `WAKE_LOCK` | Giữ máy không ngủ giữa chừng khi đang phát audio hoặc nhận thông báo |
| `MODIFY_AUDIO_SETTINGS` | Thư viện phát audio dùng để đặt chế độ âm thanh. Không cho phép thu âm |
| `VIBRATE` | Rung khi có thông báo |
| `com.google.android.c2dm.permission.RECEIVE` | Nhận thông báo từ Firebase |
| `com.truyenoi.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Android tự thêm, để app khác không gửi được tín hiệu vào app này |

Thư viện đăng nhập Google và Apple, thêm ngày 29/12/2026, không khai quyền nào (đọc từ manifest của từng gói, chưa gộp lại bằng một bản build).

Các gói còn mang theo micro, bộ nhớ ngoài, vân tay, Wi-Fi, tự chạy khi mở máy và số trên biểu tượng app. App không dùng đến nên đã chặn trong `BLOCKED_PERMISSIONS` của `app.config.ts`; một test giữ danh sách đó. App cũng không xin máy ảnh, vị trí hay danh bạ: ảnh đại diện lấy qua khung chọn ảnh của điện thoại.

## 5. Các mục khác trong trang App content của Google Play

| Mục | Trả lời |
| --- | --- |
| Ads | Không có quảng cáo |
| Advertising ID | Không dùng. App không có quyền `AD_ID` |
| Sign-in details | Cả app cần đăng nhập. Chép từ [`ghi-chu-duyet.md`](ghi-chu-duyet.md) |
| Privacy policy | Đường dẫn ở mục 1 |
| Target audience and content | Xem mục 6 |
| Content rating | Xem mục 6 |
| Financial features | Chọn "My app doesn't provide any financial features" |
| Health apps | Chọn "My app doesn't provide any health features" |
| Government apps | Không: app không do cơ quan nhà nước làm hay đặt làm |
| News and magazines | Không phải khai: chỉ dành cho app tin tức và tạp chí |
| Child safety standards | Không phải khai: chỉ dành cho app thuộc danh mục Social hoặc Dating và app trò chuyện ẩn danh hay ngẫu nhiên. App này ở Books & Reference và không có chức năng trò chuyện |

Financial features và Health apps phải khai dù app không có tính năng nào như vậy, ngay từ khi thử kín.

### Bạn có phải là người kinh doanh không (Trader status)

**[CHƯA CHỐT]** Mọi tài khoản nhà phát triển phải khai mình là "trader" hay "non-trader", dù phát hành ở nước nào. Tài khoản mới phải khai ngay khi tạo, tài khoản đã có phải khai chậm nhất ngày 1/2/2027, ở **Manage account**, **Account details**, **About you**. Google gọi trader là người làm app vì công việc kinh doanh hay nghề nghiệp, và nêu các dấu hiệu như định thu tiền thường xuyên, kể cả bằng quảng cáo. App hiện không bán gì và không có quảng cáo, nhưng câu trả lời tùy vào kế hoạch của bạn, và bạn chịu trách nhiệm trước pháp luật nếu khai sai. Google còn có thể đình chỉ hoặc đóng tài khoản khai sai, và khuyên hỏi luật sư nếu không chắc. Không phát hành ở châu Âu (EEA) và Anh thì được khai non-trader.

Khai trader bằng tài khoản cá nhân thì địa chỉ và số điện thoại của bạn hiện công khai trên Google Play. Khi đó phải xác nhận lại cho từng app trong trang App content.

### Dịch vụ chạy nền (Foreground service)

Google hỏi vì app có `FOREGROUND_SERVICE_MEDIA_PLAYBACK`. Chọn loại **Media playback**, trường hợp **Media Playback** (không phải Picture in Picture), rồi chép:

Tính năng nào dùng nó:

```text
The app plays audio chapters of stories. The user opens a story that has audio and taps play. The sound goes on while the screen is locked or another app is open, and the next chapter starts by itself. The user can pause, go back 15 seconds or skip to the next chapter from the notification and the lock screen.
```

Nếu hệ thống bắt đầu chậm:

```text
The user has just tapped play and is waiting for the sound. A delay looks as if the player were broken.
```

Nếu hệ thống ngắt giữa chừng:

```text
The story stops in the middle of a sentence, usually while the phone is locked. The user has to unlock the phone, open the app and start the sound again.
```

**[CHƯA CHỐT]** Google đòi đường dẫn tới một video ngắn. Quay màn hình điện thoại theo thứ tự: mở một truyện audio, bấm phát, khóa màn hình trong khi tiếng vẫn chạy, bấm dừng rồi phát lại trên màn hình khóa. Tải lên YouTube ở chế độ không công khai (Unlisted) rồi dán đường dẫn.

## 6. Độ tuổi và truyện 18+: bạn phải quyết định

### Độ tuổi mục tiêu

**[CHƯA CHỐT]** Đề xuất: chỉ chọn nhóm **18 tuổi trở lên**, và đánh dấu ô không cho người dưới 18 tuổi tải app (Restrict Minor Access).

Lý do: Google cho app có nội dung người dùng đăng chứa một phần nhỏ nội dung tình dục, với ba điều kiện. Nội dung đó phải ẩn sẵn và cần ít nhất hai thao tác mới hiện: app đạt, vì phải bật công tắc trên web rồi xác nhận đủ 18 tuổi. Biểu mẫu xếp hạng độ tuổi phải khai đúng. Và trẻ em phải bị chặn bằng một cách kiểm tra tuổi: **app chưa có**, lúc đăng ký không hỏi tuổi. Chọn 18+ cùng ô chặn ở trên là cách gần nhất mà không phải sửa code. Tài liệu không nói chắc rằng Google coi như vậy là đủ.

Muốn nhận cả người dưới 18 tuổi thì cần sửa code trước: hoặc hỏi ngày sinh khi đăng ký, hoặc không đưa truyện 18+ vào app.

### Kho truyện 18+

**[CHƯA CHỐT]** Trước khi nộp, xem lại các truyện 18+ đang có. Với app dạng kho sách, Google yêu cầu truyện có nội dung tình dục chỉ là phần rất nhỏ, không được quảng bá, không phải truyện khiêu dâm. Apple cấm mô tả tình dục lộ liễu nhằm kích dục; app có nội dung như vậy không được lên App Store.

### Báo cáo một truyện, báo cáo một người

Đã có trong app, không còn gì phải quyết định. Google đòi app có nội dung người dùng đăng công khai phải có cả báo cáo nội dung, báo cáo người dùng và chặn:

- Từng bình luận và nhận xét: nút ba chấm, "Báo cáo".
- Người viết ra chúng: cũng nút đó, "Báo cáo người này" hoặc "Chặn".
- Một truyện: "Báo cáo truyện" ở cuối thẻ "Thông tin", cạnh "Báo vi phạm bản quyền".

Người bị báo cáo và tác giả không biết ai đã báo. App không có trang riêng cho từng người, nên một người chỉ báo cáo được từ bình luận hoặc nhận xét của họ; tác giả thì báo cáo qua truyện.

Báo cáo đi tới mục quản trị trên web. Phải có người xem mục đó thường xuyên: Google và Apple đòi xử lý báo cáo, không chỉ có nút.

### Xếp hạng nội dung

Câu hỏi của bảng này chỉ hiện sau khi vào Play Console hoặc App Store Connect, và phải trả lời theo truyện thật trên site. Những điều chắc chắn đúng với app:

- Có nội dung do người dùng đăng, và người dùng trao đổi với nhau qua bình luận công khai. Không có nhắn tin riêng.
- Có thể báo cáo truyện, bình luận, nhận xét và người dùng, và chặn người khác. Quản trị viên duyệt truyện mới trước khi hiện, gỡ được truyện, ẩn được bình luận và nhận xét.
- Không chia sẻ vị trí, không cờ bạc, không mua bán gì trong app, không có quảng cáo. App chỉ mở trang của chính site này, trong cửa sổ trình duyệt của máy.
- Mức bạo lực, kinh dị, tình dục, chửi thề, rượu và ma túy: **[CHƯA CHỐT]** trả lời theo truyện nặng nhất đang có, kể cả truyện 18+.

Apple còn hỏi app có tính năng mạng xã hội không (Social Media). Bình luận công khai kèm nút thích gần với mô tả đó; trả lời "có" thì mức thấp nhất là 13+.

## 7. Ảnh và thông tin còn thiếu

| Cần | Yêu cầu | Hiện giờ |
| --- | --- | --- |
| Biểu tượng Google Play | PNG 512 × 512, tối đa 1 MB | `icon-play-512.png`, vẽ từ logo hiện tại. **[CHƯA CHỐT]** nếu bạn đổi biểu tượng |
| Biểu tượng App Store | PNG 1024 × 1024, không trong suốt | `icon-app-store-1024.png`, như trên |
| Ảnh bìa Google Play (feature graphic) | JPEG hoặc PNG không trong suốt, 1024 × 500. Bắt buộc | Chưa có |
| Ảnh màn hình điện thoại cho Google Play | 2 đến 8 ảnh JPEG hoặc PNG 24-bit không trong suốt, mỗi cạnh 320 đến 3.840 px, cạnh dài không quá 2,3 lần cạnh ngắn, tối đa 8 MB. Nên là 9:16. Điện thoại màn 21:9 chụp ra ảnh dài hơn mức đó, phải cắt bớt: ảnh 1080 × 2520 cắt còn 1080 × 2400. Màn 20:9 thì vừa | Chưa có |
| Ảnh màn hình cho App Store | 1 đến 10 ảnh, không trong suốt, cỡ 1206 × 2622 hoặc 1179 × 2556. Từ tháng 4/2027, app build bằng SDK iOS 27.1 trở lên phải có thêm ảnh cho iPhone Duo | Chưa có, chụp khi có bản iPhone |
| Video cho dịch vụ chạy nền | Xem mục 5 | Chưa có |
| Người liên hệ khi duyệt (Apple) | Họ tên, email, số điện thoại có mã +84 | Chưa có |

Chụp ảnh màn hình bằng truyện mà bạn có quyền dùng bìa, không chụp truyện 18+. Gợi ý sáu màn: Trang chủ, trang một truyện, màn đọc chữ, màn đọc tranh, màn nghe, Tủ truyện. Đừng ghi "miễn phí", "số 1" hay "mới" lên ảnh: Google khuyên tránh.

## Nguồn, đọc ngày 28/12/2026

- Google Play, địa chỉ `support.google.com/googleplay/android-developer/answer/` cộng với số: Data safety `10787469`, xóa tài khoản `13327111`, trang App content `9859455`, độ tuổi mục tiêu `9867159`, xếp hạng nội dung `9859655`, ảnh `9866151`, nội dung người dùng đăng `9876937`, nội dung tình dục `9878810`, dịch vụ chạy nền `13392821`, Financial features `13849271`, Health apps `14738291`, Government apps `9514050`, News and magazines `16189314`, Child safety standards `14747720`, Trader status `17594752`. Nguyên văn câu hỏi của phần lớn các mục trong bảng ở mục 5: `developers.google.com/android-publisher/app-store-review/policy-declarations`.
- Apple: `developer.apple.com/app-store/app-privacy-details/`, `developer.apple.com/app-store/review/guidelines/` (mục 1.1.4, 1.2, 5.1.1), và trong App Store Connect Help: Screenshot specifications, Age ratings values and definitions.
- Firebase: `firebase.google.com/docs/android/play-data-disclosure`. Expo: `docs.expo.dev/push-notifications/faq`.
