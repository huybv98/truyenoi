# App di động Android và iOS (P3)

Ngày: 2026-12-22. Phần "app Expo" của P3 trong spec nền tảng (`2026-12-09-truyen-platform-design.md`). Ba kế hoạch đi kèm:

1. `plans/2026-12-22-app-1-nen-tang.md`: monorepo, gói dùng chung, phần server app cần.
2. `plans/2026-12-22-app-2-man-hinh.md`: toàn bộ app để đọc, nghe, bình luận.
3. `plans/2026-12-22-app-3-push-phat-hanh.md`: thông báo đẩy, đăng nhập Apple, lên cửa hàng.

## 1. Mục đích

Chủ dự án muốn có app thật trên Android và iOS, không phải PWA (chốt 2026-12-11). Người đọc mở app, đăng nhập bằng tài khoản web, đọc và nghe tiếp đúng chỗ đang dở, nhận thông báo chương mới. Giao diện là bản "app" của web (màn dưới 768px) mà chủ dự án đã duyệt, dựng lại bằng thành phần native.

Thành công là: đọc nửa chương trên web, mở app bấm "Đọc tiếp" thì vào đúng chỗ đó; khóa màn hình vẫn nghe hết chương này sang chương khác; cùng một màn đặt cạnh web 390px trông là một sản phẩm.

## 2. Phạm vi

**Có trong bản đầu:** đăng nhập, đăng ký, quên mật khẩu; Trang chủ, Khám phá, tìm kiếm; trang truyện; đọc chữ, đọc tranh (cuộn và lật trang); nghe audio, trình phát nhỏ, điều khiển ở màn khóa; tủ truyện, theo dõi; bình luận, đánh giá, báo cáo, báo lỗi chương, khiếu nại bản quyền; thông báo và push; Tôi, sửa hồ sơ, giao diện; chặn người dùng; xóa tài khoản.

**Không làm trong bản đầu:**
- Khu tác giả, đăng ký tác giả, quản trị: mục ở màn Tôi mở trang web bằng trình duyệt. Người đăng truyện làm việc trên máy tính là chính.
- Xu, VIP, mua trong app, quảng cáo: P2 chưa làm phần thanh toán.
- Đọc offline, tải audio về máy, đa ngôn ngữ, bố cục riêng cho máy tính bảng.
- Mở link `https://` thẳng vào app (App Links, Universal Links): chờ có tên miền riêng.
- Ép người dùng cập nhật app: `/api/v1` chỉ đổi kiểu thêm nên bản cũ vẫn chạy.

**Không được xảy ra:**
- Bản web hiện tại hỏng hoặc đổi hành vi vì việc tách monorepo.
- App cũ hỏng khi server thêm trường, thêm giá trị mới.
- Mật khẩu hoặc phiên nằm ngoài kho bảo mật của hệ điều hành.
- Tiến độ đọc trên app ghi đè sai lên tiến độ web (hai bên hiểu "chỗ đang đọc" khác nhau).
- Hai audio phát chồng nhau, hoặc còn phát sau khi đăng xuất.
- Thông báo hiện tên truyện 18+ ở màn khóa.

## 3. Đã chốt từ trước, giữ nguyên

- Expo (React Native), code giao diện riêng, gọi `/api/v1` sẵn có (spec nền tảng mục 5, spec API mục 1).
- Monorepo pnpm: `apps/web` (gồm API), `apps/mobile`, `packages/api`; mẫu phản hồi trong `contracts/`; app đọc được phản hồi lệch schema; phiên nằm trong SecureStore, không cất mật khẩu (README, "Việc khi bắt đầu app di động").
- Icon Phosphor bản React Native: nét thường, mục đang chọn và lối tắt tô đặc.
- Bố cục và chữ: spec nền tảng 6.2 đến 6.11, phần ghi "app". Màu, bóng, bo góc, thang chữ, chuyển động: spec phong cách C 6.2 đến 6.7.
- Chỉ người đã đăng nhập mới xem được nội dung (chốt 2026-12-13).
- `/api/v1` chỉ đổi kiểu thêm.

