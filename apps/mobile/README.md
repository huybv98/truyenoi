# App di động Truyện Ơi

App Android và iOS để đọc và nghe truyện, viết bằng Expo (React Native). App dùng chung tài khoản và API `/api/v1` với web. Phần của tác giả và quản trị chỉ có trên web, app mở chúng bằng trình duyệt.

Thiết kế gốc: `docs/superpowers/specs/2026-12-22-app-di-dong-design.md`. Luật chung của repo: `AGENTS.md`.

## Chạy từ máy mới

Cần có:

- Node 22 và pnpm (bản ghi ở `packageManager` trong `package.json` gốc).
- Docker Desktop, để chạy Postgres và kho ảnh.
- JDK 21 và Android SDK, với biến môi trường `ANDROID_HOME` trỏ tới SDK. Thêm thư mục `platform-tools` của SDK vào `PATH` để gọi được lệnh `adb`.
- Điện thoại Android bật gỡ lỗi USB, hoặc một máy ảo Android.
- Trên Windows: bật đường dẫn dài (`LongPathsEnabled`), vì tệp build nằm sâu hơn 260 ký tự.

Các bước, chạy ở gốc repo (trên Windows dùng Git Bash):

1. Cài gói.

   ```bash
   pnpm i
   ```

2. Chạy server với dữ liệu thật trên máy. Dữ liệu giả (`MOCK=1`, mặc định của `pnpm dev`) không đủ cho app: ở chế độ đó API đăng nhập trả 404 nên app không vào được.

   ```bash
   cp apps/web/.env.example apps/web/.env   # rồi điền BETTER_AUTH_SECRET và CRON_SECRET
   docker compose up -d --wait
   pnpm db:migrate
   pnpm db:seed
   MOCK=0 pnpm dev
   ```

   Tài khoản để đăng nhập thử nằm ở mục "Backend (MOCK=0)" của `README.md` gốc.

3. Ở cửa sổ khác, cho điện thoại gọi được máy tính qua cáp USB. Máy ảo cũng cần cả hai lệnh này, vì `localhost` trong máy ảo là chính nó. Rút cáp ra cắm lại, hoặc mở lại máy ảo, thì chạy lại.

   ```bash
   adb reverse tcp:3000 tcp:3000   # web và API
   adb reverse tcp:9000 tcp:9000   # ảnh và audio
   ```

4. Build, cài và mở app. Lần đầu mất hơn mười phút.

   ```bash
   pnpm --filter @truyenoi/mobile android
   ```

Những lần sau, nếu chỉ sửa TypeScript thì chạy `pnpm --filter @truyenoi/mobile start` rồi mở app đã cài. App là bản build riêng, không chạy trong Expo Go.

Thư mục `android/` và `ios/` được tạo ra khi build và không commit. Muốn đổi cấu hình native thì sửa `app.config.ts`, rồi chạy `pnpm --filter @truyenoi/mobile exec expo prebuild --clean` và build lại.

iOS chỉ build được trên máy Mac hoặc máy chủ của Expo. Tới nay mới kiểm được là gói JavaScript cho iOS dựng được.

### Địa chỉ server

App đọc địa chỉ server từ `EXPO_PUBLIC_API_URL` lúc đóng gói, không đọc lúc chạy. Không đặt thì bản dev gọi `http://localhost:3000`. Bản release thiếu biến này thì build dừng, để không ai phát hành một app gọi vào `localhost`.

Bản release chỉ gọi được địa chỉ `https://`. Riêng khi `EXPO_PUBLIC_API_URL` bắt đầu bằng `http://`, `app.config.ts` mở HTTP thường cho bản đó. Việc này chỉ để thử app trong mạng ở nhà: ai ở cùng mạng cũng đọc được những gì app gửi đi. Cấu hình ấy được ghi vào thư mục `android/` lúc `expo prebuild`, nên đổi địa chỉ thì phải chạy lại `prebuild --clean` trước khi build. Quên thì build dừng lại và nhắc đúng lệnh đó, dù bạn đổi từ `http://` sang `https://` hay ngược lại.

Build cũng dừng khi địa chỉ có khoảng trắng, có dấu `/` ở cuối, không bắt đầu bằng `https://` hay `http://` viết chữ thường, hoặc là `http://` trong bản `preview` và `production` của Expo.

Gradle không đóng gói lại JavaScript khi chỉ đổi `EXPO_PUBLIC_API_URL` hoặc chỉ sửa `packages/api`, nên APK mới có thể vẫn mang địa chỉ và code cũ. Chạy `prebuild --clean` trước khi build là chắc chắn, vì lệnh này xóa cả bản đóng gói cũ. (Đọc từ code của plugin Gradle, chưa thử bằng một bản build.)

