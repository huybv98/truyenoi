# Trình phát nhỏ và nghe khi tắt màn hình (P2, phần 3)

Ngày: 2026-12-20. Thuộc P2 trong spec nền tảng (`2026-12-09-truyen-platform-design.md`, mục 5 "Nghe": "trình phát nhỏ để nghe tiếp khi chuyển màn khác, phát khi tắt màn hình (Media Session API)").

## 1. Mục đích

Hiện tại rời màn nghe (`/truyen/[slug]/nghe/[n]`) là audio dừng, vì `<audio>` nằm trong layout của màn nghe và layout đó cố ý `pause()` khi bị gỡ. Người nghe truyện audio thường vừa nghe vừa lướt trang chủ, tủ truyện, đọc bình luận, hoặc khoá màn hình. Mục tiêu: nghe liền mạch khi đi khắp site và điều khiển được từ màn hình khoá.

Thành công là: bấm Phát ở màn nghe, đi sang trang chủ, tủ truyện, trang truyện khác, audio vẫn chạy, hết chương tự sang chương sau, vị trí nghe vẫn được lưu; khoá màn hình điện thoại thấy bìa, tên chương và nút điều khiển.

## 2. Mục tiêu, không làm, không được xảy ra

Mục tiêu:
- Một trình phát duy nhất cho cả app, sống qua mọi lần chuyển trang.
- Thanh trình phát nhỏ ở đáy mọi trang trừ chính màn nghe.
- Tự sang chương sau, hẹn giờ tắt, tốc độ, lưu vị trí nghe vẫn chạy khi đang ở trang khác.
- Media Session: thông tin và nút điều khiển trên màn hình khoá, tai nghe, thông báo của hệ điều hành.

Không làm:
- Hàng đợi nhiều truyện, danh sách phát.
- Tải audio về nghe offline.
- Phát tiếp sau khi tải lại trang (F5) hoặc đóng tab: khi đó trình phát nhỏ biến mất; vào lại màn nghe vẫn tiếp tục từ vị trí đã lưu như hiện nay.
- App Expo (P3).

Không được xảy ra:
- Hai audio phát chồng nhau.
- Mất vị trí nghe khi chuyển trang hoặc khi tự sang chương.
- Trình phát nhỏ che nút, che thanh menu đáy hoặc thanh công cụ của trình đọc.
- Phát tiếp sau khi người dùng đăng xuất.

## 3. Ràng buộc

- Luật `AGENTS.md`: thành phần tương tác gọi `/api/v1/*`; `/api/v1` chỉ đổi kiểu thêm; JSON từ mạng định hình bằng zod; icon Phosphor; màu từ biến theme; vùng chạm ≥ 44px; nút icon có `aria-label`; file dưới khoảng 500 dòng.
- Cả app có một root layout (`src/app/layout.tsx`); các nhóm `(site)`, `(reader)`, `(info)`, `(auth)` đều nằm dưới nó. Vì vậy state đặt ở root layout tồn tại qua mọi lần chuyển trang client-side.
- Mỗi lần tự sang chương đi qua `gateChapterRead` (60/phút, 600/giờ). Nghe bình thường không chạm giới hạn này; nếu bị 429 thì dừng, không thử lại liên tục.
- Phát nền khi tắt màn hình phụ thuộc trình duyệt. Android Chrome giữ `<audio>` chạy khi khoá màn hình. iOS Safari và PWA trên iOS có lúc tạm dừng; đây là giới hạn của nền tảng, không sửa được bằng code web. Media Session giúp người dùng bấm Phát lại từ màn hình khoá.

## 4. Các cách đã cân nhắc

| Cách | Ưu | Nhược |
|---|---|---|
| **A. Trình phát toàn cục ở root layout + thanh nhỏ + Media Session** | Nghe liền mạch khắp site; tự sang chương ở mọi trang | Sửa nhiều: chuyển phiên nghe và logic hết chương ra khỏi trang |
| B. Chỉ thêm Media Session, giữ hành vi rời màn nghe là dừng | Rất nhỏ | Không có trình phát nhỏ; chỉ được một nửa phần 3 |
| C. Trình phát nhỏ chỉ trong các trang của cùng một truyện | Ít trường hợp hơn A | Sang trang chủ, tủ truyện là dừng, đúng lúc người ta muốn nghe tiếp |

**Đã chọn: A** (chủ dự án chọn theo đề xuất, 2026-12-20).

## 5. Thiết kế

### 5.1 Phiên nghe toàn cục

`ListenSessionProvider` chuyển từ `src/app/(reader)/truyen/[slug]/nghe/layout.tsx` lên root layout (hoặc một client component con của root layout). Layout màn nghe không còn provider và không còn `pause()` khi rời.

Provider giữ thêm "đang phát gì" (`nowPlaying`), null khi chưa nghe gì:

```
nowPlaying = {
  slug, storyTitle, coverUrl, total,      // truyện
  n, chapterTitle, audio, prevN, nextN,   // chương đang phát (audio: ChapterAudio)
  isLoggedIn,
}
```

Cùng với các state đã có: `audioRef`, `rate`, `timer`, `autoplayRef`, cộng `playing`, `time`, `buffering`, `error`.

Quy tắc:
- Màn nghe khi mở sẽ đặt `nowPlaying` theo props của nó (như hiện nay nạp `audio.url` vào `<audio>`). Mở màn nghe của chương đang phát thì không nạp lại, không tua về: tiếp tục đúng chỗ đang nghe.
- Mở màn nghe của chương hoặc truyện khác thì thay thế phiên cũ: lưu vị trí cũ trước, rồi nạp audio mới.
- Lưu vị trí (`useListenProgress`) chuyển vào provider, theo `nowPlaying.slug` và `nowPlaying.n`, nên vẫn lưu khi đang ở trang khác. Hành vi lưu giữ nguyên: 10 giây một lần khi đang phát, khi tạm dừng, khi đổi chương, khi ẩn tab hoặc rời trang.
- Đăng xuất: nút đăng xuất thật gọi `authClient.signOut()` rồi `window.location.assign('/dang-nhap')`, tải lại cả trang nên audio tự mất; không cần thêm gì. Để chắc với nhánh dữ liệu giả (server action) và các lối khác: vào bất kỳ trang nào của nhóm `(auth)` (đăng nhập, đăng ký, quên/đặt lại mật khẩu) thì provider dừng phát và xoá `nowPlaying`. Lưu vị trí bị 401 thì bỏ qua như hiện nay (`.catch(() => {})`).

### 5.2 Hết chương

Logic `ended` chuyển từ `AudioPlayer` vào provider, vẫn dùng `afterEnded(n, total, timer)`:
- `stop`: dừng, tắt hẹn giờ "Hết chương" như hiện nay.
- `next` khi màn nghe của truyện đó đang mở: giữ hành vi hiện nay (`router.replace` sang `/truyen/[slug]/nghe/[nextN]`, tự phát).
- `next` khi đang ở trang khác: không chuyển trang. Provider gọi `GET /api/v1/stories/[slug]/chapters/[nextN]/audio`, cập nhật `nowPlaying` và phát tiếp ngay tại chỗ. Nếu lúc có câu trả lời thì màn nghe của truyện đó đã mở, trang chuyển sang chương sau như trường hợp trên (thêm 2026-12-29).
- Gọi API lỗi (429 đọc quá nhanh, 404 chương đã bị xoá hoặc ẩn, 401/403, mạng): dừng, thanh nhỏ hiện lỗi ngắn ("Không tải được chương sau"), không thử lại tự động.

### 5.3 Thay đổi API (kiểu thêm)

`GET /api/v1/stories/[slug]/chapters/[n]/audio` hiện trả `ChapterAudio { n, url, durationSec, sizeBytes, narrator }`. Thêm ba trường không bắt buộc để trình phát tự sang chương mà không phải gọi thêm:

- `title: string`: tên chương.
- `prevN: number | null`, `nextN: number | null`: chương trước/sau có audio (giống `getAudioNeighbours`).

Kiểu dùng chung `ChapterAudio` (cũng nằm trong `AuthorChapter`) không đổi; route này trả một kiểu mới mở rộng nó (ví dụ `ChapterAudioWithNav`), có schema zod riêng phía client với ba trường mặc định khi thiếu (`title: ''`, `prevN: null`, `nextN: null`) để server cũ vẫn đọc được. Cập nhật spec API (`2026-12-10-truyen-api-design.md`) theo.

### 5.4 Thanh trình phát nhỏ

Hiện khi `nowPlaying` khác null, trừ trên màn nghe (`/truyen/*/nghe/*`) và các trang nhóm `(auth)` (ở đó phiên đã bị xoá, xem 5.1). Có hiện ở khu tác giả, quản trị và `/thong-tin/*`. Ẩn hẳn khi người dùng bấm ✕. Ngoại lệ (thêm 2026-12-30): màn nghe bị chặn vì đọc quá nhanh thì trang báo đó tự đặt thanh nhỏ, để còn chỗ dừng audio đang phát.

Cách đặt (quyết định của người viết spec): **một** phần tử duy nhất ở cấp root, `position: fixed`, đáy màn hình. Thanh nào nằm ở đáy trang (`BottomNav` trên mobile, thanh công cụ đáy của trình đọc) tự khai báo chiều cao của nó qua một biến CSS trên `document.documentElement` (ví dụ `--bottom-chrome`) khi đang hiện và gỡ khi ẩn; thanh nhỏ đặt `bottom: var(--bottom-chrome, 0)`. Khi thanh nhỏ hiện, nó khai báo chiều cao của mình (ví dụ `--mini-player-h`) để layout thêm khoảng đệm dưới cho nội dung. Không render thanh nhỏ trong từng shell, để chỉ có một bản UI.