## 4. Phát hiện làm đổi thiết kế

Tra ngày 2026-12-22 trên trang chính thức của Apple, Google, Expo và Better Auth.

| Điều kiện | Hệ quả |
|---|---|
| Apple 5.1.1(v) và Google Play: app cho tạo tài khoản thì phải cho **xóa tài khoản trong app**; Google đòi thêm một trang web để yêu cầu xóa | Server chưa có. Thêm `DELETE /api/v1/me` và trang `/thong-tin/xoa-tai-khoan` |
| Apple 1.2 và Google Play UGC: app có bình luận phải cho **chặn người dùng khác** | Server chưa có. Thêm danh sách chặn |
| Apple 4.8: có đăng nhập Google thì phải có thêm một cách đăng nhập kín email tương đương | iOS: Google và "Đăng nhập với Apple" xuất hiện cùng lúc. Android không cần |
| Apple 1.2: nội dung người lớn phải ẩn sẵn và **chỉ bật được trên trang web** | App không có công tắc 18+. Màn chắn 18+ chỉ có Quay lại và chỉ dẫn bật trên web. Android làm giống để chỉ có một hành vi |
| Google Play: tài khoản cá nhân tạo sau 13/11/2023 phải thử kín với ít nhất 12 người liên tục 14 ngày | Tính vào lịch phát hành |
| Phí: Apple 99 USD/năm, Google 25 USD một lần | Vượt luật cứng 0đ của P0–P1. Chỉ kế hoạch 3 cần; chủ dự án quyết trước khi bắt đầu nó |
| Địa chỉ server nằm cứng trong app đã cài; spec định đổi từ `*.vercel.app` sang tên miền riêng ở P2 | Không phát hành công khai trước khi có tên miền, hoặc phải giữ `*.vercel.app` trả API mãi. Chuyển hướng 301 không đủ: POST mất thân |
| iOS chỉ build được trên máy Mac hoặc máy chủ Expo | Máy dev là Windows: Android build tại chỗ, iOS dùng Expo Build (gói miễn phí 15 bản mỗi tháng mỗi nền tảng) |

## 5. Các cách đã cân nhắc

| Cách | Đánh đổi | Kết luận |
|---|---|---|
| **A. Monorepo, dùng chung hợp đồng API và luật thuần; giao diện native riêng** | Phải dời toàn bộ code web sang `apps/web` một lần | **Chọn.** Đã chốt trong README; TypeScript báo lỗi hai phía khi hợp đồng đổi |
| B. Thư mục `mobile/` độc lập, đọc `../src/lib` | Không đụng web, nhưng phân giải module và cài đặt trên máy chủ build phải vá tay | Dự phòng nếu A làm hỏng deploy web |
| C. Bọc web trong WebView | Nhanh nhất | Loại: nghe nền kém, dễ bị Apple từ chối vì chỉ là web bọc lại, trái với "app native" |

**Khác README một điểm, cần chủ dự án biết.** README ghi gửi `Authorization: Bearer`. Thiết kế này gửi cookie phiên mà `@better-auth/expo` cất trong SecureStore, bằng header `Cookie`. Mục tiêu bảo mật như nhau: token trong kho bảo mật, không cất mật khẩu. Lý do đổi:
- Đăng nhập Google trên app trả phiên về dạng cookie, không có header `set-auth-token` để lấy Bearer.
- `limitGuestApi` nhận ra người đã đăng nhập nhờ cookie; gửi Bearer thì mọi người dùng app bị tính là khách, 120 GET mỗi phút mỗi IP, mà mạng di động dùng chung IP.
- Tài liệu Better Auth hướng dẫn đúng cách này, và server không phải thêm plugin `bearer`.

## 6. Thiết kế

### 6.1. Bố cục repo