Android 17 chặn app gọi vào mạng nội bộ khi app chưa xin quyền `ACCESS_LOCAL_NETWORK`, nhưng chỉ với app có target SDK từ 37. App đang ở 36 nên không khai quyền nào. Khi nâng target SDK thì bản thử ở nhà cần thêm quyền này, bản cho địa chỉ thật thì không.

## Thử trên điện thoại qua Wi-Fi

Không cần cáp USB. Điện thoại và máy tính phải ở cùng một mạng Wi-Fi.

### Server thử

`scripts/test-server.mjs` chạy web ở chế độ production tại địa chỉ Wi-Fi của máy tính, cổng 3200, với cơ sở dữ liệu `truyen_app` và kho ảnh, audio riêng (cổng 9010). Nó không đụng cơ sở dữ liệu `truyen`, không dùng khóa nào trong `apps/web/.env`, và mọi dịch vụ ngoài (email, Google, Sentry) đều tắt. Thông báo đẩy và đăng nhập Google chỉ bật khi đưa khóa vào như ở các mục dưới. Các lệnh gõ được trong PowerShell, ở gốc repo, sau khi đã mở Docker Desktop:

| Lệnh | Việc |
| --- | --- |
| `node apps/mobile/scripts/test-server.mjs start` | Bật Postgres và kho tệp, tạo và nạp dữ liệu nếu chưa có, build web rồi chạy. Khoảng một phút sau nó in ra địa chỉ để mở trên điện thoại. Giữ cửa sổ mở; dừng bằng Ctrl+C |
| `node apps/mobile/scripts/test-server.mjs reset` | Đưa dữ liệu thử về như ban đầu. Mọi người phải đăng nhập lại |
| `node apps/mobile/scripts/test-server.mjs stop` | Dừng server từ một cửa sổ khác. Postgres vẫn chạy, vì web cũng dùng nó |

Máy tính có nhiều mạng (ví dụ VPN) mà lệnh chọn nhầm thì ghi địa chỉ vào sau `start`. Khi địa chỉ của máy tính đổi, app đã cài không tìm thấy server nữa: đặt lại địa chỉ cũ cho máy tính, hoặc build lại app.

`start` build lại `apps/web/.next` bằng cấu hình của server thử: một `pnpm start` đang chạy sẽ mất tệp của nó, và một `pnpm start` chạy sau đó sẽ phục vụ bản build thử này cho tới khi chạy lại `pnpm build`.

Postgres chỉ mở trên máy tính này (`127.0.0.1` trong `docker-compose.yml`). Container tạo trước ngày 2026-12-26 vẫn mở cổng 5434 cho cả mạng Wi-Fi, với mật khẩu nằm sẵn trong repo, cho tới khi chạy một lần `docker compose up -d postgres`. Lệnh đó tạo lại container và giữ nguyên dữ liệu. Khi cổng còn mở, `start` và `stop` sẽ nhắc.

Email không được gửi đi: nội dung thư, gồm cả liên kết đặt lại mật khẩu, hiện trong cửa sổ đang chạy server.

### Thông báo đẩy

Cần làm xong bước 13, mục "Việc của chủ dự án lúc deploy" trong `README.md` gốc: dự án Firebase, project Expo và mã truy cập. Rồi:

1. Điền mã dự án vào `EAS_PROJECT_ID` ở đầu `app.config.ts`, đặt `google-services.json` cạnh tệp đó.
2. Build lại APK như ở mục dưới, từ `prebuild --clean`: cả hai thứ trên chỉ vào app lúc đó.
3. Bật server thử với mã truy cập, lấy từ đúng cửa sổ đang gõ lệnh. Server không bao giờ đọc nó từ `apps/web/.env`.

   ```powershell
   $env:EXPO_ACCESS_TOKEN = 'mã truy cập'
   node apps/mobile/scripts/test-server.mjs start
   ```

Từ lúc đó, chữ và đường dẫn của mỗi thông báo cho người đã bật công tắc đi qua máy chủ của Expo và Google. Danh sách để thử: Phần D của `docs/kiem-tra-app-android.md`.

Thiếu một trong hai thứ ở bước 1 thì build và app vẫn chạy như thường. Thiếu mã dự án thì màn Tôi có dòng "Bản app này chưa nhận được thông báo đẩy." thay cho công tắc. Có mã dự án mà thiếu `google-services.json` thì công tắc vẫn hiện, gạt thử một lần mới ra dòng đó: app chỉ biết khi hỏi mã nhận thông báo. Thiếu mã truy cập ở bước 3 thì màn Tôi không có dòng nào về việc này.

### Bản APK

Chạy ở gốc repo, trong Git Bash. Địa chỉ là dòng mà lệnh `start` in ra.