```
┌───────────────────────────────────────────────┐
│ [bìa] Kiếm Tâm Vấn Đạo                ⏪ ⏯ ✕ │
│       Chương 12: Trở về cố hương              │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━──────────────────│  (thanh tiến độ, chỉ hiển thị)
└───────────────────────────────────────────────┘
```

- Bìa, tên truyện, "Chương n: tên chương" (cắt bằng dấu …). Bấm vào phần chữ hoặc bìa: mở màn nghe `/truyen/[slug]/nghe/[n]` (tiếp tục, không nạp lại).
- Nút: Lùi 15 giây, Phát/Tạm dừng, Đóng (✕). Mỗi nút ≥ 44px, có `aria-label`.
- Đóng: tạm dừng, lưu vị trí, nhả file audio (để Android gỡ thông báo phát nhạc), xoá `nowPlaying` (thanh biến mất). Vị trí đã lưu nên vào lại màn nghe vẫn tiếp tục.
- Thanh tiến độ mỏng chỉ để nhìn, không kéo được (tua ở màn nghe).
- Hiện "Đang tải…" khi buffering, dòng lỗi khi không phát được hoặc không tải được chương sau.
- Vị trí:
  - Trang thường, mobile: dính ngay trên thanh menu đáy (`BottomNav`) nếu trang có thanh đó, không thì dính đáy màn hình, chừa `safe-area-inset-bottom`.
  - Desktop: dính đáy, rộng theo container trang (hoặc thẻ nổi góc phải dưới; để người làm chọn theo giao diện hiện có).
  - Màn đọc chương (`/truyen/*/chuong/*`): nằm trên thanh công cụ đáy của trình đọc, không che chữ cuối chương; nội dung trang phải có khoảng đệm dưới bằng chiều cao thanh nhỏ ở mọi trang nó xuất hiện.
- Theme sáng/tối và nền trình đọc: dùng biến theme như các thanh khác.

### 5.5 Media Session

Khi có `nowPlaying` và trình duyệt hỗ trợ `navigator.mediaSession`:
- `metadata`: `title` = "Chương n: tên chương", `artist` = tên truyện, `album` = "Truyện Ơi", `artwork` = ảnh bìa.
- `playbackState` theo play/pause.
- Hành động: `play`, `pause`, `seekbackward` và `seekforward` (15 giây, hoặc `seekOffset` nếu hệ điều hành gửi), `seekto`, `previoustrack` và `nexttrack` (chuyển chương như nút trên màn nghe; khi không ở màn nghe thì dùng cách của 5.2; không có chương đó thì không đăng ký, để màn hình khóa không hiện nút), `stop` (như nút ✕).
- `setPositionState` khi đổi chương, tua, đổi tốc độ.
- Bỏ handler khi `nowPlaying` về null.

### 5.6 Hẹn giờ và tốc độ

Đã nằm trong provider, giữ nguyên hành vi; nay chạy cả khi ở trang khác. Thanh nhỏ không có nút hẹn giờ và tốc độ (đổi ở màn nghe).

## 6. Kiểm thử

- Unit: logic chọn hành động khi hết chương (màn nghe đang mở hay không), Media Session đăng ký và gỡ handler, thanh nhỏ hiện hay ẩn theo đường dẫn.
- E2E (cả web và app viewport): bắt đầu nghe, về trang chủ, thanh nhỏ hiện và audio vẫn chạy; tạm dừng từ thanh nhỏ; bấm thanh nhỏ quay lại màn nghe đúng chương, không tua về đầu; ✕ thì thanh biến mất và vị trí được lưu; hết chương khi đang ở trang khác thì chương sau phát và vị trí lưu đúng chương mới; thanh nhỏ không che menu đáy và thanh công cụ trình đọc.
- Kiểm tay trên điện thoại thật (Android Chrome, iOS Safari): khoá màn hình vẫn nghe, nút trên màn hình khoá hoạt động. Ghi kết quả iOS vào mục giới hạn nếu bị tạm dừng.

## 7. Câu hỏi đã chốt khi rà spec

- URL audio không ký, không hết hạn (Worker phục vụ theo khoá UUID, cache immutable), nên nghe tiếp sau thời gian dài ở nền không cần lấy lại URL.
- Chương khoá trả phí (VIP) chưa tồn tại; khi làm ví xu và chương VIP, phần tự sang chương sẽ xử lý chương khoá trong spec đó. Hiện tại 401/403 xử lý như lỗi khác ở 5.2.

## 8. Để người làm quyết định

- Đặt provider trực tiếp trong `src/app/layout.tsx` hay trong một client component bọc `children`.
- Chi tiết bố cục thanh nhỏ trên desktop (thanh đáy hay thẻ góc).
- Cách để nội dung trang chừa chỗ cho thanh nhỏ (biến CSS, padding ở layout).
- Tách file sao cho mỗi file dưới khoảng 500 dòng.