```
apps/web/          toàn bộ app Next hiện tại: src, tests, public, drizzle, scripts, workers
apps/mobile/       app Expo
packages/api/      @truyenoi/api: kiểu, schema zod, client, luật thuần dùng ở cả hai
contracts/         JSON mẫu của từng endpoint app gọi
docs/, .github/, docker-compose*.yml, README.md, AGENTS.md   ở gốc
```

- `pnpm lint`, `typecheck`, `test`, `build`, `e2e` ở gốc vẫn chạy như trước, để luật trong `AGENTS.md` không đổi.
- `packages/api` là mã nguồn TypeScript, không có bước build. Chỉ chứa mã không phụ thuộc DOM, React, Next.
- Vercel đổi Root Directory thành `apps/web`: việc của chủ dự án, làm cùng lúc đưa nhánh này lên.
- `packages/api` không giữ bản cũ hay file chuyển tiếp ở `src/lib`; mọi import đổi theo.

### 6.2. Công nghệ app

Expo SDK 58 (React Native 0.88, React 19.3, TypeScript strict). SDK 59 dự kiến ổn định đầu tháng 1/2027; nâng cấp là việc riêng sau khi app chạy.

| Việc | Dùng |
|---|---|
| Điều hướng | `expo-router`, đường dẫn trùng web (`/truyen/[slug]/chuong/[n]`), nên `href` của thông báo dùng lại được |
| Gọi API, bộ đệm, cuộn tải thêm | `@tanstack/react-query` |
| Phiên | `better-auth`, `@better-auth/expo`, `expo-secure-store` |
| Danh sách dài | `@shopify/flash-list` |
| Cử chỉ, chuyển động | `react-native-gesture-handler`, `react-native-reanimated` |
| Audio | `expo-audio` (`AudioPlaylist`, điều khiển màn khóa) |
| Cài đặt trên máy | `expo-sqlite/kv-store` (đọc đồng bộ, nên không nháy giao diện lúc mở) |
| Ảnh | `expo-image` |

Kiểu dáng viết bằng `StyleSheet` và token của theme. Không dùng NativeWind: bản ổn định hiện tại đi với Tailwind 3, còn web dùng Tailwind 4.

### 6.3. Theme

- `apps/mobile/src/theme/tokens.ts` chép giá trị từ `apps/web/src/app/globals.css`. Một test đọc `globals.css` và so từng token ở cả sáng và tối; lệch là đỏ. Màu nhấn lấy từ `ACCENTS` dùng chung.
- Sáng / Tối / Theo hệ thống và 3 màu nhấn, lưu trên máy như web.
- Phông Be Vietnam Pro và Lora đóng gói trong app. Cỡ chữ hệ thống phóng to tối đa 1,3 lần ở giao diện; phần đọc theo cỡ người dùng chọn.
- Màu chỉ lấy từ token, trừ nền trình đọc (đã nằm trong `packages/api`).

### 6.4. Khung app và điều hướng

- Chưa đăng nhập: chỉ có Đăng nhập, Đăng ký, Quên mật khẩu. Đăng nhập xong vào Trang chủ, hoặc màn mà thông báo trỏ tới.
- Menu dưới 5 mục như web: Trang chủ, Truyện tranh, Truyện audio, Tủ truyện, Tôi.
- Header màn chính: "Xin chào, {tên}" và Tìm kiếm, Sáng/tối, Thông báo (có số). Màn phụ: "‹ {tên màn}".
- Trình phát nhỏ nằm ngay trên menu dưới, hoặc sát đáy ở màn không có menu; ẩn ở màn nghe và trong trình đọc khi thanh công cụ ẩn.
- Một hàm `openHref` mở mọi đường dẫn nội bộ từ server: có màn trong app thì mở màn đó, không thì (khu tác giả, quản trị, `/thong-tin/*`) mở web. Đường dẫn khác gốc bị bỏ qua.

### 6.5. Phiên đăng nhập