```bash
export EXPO_PUBLIC_API_URL=http://<địa chỉ>:3200
pnpm --filter @truyenoi/mobile exec expo prebuild --clean --platform android
(cd apps/mobile/android && ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64)
mkdir -p apps/mobile/apk
cp apps/mobile/android/app/build/outputs/apk/release/app-release.apk "apps/mobile/apk/truyenoi-0.1.0-$(git rev-parse --short HEAD).apk"
```

`arm64-v8a` là điện thoại, `x86_64` là máy ảo. Bản này ký bằng khóa thử có sẵn trong khung của Expo, chỉ để cài tay, không đưa lên kho ứng dụng được. Thư mục `apk/` không commit.

Đã thử ngày 2026-12-26 với `http://192.168.0.104:3200`: hai lệnh `prebuild` và `gradlew` ở trên chạy được trên Windows. Lần build đầu mất khoảng 9 phút, lần sau chỉ đổi TypeScript thì hơn một phút; tệp nặng 68 MB. Bản đó cài trên máy ảo Android, gọi thẳng địa chỉ Wi-Fi (không `adb reverse`): đăng nhập được, ảnh bìa và trang truyện tranh hiện đủ. **Chưa thử:** cài trên điện thoại thật, phát audio, gửi ảnh đại diện và mở liên kết sang web từ bản này. Danh sách để thử trên điện thoại: `docs/kiem-tra-app-android.md`.

### Luồng tự động (Maestro)

`tests/maestro/` có hai luồng chạy trên một bản release đã cài, với server thử đang bật:

| Tệp | Kiểm gì |
| --- | --- |
| `dang-nhap.yaml` | Sai mật khẩu thì bị từ chối; đúng thì vào; đóng app mở lại vẫn đăng nhập |
| `dang-xuat.yaml` | Đăng xuất rồi không quay lại được; người sau không thấy gì của người trước |

```bash
maestro --device <số máy trong adb devices> test apps/mobile/tests/maestro/dang-nhap.yaml
```