- `expoClient` cất cookie trong SecureStore. Mọi request `/api/v1` gửi header `Cookie`, `credentials: 'omit'`.
- Mỗi lần app trở lại trước mặt, tối đa một lần mỗi giờ, gọi `getSession` để gia hạn. Phiên hết hạn sau 7 ngày không dùng, như web.
- API trả 401: xóa phiên, bộ đệm, dừng audio, về Đăng nhập. Mất mạng thì không đăng xuất.
- Đăng xuất khi mất mạng: vẫn xóa phiên trên máy và về Đăng nhập; phiên ở server tự hết hạn.
- Google trên Android: luồng trình duyệt của `@better-auth/expo`, dùng client Google sẵn có. Scheme `truyenoi`.
- Quên mật khẩu: app gửi yêu cầu, link trong thư mở trang web như hiện nay.

### 6.6. Chịu lệch hợp đồng

- Danh sách: mục nào sai schema thì bỏ mục đó, ghi log, phần còn lại vẫn hiện. Ví dụ server thêm một loại thông báo mới thì app cũ chỉ không thấy loại đó.
- Đối tượng đơn (truyện, chương): sai schema thì màn báo lỗi có Thử lại. Không đoán nội dung chương.
- `contracts/*.json` là mẫu đã phát hành. Test server: phản hồi hiện tại còn đủ mọi trường của mẫu, đúng kiểu. Test app: app đọc được mẫu. Mẫu chỉ được thêm, không sửa trường cũ.

### 6.7. Đọc truyện chữ

Hành vi theo spec 6.7 phần app: nối chương khi cuộn, chạm 2 lần để hiện công cụ, cùng thanh dưới, cùng bảng Chữ và màu. Phần riêng của app:

- Danh sách ảo: mỗi đoạn văn là một dòng, nên không phải gỡ chương cũ như web.
- **Chỗ đang đọc.** Web lưu tỉ lệ chiều cao đã cuộn trong chương (0–1). Danh sách ảo không biết chiều cao cả chương, nên app đổi qua lại bằng tỉ lệ số ký tự: vị trí là (ký tự của các đoạn trước + phần đã qua của đoạn đang ở mép trên) / tổng ký tự. Mỗi đoạn cộng thêm 40 ký tự cho khoảng cách đoạn. Sai số so với web trong khoảng một màn là chấp nhận được. Ở đầu chương là 0, cuối chương là 1.
- Gửi tiến độ như web: tối đa 2 giây một lần, gửi nốt khi rời màn hoặc app xuống nền.
- Cài đặt đọc: bản trên máy và bản tài khoản, sửa sau cùng thắng, gửi sau 1 giây. "Khung đọc" không có trên app.
- Màn hình không tự tắt khi đang đọc.

### 6.8. Đọc truyện tranh

- Cuộn dọc: biết trước cỡ từng trang nên chỗ đang đọc tính đúng theo chiều cao, khớp web.
- Lật trang: vuốt, chạm một phần ba trái/phải, chạm giữa mở công cụ, thanh trượt chọn trang, trái→phải hoặc phải→trái, tải trước 2 trang, sang chương sau và về trang cuối chương trước. Zoom: chụm, chạm đúp 2 lần kích thước, kéo khi đang phóng; đổi trang về 1 lần.
- Chất lượng "Tiết kiệm" như web: không tải trước chương sau.

### 6.9. Nghe

- Một phiên nghe cho cả app, cùng quy tắc với `ListenSession` của web: mở lại chương đang phát thì không tua về, đổi chương thì lưu chỗ cũ trước.
- Danh sách phát native luôn có chương đang phát và chương sau (nạp sẵn khi chương hiện tại còn dưới 60 giây, hoặc khi người dùng bấm chương sau). Nhờ vậy hết chương thì hệ điều hành tự phát tiếp khi app đang ở nền, không chờ mạng.
- Hẹn giờ "Hết chương": bỏ chương sau khỏi danh sách phát. Hẹn giờ phút: so đồng hồ ở mỗi lần cập nhật trạng thái, không dùng bộ đếm của JavaScript vì nó có thể bị hoãn ở nền.
- Màn khóa: bìa, tên truyện, "Chương N: tên", phát/dừng, lùi 15 giây, chương sau.
- Cuộc gọi hoặc app khác phát tiếng thì dừng.
- Lưu chỗ nghe 10 giây một lần, khi dừng, khi đổi chương, khi xuống nền.

### 6.10. Chặn người dùng

- Trong menu của một bình luận hoặc đánh giá: "Chặn {tên}", có hỏi lại. Bình luận và đánh giá của người đó biến mất với người chặn, ở app và web, kể cả mục Bình luận mới ở trang chủ.
- Người bị chặn không được báo. Trả lời của họ không tạo thông báo cho người chặn. Số sao và số bình luận của truyện không đổi.
- Màn Tôi có "Người đã chặn" để bỏ chặn. Không tự chặn mình. Tối đa 500 người.
- Web chỉ áp dụng kết quả, chưa có nút chặn.

### 6.11. Xóa tài khoản

- Đường vào: Tôi → Sửa hồ sơ → "Xóa tài khoản", trên cả app và web. Màn nói rõ mất gì: hồ sơ, tiến độ, theo dõi, bình luận (kèm trả lời bên dưới), đánh giá; tác giả thấy thêm "{N} truyện của bạn cùng mọi chương sẽ bị xóa". Phải gõ đúng email mới bấm được.
- Xóa ngay, không khôi phục được. Tệp ảnh và audio do dọn dẹp hằng ngày xóa.
- Số bình luận, sao, lượt theo dõi, lượt thích của các truyện liên quan được tính lại trong cùng transaction.
- Khiếu nại bản quyền đã gửi được giữ lại, vì là hồ sơ pháp lý; chính sách bảo mật ghi rõ.
- Quản trị viên không tự xóa được: phải được hạ vai trò trước.

### 6.12. Thông báo đẩy

- Dùng dịch vụ push của Expo (miễn phí), dựa trên hàng đợi `notifications.pushed` của spec push 2026-12-22. App đăng ký token; bảng `push_devices` gắn với phiên nên đăng xuất là hết nhận.
- Cùng quy tắc chữ: truyện 18+ dùng câu chung. Chương mới của cùng truyện thay nhau trên máy.
- Công tắc ở màn Tôi. Chỉ xin quyền khi người dùng gạt bật. Đã chặn quyền thì hướng dẫn mở cài đặt hệ thống.
- Chạm thông báo: đánh dấu đã đọc và mở đúng màn, kể cả khi app đang tắt.

### 6.13. Phát hành

- Android trước: thử nội bộ bằng APK, rồi thử kín 14 ngày, rồi công khai. iOS sau khi có tài khoản Apple.
- Mã app đề xuất `com.truyenoi.app`. Không đổi được sau khi lên cửa hàng.
- Bốn trang pháp lý đang là bản nháp; chủ dự án phải duyệt trước khi nộp.

## 7. Kiểm tra

- Dời monorepo: mọi lệnh kiểm và e2e hiện có xanh, không sửa nội dung test ngoài đường dẫn import.
- App: Jest và React Native Testing Library cho luật và màn; Maestro cho 6 luồng chính trên máy Android thật nối với backend dev.
- Thử tay trên máy: nghe khi khóa màn 30 phút qua ít nhất hai chương; đọc chương chữ trên 500 đoạn và chương tranh 100 trang không giật thấy rõ; đọc dở trên web rồi mở app và ngược lại.
- TalkBack đi được qua Trang chủ, trang truyện, trình đọc, màn nghe. Vùng chạm từ 44px.
- iOS chỉ thử được khi có tài khoản Apple và máy iPhone. Trước đó chỉ kiểm được là gói JavaScript cho iOS dựng được.

## 8. Để người làm quyết

Tên file ngoài những tên đã ghi trong kế hoạch, cách chia component, thời lượng chuyển động trong khoảng của spec phong cách C, bố cục chi tiết của màn "Người đã chặn" và "Xóa tài khoản".