Cần [Maestro](https://github.com/mobile-dev-inc/maestro/releases) (đã dùng 2.14.0) và Java (đã dùng 21). Luồng xóa dữ liệu của app trên máy đó rồi đăng nhập bằng tài khoản mẫu. Chưa có luồng nào cho đọc, nghe và bình luận. CI không chạy các luồng này.

## Đăng nhập Google và Apple

Mặc định tắt. Bản build không có mã thì không có nút nào, không hỏi máy chủ và không gọi tới Google hay Apple. Nút hiện khi có đủ hai điều: bản build có mã, và máy chủ có khóa (`GET /api/v1/auth-providers`).

| Hệ | Cần trong bản build | Cần ở máy chủ | Nút hiện ra |
| --- | --- | --- | --- |
| Android | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google | Google |
| iPhone | Biến trên và `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google và Apple | Apple và Google. Thiếu một thứ bất kỳ thì không có nút nào |

Hai mã này không bí mật. `GOOGLE_CLIENT_SECRET` và khóa của Apple thì bí mật, và chỉ đặt ở máy chủ.

### Lấy mã Google cho Android

1. Làm mục 1 và 2 của bước 14, phần "Việc của chủ dự án lúc deploy" trong `README.md` gốc. **Client ID** của client loại **Web application** là giá trị của `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Nó phải trùng với `GOOGLE_CLIENT_ID` ở máy chủ, nếu không máy chủ từ chối mọi lần đăng nhập.
2. Lấy dấu vân tay SHA-1 của khóa ký. Google nhận ra app bằng tên gói cùng dấu này, và mỗi khóa có một dấu riêng:

   | Bản cài | Lấy SHA-1 ở đâu |
   | --- | --- |
   | APK tự build trên máy (ký bằng khóa thử của Expo) | Trong `apps/mobile/android`, sau `prebuild`: `./gradlew signingReport`, đọc dòng `SHA1` của `Variant: release`. Hiện là `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` |
   | APK `preview` build trên Expo | Trong `apps/mobile`: `pnpm dlx eas-cli@latest credentials`, chọn Android, chọn `preview`, đọc dòng **SHA1 Fingerprint** |
   | Bản cài từ Google Play | Play Console, mở app, vào trang **App signing**, phần **App signing key certificate**. Google ký lại app bằng khóa này, nên dấu ở Expo không dùng được cho bản từ kho |

3. Trong **Google Auth Platform**, mục **Clients**, tạo một client loại **Android** cho mỗi dấu: **Package name** là `com.truyenoi.app`, **SHA-1 certificate fingerprint** là dấu ở trên. Client ID của các client này không phải chép đi đâu.
4. Đặt biến rồi build lại từ `prebuild --clean`. Build trên Expo thì đặt biến như mục "Phát hành", bước 3.

Khóa thử của Expo ai cũng có. Còn client cho khóa đó thì người khác làm được một app giả cùng tên gói và xin Google đăng nhập thay app này. Thử xong thì xóa client đó.

Nút hiện mà bấm vào chỉ ra "Không đăng nhập được với Google. … (mã 10)": Google không biết khóa ký của bản này. Xem lại bước 2 và 3: đúng dấu của đúng bản cài, đúng tên gói, cùng dự án với client Web.

### Thêm cho iPhone

1. Làm mục 4 đến 8 của bước 14 trong `README.md` gốc (cần tài khoản Apple Developer).
2. Trong mục **Clients** của Google, tạo client loại **iOS**, **Bundle ID** là `com.truyenoi.app`. Client ID của nó là giá trị của `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
3. Đặt cả hai biến rồi build. `app.config.ts` tự thêm địa chỉ trở về của Google và quyền "Đăng nhập với Apple".

### Thử với server thử

Trong PowerShell, đặt khóa ở đúng cửa sổ sẽ chạy server. Server thử không đọc chúng từ `apps/web/.env`.

```powershell
$env:GOOGLE_CLIENT_ID = 'Client ID loại Web'
$env:GOOGLE_CLIENT_SECRET = 'Client secret'
node apps/mobile/scripts/test-server.mjs start
```

Khi làm APK, thêm dòng này vào trước lệnh `prebuild` ở mục "Bản APK":

```bash
export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<Client ID loại Web>
```

### Khi người dùng Apple xóa tài khoản

Trên iPhone, app hỏi Apple một mã mới rồi gửi kèm, để máy chủ gỡ liên kết ở phía Apple. Màn xóa nói trước điều này. Đóng khung của Apple thì tài khoản không bị xóa.

Apple không xác nhận được vì lý do khác (máy chưa đăng nhập Tài khoản Apple, Apple lỗi) thì tài khoản cũng chưa bị xóa, và màn hình nói bấm lần nữa sẽ xóa mà không gỡ liên kết ở Apple. Lần bấm sau không hỏi Apple nữa: người không xin được xác nhận của Apple vẫn phải xóa được tài khoản. Mở lại màn này thì app hỏi Apple từ đầu.

Khi Apple không xác nhận như trên, trên Android, trên máy đang dùng một Tài khoản Apple khác, hoặc khi bản build hay máy chủ không có Apple, tài khoản vẫn bị xóa hết ở phía mình nhưng không gỡ được liên kết ở Apple. Ở Apple khi đó còn lại: tên app trong danh sách "Đăng nhập bằng Apple" của người đó, và địa chỉ email ẩn nếu họ đã chọn "Ẩn email". Người dùng tự gỡ trong **Cài đặt** của iPhone, chạm vào tên mình, **Đăng nhập bằng Apple**, chọn app rồi chạm **Xóa**.

### Thư viện

Android dùng `@react-native-google-signin/google-signin` bản miễn phí. Bản này gọi Google Sign-In đời cũ (`play-services-auth`), loại Google đã ngừng phát triển và khuyên chuyển sang Credential Manager. Hiện vẫn chạy và Google chưa công bố ngày tắt. Khi phải đổi thì chỉ sửa `src/auth/phone-accounts.ts`.

Phần native của các gói luôn nằm trong app, kể cả khi không có mã. Chúng không thêm quyền Android nào.

## Phát hành

Các bước theo đúng thứ tự nên làm. Viết ngày 28/12/2026 theo tài liệu của Expo, Google và Apple; chưa có bản nào được build trên Expo hay gửi lên kho.

### 1. Làm và chốt trước

| Việc | Vì sao phải xong trước |
| --- | --- |
| Mã app `com.truyenoi.app` | Tải bản đầu tiên lên Google Play rồi thì không đổi được nữa |
| Tên miền chính thức, có `https://` | Địa chỉ nằm cứng trong từng bản build. Đổi tên miền thì phải ra bản mới, và app đã cài vẫn gọi tên miền cũ |
| Trang web chạy thật ở tên miền đó, với dữ liệu thật | App không có dữ liệu riêng: bản thử và người duyệt của kho đều gọi server này. Làm bước 1 đến 10, mục "Việc của chủ dự án lúc deploy" trong `README.md` gốc |
| Bốn trang pháp lý: điều khoản, bảo mật, bản quyền, quy định nội dung | Hai kho mở chúng khi duyệt. Duyệt xong thì đổi `draft` thành `false` cho từng trang trong `apps/web/src/lib/info-pages.ts` |
| Biểu tượng | Đang dùng logo hiện tại. Đổi thì thay ba tệp `icon.png`, `adaptive-icon.png`, `notification-icon.png` trong `assets/` và hai tệp trong `store/` |
| Độ tuổi, truyện 18+ và email liên hệ | Xem mục 1 và 6 của [`store/quyen-rieng-tu.md`](store/quyen-rieng-tu.md) |

### 2. Tài khoản và chi phí

| Tài khoản | Giá | Dùng để |
| --- | --- | --- |
| Expo | Gói miễn phí, có giới hạn số lần build mỗi tháng | Build app, giữ khóa ký, chuyển thông báo đẩy |
| Google Play Console | 25 USD, trả một lần | Đưa app lên Google Play. Google xác minh danh tính nên hãy đăng ký sớm. Lúc tạo tài khoản phải khai bạn có phải là người kinh doanh (trader) không: xem mục 5 của [`store/quyen-rieng-tu.md`](store/quyen-rieng-tu.md) |
| Apple Developer Program | 99 USD mỗi năm | Chỉ cần khi làm bản iPhone |

### 3. Đặt cấu hình tại Expo

Làm xong bước 13, mục "Việc của chủ dự án lúc deploy" trong `README.md` gốc. Điền mã dự án vào `EAS_PROJECT_ID` ở đầu `app.config.ts` rồi commit: build trên Expo cần mã này, kể cả khi không dùng thông báo đẩy.

Sau đó mở project trên `expo.dev`, vào **Project settings**, **Environment variables**, **Add Variables**. Thêm các biến sau, mỗi biến chọn cả hai môi trường `preview` và `production`:

| Biến | Giá trị | Kiểu |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `https://<tên miền>`, không có `/` ở cuối | Plain text |
| `GOOGLE_SERVICES_JSON` | Tải tệp `google-services.json` lên | File, Secret |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Tùy chọn, xem "Đăng nhập Google và Apple" | Plain text |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Tùy chọn, chỉ cho bản iPhone | Plain text |

Git bỏ qua `google-services.json` nên tệp này không đi cùng mã nguồn lên Expo. Quên biến thứ hai thì build vẫn xong, nhưng app không nhận được thông báo đẩy. Địa chỉ server không nằm trong `eas.json`, để đổi được mà không phải sửa code.

### 4. Build

Chạy trong thư mục `apps/mobile`. Expo nhận mã nguồn của cả repo, trừ những gì `.gitignore` bỏ qua, nên tệp `.env` không bị gửi đi.

```bash
cd apps/mobile
pnpm dlx eas-cli@latest login
pnpm dlx eas-cli@latest build --platform android --profile preview
```

Lệnh `build` in ra đường dẫn tới trang của lần build đó trên `expo.dev`. Trang này có nhật ký, và khi build xong thì có nút tải tệp về. Mở lại sau: `expo.dev`, vào project, **Builds**.

Bản `preview` là một tệp APK để cài tay. Mở trang đó bằng điện thoại để tải và cài, rồi thử với server thật những việc trong `docs/kiem-tra-app-android.md` (tài khoản và truyện sẽ khác danh sách đó). Ổn rồi mới build bản cho kho, là một tệp AAB, không cài tay được. Tải tệp này về máy tính cho bước 5:

```bash
pnpm dlx eas-cli@latest build --platform android --profile production
```

- Lần đầu, lệnh hỏi có tạo khóa ký (keystore) mới không: chọn có. Expo giữ khóa đó, và mọi bản sau phải ký bằng đúng nó. Tải một bản dự phòng bằng `pnpm dlx eas-cli@latest credentials`, cất ngoài repo.
- Địa chỉ server thiếu hoặc sai thì build dừng. Dòng báo lỗi nằm trong nhật ký của lần build đó trên `expo.dev`, không hiện ở máy của bạn.
- Lệnh có thể cảnh báo `File specified via "android.googleServicesFile" field in your app.json is not checked in to your repository and won't be uploaded to the builder`. Đã thêm biến `GOOGLE_SERVICES_JSON` ở bước 3 thì bỏ qua được: lệnh chạy trên máy bạn không đọc được biến kiểu Secret nên không biết là đã có, còn máy chủ của Expo thì đọc được.
- Số phiên bản người dùng thấy là `version` trong `app.config.ts`, bạn tự tăng trước mỗi bản mới. Số build bên trong thì Expo tự tăng.

### 5. Lên Google Play

1. Trong Play Console tạo app, loại miễn phí. Tải tệp AAB vào **Internal testing** bằng tay. Bước này chưa cần điền biểu mẫu nào, nên cài thử từ kho được ngay.
2. Điền trang giới thiệu theo [`store/mo-ta.md`](store/mo-ta.md), các biểu mẫu theo [`store/quyen-rieng-tu.md`](store/quyen-rieng-tu.md), phần đăng nhập cho người duyệt theo [`store/ghi-chu-duyet.md`](store/ghi-chu-duyet.md). Những chỗ ghi **[CHƯA CHỐT]** phải xong trước.
3. Thử kín với ít nhất 12 người tham gia liên tục 14 ngày, rồi xin quyền phát hành công khai. Google đòi việc này với tài khoản cá nhân tạo sau ngày 13/11/2023. Rủ người từ sớm, vì đây là phần lâu nhất.
4. Phát hành dần cho mọi người.

Chi tiết bước 3 và 4: Task 5 của [kế hoạch](../../docs/superpowers/plans/2026-12-22-app-3-push-phat-hanh.md).

Những bản sau có thể gửi bằng `pnpm dlx eas-cli@latest submit --platform android --profile production`. Lệnh này cần một khóa tài khoản dịch vụ của Google ([cách tạo](https://expo.fyi/creating-google-service-account)); khóa đó là bí mật, tải lên Expo, không để trong repo. Bản gửi lên vào Internal testing, bạn tự chuyển nó sang mức phát hành tiếp theo.

### 6. Bản iPhone

Làm Task 6 của kế hoạch. Quy định 4.8 của Apple (đọc ngày 28/12/2026) đòi: app cho đăng nhập bằng Google thì phải có thêm một cách đăng nhập khác chỉ lấy tên và email, cho giấu email và không theo dõi để quảng cáo. "Đăng nhập với Apple" đáp ứng điều đó, nên app trên iPhone hiện cả hai nút hoặc không nút nào. Không đặt mã thì app chỉ có email và mật khẩu, không vướng quy định này, nhưng người chỉ dùng Google trên web thì không vào app bằng Google được.

`eas.json` mới có phần chung cho hai hệ. Apple cần biểu tượng 1024 × 1024, còn `icon.png` chỉ 512 × 512: khi đó đặt `ios.icon` là `./store/icon-app-store-1024.png`.

## Lệnh

Thêm `pnpm --filter @truyenoi/mobile` vào trước:

| Lệnh | Việc |
| --- | --- |
| `android` | Build bản dev, cài lên máy đang nối và mở |
| `start` | Chỉ chạy máy chủ đóng gói (Metro) |
| `test` | Test bằng Jest. Thêm `--maxWorkers=2` khi máy ít bộ nhớ |
| `lint`, `typecheck` | ESLint, kiểm tra kiểu |
| `export` | Đóng gói JavaScript cho cả hai hệ, không cần máy Android hay Mac. Phải đặt `EXPO_PUBLIC_API_URL`, ví dụ `https://example.com` |

CI chạy `lint`, `typecheck`, `test` và `export`. `pnpm build` và `pnpm e2e` ở gốc chỉ kiểm web.

## Cấu trúc

| Chỗ | Có gì |
| --- | --- |
| `app/(auth)/` | Đăng nhập, đăng ký, quên mật khẩu |
| `app/(app)/` | Mọi màn cần đăng nhập; cả nhóm bị gỡ khi phiên kết thúc |
| `src/api/` | Phiên đăng nhập, gọi API, bộ nhớ đệm React Query |
| `src/auth/` | Biểu mẫu đăng nhập, đăng ký; nút và khung chọn tài khoản của Google, Apple |
| `src/nav/` | Thanh trên, thanh tab, và `href.ts`: đường dẫn nào mở màn của app, đường dẫn nào mở web |
| `src/push/` | Thông báo đẩy: đăng ký máy, công tắc, mở màn khi chạm |
| `src/home/`, `explore/`, `story/`, `comments/`, `reader/`, `listen/`, `me/` | Từng phần của app |
| `src/ui/`, `src/theme/` | Nút, ô nhập, tờ trượt, chữ; màu và cỡ |
| `tests/` | Test, với một server giả đứng sau `fetch` (`tests/server.ts`) |
| `eas.json`, `store/` | Cấu hình build trên Expo; chữ, câu trả lời và biểu tượng cho kho ứng dụng |

Kiểu dữ liệu, schema và những luật giống web nằm ở `packages/api`. Chữ dùng ở cả hai bên cũng nên đặt ở đó.

`tests/contracts.test.ts` đọc mọi tệp mẫu trong `contracts/` bằng đúng schema mà app dùng khi gọi API. Thêm một mẫu thì phải khai báo màn nào đọc nó, nếu không test đỏ. Test này giữ cho bản app cũ trên máy người dùng vẫn đọc được server mới.

## Các quyết định

- **Chữ trong chương không chọn và không chép được**, trên Android, iOS và cả web (chủ dự án chốt 2026-12-25). Bình luận và phần giới thiệu không thuộc luật này.
- **Không có công tắc 18+.** Truyện 18+ chỉ mở khi tài khoản đã bật mục đó trên web. App chỉ nói đúng một câu về việc này, ở màn chặn của truyện, kèm nút "Quay lại".
- **Không có giá, không có chữ nào về mua hay trả tiền.** Chương khóa chỉ hiện ổ khóa. App không bán gì và không chỉ chỗ trả tiền, theo quy định của hai kho ứng dụng.
- **Đăng nhập Google và Apple dùng khung chọn tài khoản của máy, không dùng trình duyệt.** Cách qua trình duyệt đang tắt ở server, lý do ở `README.md` gốc, mục "Việc khi bắt đầu app di động (P3)".
- **App không để Google nhớ tài khoản.** Ngay sau khi có mã, và một lần nữa khi đăng xuất, app đăng xuất khỏi thư viện của Google, để người sau trên cùng máy được hỏi tài khoản. Việc này chạy ngầm; không được thì vẫn đăng xuất như thường.
- **Người đã rời màn đăng nhập hoặc đã vào bằng tài khoản khác thì câu trả lời của Google, Apple bị bỏ**, dù họ vừa chọn tài khoản.
- **Công tắc thông báo đẩy nhớ ai đã bật nó trên máy này**, qua cả đăng xuất. Người đó vào lại thì không phải bật lại; người khác vào thì công tắc tắt, và máy bỏ đăng ký của người trước. Máy chỉ giữ mã số của người đó và mã nhận thông báo, không giữ tên.
- **App đang mở thì thông báo đẩy không hiện lên và không kêu**, chỉ có số trên chuông tăng.
- **Mỗi lần gọi `GET` một chương là một lượt đọc.** Vì vậy app chỉ gọi một lần cho mỗi chương trong một lần đọc, và không tự gọi lại khi lỗi.
- **Mở màn nghe:** web tính một lượt đọc, app không tính. Chủ dự án đã được hỏi nên theo bên nào và chưa trả lời, nên hai bên giữ nguyên.
- **Chương audio kế tiếp được lấy ngay khi chương này bắt đầu phát.** Nút "tiếp" trên màn hình khóa chỉ chạy khi máy đã có sẵn bài sau.
- **Chương cuối tính là đã đọc khi không còn gì để cuộn nữa**, kể cả khi nó ngắn hơn một màn hình.
- **Tủ truyện hiện chương đã đọc, kể cả sau khi nghe.** Nghe chỉ đưa truyện lên đầu tab "Đang đọc". Web cũng vậy, vì API không trả chương đã nghe ở đó.
- **Đăng xuất thì xóa cài đặt đọc trên máy.** Người đăng nhập sau nhận cài đặt của chính họ từ server. Giao diện sáng tối và màu nhấn thuộc về máy nên được giữ.
- **Chữ to theo cài đặt của máy, tối đa 1,3 lần.** Khi chữ được phóng to, tên và dòng phụ trong danh sách có thêm một dòng (`useRowLines`).

## Khác web có chủ ý

So với giao diện điện thoại của web. Đây là những khác biệt đã biết và có lý do. Thấy một chỗ khác web mà không có ở đây thì chưa chắc là cố ý: kiểm lại rồi sửa, hoặc ghi thêm vào đây.

**Chung**

- Không có chân trang. Các trang thông tin mở từ "Trợ giúp và chính sách" ở màn Tôi.
- Băng truyện tự chạy thì đứng yên khi trình đọc màn hình đang bật, và khi nó ra ngoài màn hình.
- Thông báo ngắn và thẻ lỗi không có hình vẽ, thanh chạy và hiệu ứng xếp chồng.
- Danh sách tải lỗi có nút "Thử lại" ngay tại chỗ.
- Mở lại màn cũ hay quay lại app thì thấy ngay nội dung đã có, rồi app tự tải lại nếu nội dung đó cũ hơn một phút (danh sách truyện của Khám phá, Truyện tranh, Truyện audio: một giờ; chương đang đọc: không bao giờ).
- Trang không tìm thấy không hiện địa chỉ đã mở, và chỉ gợi ý truyện khi địa chỉ là của một truyện. Nút của trang này đưa người chưa đăng nhập về màn đăng nhập.
- Tên dài trong "Xin chào, …" bị cắt bằng "…" thay vì xuống dòng.

**Tài khoản**

- Màn đăng nhập và màn đăng ký có dòng dẫn tới điều khoản và chính sách bảo mật.
- Đặt mật khẩu mới từ email mở trên web.
- Bản build có mã Google, Apple: trong lúc hỏi máy chủ, chỗ của các nút được giữ trống sẵn, để ô đang gõ không bị đẩy xuống. Máy chủ không nhận thì chỗ trống còn đó.
- iPhone có thêm nút Apple, do chính iOS vẽ, và một dòng nói trước rằng "Ẩn email" tạo tài khoản mới. Web chưa có nút Apple.
- Nút Google mang đúng màu nền, viền, chữ mà Google quy định cho nút của họ, không theo màu của giao diện.

**Trang chủ và Khám phá**

- Mục không có truyện thì ẩn cả tiêu đề.
- Vuốt ở ảnh lớn cuối cùng của trang chủ không quay về ảnh đầu. Tự chạy thì vẫn quay về.
- Tìm kiếm là một màn riêng, không phải lớp phủ. Mỗi lần mở đều trống, còn web giữ chữ của lần trước.
- Bộ lọc tác giả nhận chữ ngay khi gõ và gợi ý tên bằng các nút. Web đợi bấm Enter hoặc rời ô, và gợi ý bằng danh sách của trình duyệt.
- Dạng dọc hay lưới là một lựa chọn chung cho mọi danh sách và được nhớ trên máy. Web ghi nó trong địa chỉ của từng danh sách; app bỏ qua phần đó của liên kết.
- Khám phá mở từ một liên kết (trang chủ, thể loại, tác giả) có thanh "‹ Khám phá" và không có thanh tab.
- "Xóa hết" trả bộ lọc về mục đang mở (ví dụ Truyện tranh), không về danh sách trống bộ lọc.

**Trang truyện**

- Truyện chưa có chương thì nút chính bị khóa. Trên web nút đó dẫn tới trang 404.
- Đánh giá và bình luận có nút "Tùy chọn", gồm "Báo cáo", "Báo cáo người này" và "Chặn". Hai kho ứng dụng đòi phải chặn được người khác.
- Tờ đánh giá, tờ báo cáo và tờ báo bản quyền không đóng được khi đang gửi, để không mất chữ đã gõ.
- Truyện, người, bình luận và đánh giá đã báo cáo thì nút ghi "Đã báo cáo…" và bị khóa cho tới khi đăng xuất hoặc tắt hẳn app. Web cho gửi lại; server coi lần sau như lần đầu.

**Bình luận**

- Bình luận chỉ hiện sau khi server nhận, không hiện trước.
- Đổi cách sắp xếp thì hiện khung chờ, không để danh sách cũ dưới tên mới.
- Thích hay báo cáo một bình luận không được thì chỉ có thông báo ngắn; web còn ghi một dòng trên danh sách. Gửi bình luận không được thì chỉ có dòng lỗi cạnh ô viết.
- Ở cuối chương, ô viết mở thành một tờ trượt, vì bàn phím có thể che ô nằm trong trang đọc.

**Đọc**

- Cuối mỗi chương có nút sang chương và bình luận. Web chỉ có phần này ở màn hình rộng.
- Mục lục là một danh sách liền thay cho từng trang 50 chương, và mở ngay ở chương đang đọc. Mọi dòng cao bằng nhau để mở được ở giữa danh sách, nên tên chương dài bị cắt bằng "…".
- Không có lựa chọn độ rộng khung đọc, vì nó chỉ có nghĩa trên màn hình rộng.
- Truyện tranh, kiểu lật trang: hai cái chạm nhanh ở hai chỗ xa nhau thì chỉ cái sau được tính. Trên web cả hai đều được tính.
- Có nút "Hiện công cụ" khi trình đọc màn hình bật, vì lúc đó chạm hai lần có nghĩa khác.

**Nghe**

- Lỗi phát có nút "Thử lại".
- Khi đang đọc, trình phát nhỏ chỉ hiện cùng thanh công cụ.

**Tủ truyện, Thông báo, Tôi**

- Tủ truyện kéo xuống để tải lại được. Thông báo thì không, vì nó tải lại mỗi lần mở màn.
- Thông báo tải từng 20 tin khi cuộn. Thẻ không có bóng đổ.
- Tôi có thêm "Người đã chặn" và số phiên bản.
- Phần "Nhận về" trong cài đặt thông báo luôn hiện; web ẩn cả mục khi server không có thông báo đẩy lẫn email. App không biết server có thông báo đẩy tới trình duyệt không, và lựa chọn này cũng áp dụng cho trình duyệt của cùng người đó.
- Khi thông báo bị chặn, dòng "Thông báo trên thiết bị này" có nút mở cài đặt của điện thoại. Trình duyệt không cho web làm việc đó.
- Không tắt được thông báo đẩy ở server thì công tắc vẫn bật và có thông báo lỗi. Web tắt luôn ở phía trình duyệt.
- Xóa tài khoản là một màn riêng thay cho hộp thoại, và chờ biết số truyện sẽ mất rồi mới cho xóa.

## Đã biết

- Trên iPhone, mất mạng đúng lúc vừa đồng ý ở trang của Google thì app im lặng như khi bấm hủy, vì thư viện dùng cùng một mã lỗi (`-5`) cho cả hai. Bấm lại là được.
- Trên iPhone, sau khi chương audio cuối kết thúc, nút phát ở màn hình khóa không làm gì. Mở app và bấm "Phát" thì nghe lại được.
