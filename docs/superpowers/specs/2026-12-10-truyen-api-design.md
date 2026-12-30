# Thiết kế API: nền tảng truyen

Ngày: 2026-12-10 · Đi kèm tài liệu thiết kế chính `2026-12-09-truyen-platform-design.md`.

## 1. Mục đích

Hợp đồng giữa giao diện và backend. Giai đoạn giao diện web dùng dữ liệu giả nhưng gọi đúng các hàm và đường dẫn ở đây. Giai đoạn backend chỉ thay phần lấy dữ liệu (dữ liệu giả → Postgres/R2), không đổi hợp đồng. App Expo (P3) gọi lại chính API này.

## 2. Quy ước chung

- Gốc: `/api/v1`. Đăng nhập/đăng xuất do Better Auth lo ở `/api/auth/*`, không nằm trong tài liệu này. Riêng tài khoản bị khóa (thêm 2026-12-29): mọi cách đăng nhập trả 403 mã `ACCOUNT_BANNED`, và chỉ sau khi mật khẩu, Google hoặc Apple đã đúng; Google qua trình duyệt về trang đăng nhập với `?error=ACCOUNT_BANNED`. Phiên đang có mất hết, nên `/api/v1` trả 401 như khi hết phiên.
- Tương thích ngược: app di động bản cũ còn gọi `/api/v1` nhiều tháng sau khi server đổi, vì người dùng không cập nhật ngay. Vì vậy `/api/v1` chỉ đổi theo kiểu thêm: thêm trường vào phản hồi, thêm endpoint, thêm tham số không bắt buộc. Đổi tên, xóa hay đổi kiểu một trường thì làm ở `/api/v2` chạy song song với `/api/v1`.
- JSON, tên trường kiểu `camelCase`. Thời gian là chuỗi ISO 8601 UTC (`2026-12-10T07:30:00Z`).
- `id` là chuỗi (backend tự chọn uuid/cuid). Truyện có `slug` không dấu, duy nhất, dùng trên URL công khai (`/truyen/kiem-tam-van-dao`). Chương xác định bằng `slug` truyện + số chương `n`.
- Phân trang: query `page` (từ 1) và `pageSize`; kết quả dạng `Paginated<T>`.
- Lỗi luôn có dạng `{ "error": { "code": "...", "message": "..." } }`. `message` là tiếng Việt, hiện được cho người dùng.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Tham số sai kiểu hoặc ngoài phạm vi. Kèm `fields: Record<string,string>` |
| 401 | `UNAUTHENTICATED` | Chưa đăng nhập |
| 403 | `FORBIDDEN` | Không đủ quyền (không phải chủ truyện, không phải admin…) |
| 404 | `NOT_FOUND` | Không có truyện, chương, bình luận… |
| 409 | `CONFLICT` | Trùng số chương, trùng slug |
| 413 | `QUOTA_EXCEEDED` | Vượt hạn mức của tác giả hoặc tệp quá lớn |
| 429 | `RATE_LIMITED` | Gửi quá nhanh (bình luận, upload); đọc chương quá nhanh; khách gọi GET quá nhiều (thêm 2026-12-19, xem 5) |
| 503 | `UPLOAD_BLOCKED` | Hệ thống đã dùng khoảng 90% gói miễn phí, tạm chặn upload loại đó |

- Quyền: `guest` (khách), `reader`, `author`, `mod`, `admin`. Cột "Quyền" ở bảng dưới là quyền tối thiểu; `admin` làm được mọi thứ.
- Cột "FE" = endpoint có bản dữ liệu giả ở giai đoạn giao diện web. "Chỉ hàm" = giao diện gọi hàm service trực tiếp trong Server Component, chưa cần route HTTP; backend vẫn phải mở route này cho app sau.

## 3. Kiểu dữ liệu (nguồn chính)

Giai đoạn giao diện chép nguyên khối này vào `src/lib/api/types.ts`.

```ts
export type StoryType = 'text' | 'comic';
export type StoryStatus = 'ongoing' | 'completed';
export type Role = 'reader' | 'author' | 'mod' | 'admin';
export type SortKey = 'updated' | 'newest' | 'views' | 'rating';
export type Period = 'day' | 'week' | 'month'; // hôm nay, 7 ngày, 30 ngày gần nhất tính cả hôm nay, giờ Việt Nam (thêm 2026-12-13)
export type ReadMode = 'read' | 'listen';
export type Moderation = 'pending' | 'approved' | 'rejected'; // trạng thái duyệt truyện và đơn đăng ký tác giả (thêm 2026-12-13)

export interface Paginated<T> { items: T[]; page: number; pageSize: number; total: number; hasMore: boolean }

export interface Genre { slug: string; name: string }
export interface Tag { slug: string; name: string } // tag tự do của tác giả: name chữ thường, slug không dấu (thêm 2026-12-19)
export interface AuthorRef { id: string; name: string }
export interface StoryAuthor { kind: 'person' | 'group'; name: string } // thêm 2026-12-30: tên như người đăng nhập, 2–50 ký tự; group thì AuthorRef.name là "Nhóm " + name

export interface StorySummary {
  id: string; slug: string; title: string; type: StoryType; status: StoryStatus;
  coverUrl: string; author: AuthorRef; genres: Genre[];
  chapterCount: number; views: number; followers: number;
  rating: number; ratingCount: number; // rating = trung bình các review, 0 khi ratingCount = 0 (ratingCount thêm 2026-12-13; trước đó rating là số nạp sẵn)
  hasAudio: boolean; translated: boolean; editorPick: boolean;
  summary: string;            // giới thiệu ngắn, giao diện tự cắt dòng
  createdAt: string; updatedAt: string; // updatedAt = lúc đăng chương mới nhất
  periodViews?: number;       // lượt đọc trong khoảng period; chỉ có khi danh sách xếp sort=views và có period (thêm 2026-12-13)
  adult: boolean;             // nội dung 18+; client chắn trang truyện/chương khi người xem chưa bật showAdult (thêm 2026-12-13)
}

export interface StoryDetail extends StorySummary {
  description: string;        // giới thiệu đầy đủ
  bannerUrl: string | null;   // ảnh carousel trang chủ
  commentCount: number;
  latestChapters: ChapterListItem[]; // 5 chương mới nhất, mới trước
  tags: Tag[];                // tag tự do theo thứ tự tác giả nhập, tối đa 10 (thêm 2026-12-19)
  viewer: {
    following: boolean; readChapter: number | null; listenChapter: number | null; listenPositionSec: number | null
    readOffset: number | null; readPage: number | null // chỗ đang đọc trong readChapter: tỉ lệ 0–1 (hai chữ số) hoặc số trang ở truyện tranh lật trang; null là đầu chương (thêm 2026-12-19)
    review: Review | null; canReview: boolean // thêm 2026-12-13; canReview false khi là tác giả hoặc chưa đọc/nghe chương nào
  } | null; // null khi là khách
}

export interface ChapterListItem {
  n: number; title: string; publishedAt: string;
  locked: boolean; priceCoins: number | null; // VIP, P2
  hasAudio: boolean; audioDurationSec: number | null;
}

interface ChapterBase { story: { slug: string; title: string; type: StoryType; chapterCount: number }; n: number; title: string; prevN: number | null; nextN: number | null; commentCount: number }
export interface TextChapter extends ChapterBase { kind: 'text'; paragraphs: string[] }
export interface ComicChapter extends ChapterBase { kind: 'comic'; pages: { url: string; width: number; height: number }[] }
export type Chapter = TextChapter | ComicChapter;

export interface ChapterAudio { n: number; url: string; durationSec: number; sizeBytes: number; narrator: string }

export interface Comment {
  id: string; user: { id: string; name: string; avatarUrl: string | null };
  body: string; chapterN: number | null; likes: number; likedByViewer: boolean;
  createdAt: string; replies: Comment[]; // trả lời chỉ 1 cấp
}
export interface CommentPage extends Paginated<Comment> { commentCount?: number } // commentCount (thêm 2026-12-25): số cạnh danh sách, tính cả trả lời
export interface Review { id: string; user: { id: string; name: string; avatarUrl: string | null }; stars: number; body: string; createdAt: string; updatedAt: string } // stars 1–5, body '' khi không nhận xét (thêm 2026-12-13)
export interface RecentComment { id: string; userName: string; body: string; createdAt: string; story: { slug: string; title: string; coverUrl: string }; chapterN: number | null }

export interface HomeFeed {
  hero: (StorySummary & { bannerUrl: string | null })[]; // 5, theo lượt đọc
  editorPicks: StorySummary[]; // BTV đề cử
  updated: StorySummary[];     // 12
  recentComments: RecentComment[]; // 10
  newNovels: StorySummary[];   // 12 mỗi loại
  newComics: StorySummary[];
  newAudio: StorySummary[];
  continueReading: { story: StorySummary; readChapter: number }[]; // đang đọc, mới đọc trước; rỗng khi là khách (ghi vào hợp đồng 2026-12-24)
}

export interface StoryQuery {
  q?: string; type?: StoryType | 'audio'; status?: StoryStatus; genres?: string[]; // slug thể loại, AND
  sort?: SortKey; minChapters?: number; maxChapters?: number; author?: string;
  translated?: boolean; editorPick?: boolean; page?: number; pageSize?: number; // pageSize 1–50, mặc định 20
  period?: Period; // chỉ có tác dụng với sort 'views'; sort khác thì bị bỏ qua (thêm 2026-12-13)
  tag?: string;    // slug tag; chỉ truyện có tag này (thêm 2026-12-19)
}

// Cài đặt đọc theo tài khoản (thêm 2026-12-13). Giá trị lạ trong text/comic về mặc định của trường đó; thiếu phần nào là chưa lưu phần đó.
export interface TextSettings { fontSize: number; font: 'serif' | 'sans'; lineHeight: 1.5 | 1.8 | 2.1; bg: 'white' | 'paper' | 'green' | 'gray' | 'black'; width: 'sm' | 'md' | 'lg' | 'full' } // fontSize 14–28
export interface ComicSettings { gap: boolean; quality: 'auto' | 'save'; bg: 'black' | 'gray' | 'white'; width: 'sm' | 'md' | 'lg'; mode: 'scroll' | 'page'; direction: 'ltr' | 'rtl' }
export interface ReaderSettings { text?: TextSettings; comic?: ComicSettings; updatedAt: string; textUpdatedAt?: string; comicUpdatedAt?: string } // updatedAt: ISO 8601, thời điểm sửa trên máy; textUpdatedAt/comicUpdatedAt (thêm 2026-12-19): giờ sửa của từng phần, khi gửi thiếu thì lấy updatedAt, khi trả updatedAt là giờ mới nhất của các phần
export interface Me { id: string; name: string; email: string; avatarUrl: string | null; role: Role; showAdult: boolean; readerSettings: ReaderSettings | null } // showAdult: "Hiện truyện 18+", mặc định false (thêm 2026-12-13); readerSettings: null khi chưa lưu lần nào (thêm 2026-12-13); avatarUrl (từ 2026-12-19): ảnh đại diện tự tải lên, không có thì ảnh Google, không có nữa thì null
// PATCH /me (thêm 2026-12-19): name 2–50 ký tự sau trim; avatarKey là khóa presign kind avatar, null gỡ ảnh. Trường không gửi giữ nguyên. author (thêm 2026-12-30): bút danh, tức tên tác giả mặc định, cho truyện tạo sau này, null gỡ; `Me` trả về không có trường này.
export interface ProfileInput { name?: string; avatarKey?: string | null; author?: StoryAuthor | null }
export interface BlockedUser { id: string; name: string; avatarUrl: string | null; blockedAt: string } // người mình đã chặn (thêm 2026-12-23)
export interface LibraryItem { story: StorySummary; readChapter: number | null; lastReadAt: string | null; newChapters: number }
export interface Notification { id: string; kind: 'new_chapter' | 'reply' | 'system'; text: string; href: string; read: boolean; createdAt: string }
export interface NotificationPage extends Paginated<Notification> { unreadCount: number } // unreadCount đếm mọi trang (thêm 2026-12-13)
// Thêm 2026-12-22. kinds: các loại đang nhận qua push và email; chuông trên site luôn hiện mọi loại.
export interface NotifySettings { kinds: Notification['kind'][]; emailDigest: boolean; emailVerified: boolean; emailAvailable: boolean; appPushAvailable: boolean } // emailAvailable (thêm 2026-12-26): máy chủ có cấu hình gửi thư; false hoặc không có thì giao diện ẩn dòng email. appPushAvailable (thêm 2026-12-26): máy chủ gửi được thông báo đẩy tới app; false hoặc không có thì app ẩn công tắc
export interface NotifySettingsInput { kinds?: Notification['kind'][]; emailDigest?: boolean } // trường không gửi giữ nguyên

export interface Quota { usedBytes: number; limitBytes: number }
export interface AuthorStory extends StorySummary { draftCount: number; moderation: Moderation; moderationNote: string | null } // moderation, moderationNote (lý do từ chối) thêm 2026-12-13
export interface AuthorDashboard { storyCount: number; publishedChapters: number; totalViews: number; image: Quota; audio: Quota; stories: AuthorStory[] }
export interface AuthorChapter { id: string; n: number; title: string; status: 'draft' | 'published' | 'scheduled'; updatedAt: string; publishedAt: string | null; scheduledAt: string | null; audio: ChapterAudio | null } // scheduled, scheduledAt (chỉ có khi đang hẹn) thêm 2026-12-13
export interface StoryInput { title: string; type: StoryType; translated: boolean; genres: string[]; status: StoryStatus; description: string; coverKey: string | null; adult?: boolean; tags?: string[]; author?: StoryAuthor } // author (thêm 2026-12-30) không gửi = giữ nguyên khi PATCH, tên mặc định của tài khoản khi tạo (chưa đặt thì tên hiển thị), lỗi độ dài ở trường `author`; genres 1–4; adult (thêm 2026-12-13) không gửi = giữ nguyên khi PATCH, false khi tạo; tags (thêm 2026-12-19) tối đa 10, mỗi tag 1–30 ký tự có chữ hoặc số, chuẩn hóa chữ thường, trùng slug gộp một; không gửi = giữ nguyên, [] = xóa hết
export interface ChapterInput { n: number; title: string; paragraphs?: string[]; pageKeys?: string[] } // text: paragraphs; comic: pageKeys theo thứ tự, tối đa 300 trang; gửi thân của loại kia → 400

export type UploadKind = 'cover' | 'page' | 'audio' | 'banner' | 'avatar'; // banner: thêm 2026-12-19, chỉ admin; avatar: thêm 2026-12-19, mọi người đã đăng nhập
export interface PresignRequest { kind: UploadKind; contentType: string; sizeBytes: number; storyId?: string }
export interface PresignResponse { uploadUrl: string; key: string; expiresAt: string }

export interface StorageUsage { r2: { imageBytes: number; audioBytes: number; backupBytes: number; limitBytes: number }; db: { usedBytes: number; limitBytes: number }; workerRequestsToday: { used: number; limit: number }; blocked: UploadKind[] } // backupBytes: bản sao lưu DB dưới backups/, tính vào tổng R2 và ngưỡng chặn, không tính hạn mức tác giả
export interface AdminOverview { users: number; stories: number; chapters: number; authors: number; storage: StorageUsage }
export interface AdminUser { id: string; name: string; email: string; role: Role; imageQuotaBytes: number | null; audioQuotaBytes: number | null; mutedUntil: string | null; bannedAt: string | null } // mutedUntil (thêm 2026-12-19): khóa bình luận còn hiệu lực tới lúc này; null khi không khóa hoặc đã hết hạn. bannedAt (thêm 2026-12-29): tài khoản bị khóa hẳn từ lúc này; null khi không khóa
export interface AuthorApplicationInput { penName: string; intro: string; sampleUrl?: string | null } // thêm 2026-12-13
export interface AuthorApplication { id: string; penName: string; intro: string; sampleUrl: string | null; status: Moderation; note: string | null; createdAt: string; decidedAt: string | null } // note: lý do từ chối (thêm 2026-12-13)
export interface AdminAuthorApplication extends AuthorApplication { user: { id: string; name: string; email: string } } // thêm 2026-12-13
export interface AdminStory extends StorySummary { moderation: Moderation; moderationNote: string | null; bannerUrl: string | null } // thêm 2026-12-13; bannerUrl thêm 2026-12-19
export type ReportKind = 'comment' | 'review' | 'chapter' | 'story' | 'user'; // thêm 2026-12-13; chapter (báo lỗi chương) thêm 2026-12-19; story (báo cáo truyện) và user (báo cáo người) thêm 2026-12-29
// Một dòng cho mỗi nội dung bị báo cáo: body cắt 200 ký tự, stars chỉ có ở review, reasons tối đa 3 lý do mới nhất (thêm 2026-12-13).
// kind chapter (thêm 2026-12-19): id là id chương, body "Chương n: tên", user là tác giả của truyện (bút danh), reasons là nhãn lý do kèm ": ghi chú" nếu có, chapterN có.
// kind story (thêm 2026-12-29): body là tên truyện, user là tác giả. kind user (thêm 2026-12-29): body và user là người bị báo cáo, story null; chỉ loại này có story null. reasons của cả hai như kind chapter.
export interface AdminReport { kind: ReportKind; id: string; body: string; stars: number | null; user: { id: string; name: string }; story: { slug: string; title: string } | null; reportCount: number; lastReportedAt: string; reasons: string[]; chapterN?: number }
// Báo lỗi chương (thêm 2026-12-19). typo: sai chính tả, missing: thiếu hoặc lặp nội dung, order: sai thứ tự chương, media: ảnh hoặc audio lỗi, other: khác.
export type ChapterReportReason = 'typo' | 'missing' | 'order' | 'media' | 'other';
export interface ChapterReportInput { reason: ChapterReportReason; note?: string | null } // note tối đa 500 ký tự sau trim, rỗng là không có
// Báo cáo truyện và báo cáo người (thêm 2026-12-29). note như ChapterReportInput. rating: truyện 18+ không gắn nhãn, profile: tên hoặc ảnh không phù hợp.
export type StoryReportReason = 'sexual' | 'rating' | 'violence' | 'illegal' | 'spam' | 'other';
export type UserReportReason = 'harass' | 'spam' | 'profile' | 'impersonate' | 'other';
export interface StoryReportInput { reason: StoryReportReason; note?: string | null }
export interface UserReportInput { reason: UserReportReason; note?: string | null }
export interface AuthProviders { google: boolean; apple: boolean } // thêm 2026-12-29
// Báo lỗi đang mở của một chương, cho chủ truyện; không kèm người báo. items mới nhất trước.
export interface AuthorChapterReport { chapterId: string; n: number; title: string; reportCount: number; lastReportedAt: string; items: { reason: ChapterReportReason; note: string | null; createdAt: string }[] }
export type ClaimStatus = 'open' | 'removed' | 'dismissed'; // thêm 2026-12-13
// họ tên 2–100, email, mô tả 10–2000 ký tự (sau trim), evidenceUrl http(s) tối đa 500, rỗng là không có; confirm phải true (thêm 2026-12-13)
export interface CopyrightClaimInput { name: string; email: string; description: string; evidenceUrl?: string | null; confirm: boolean }
export interface CopyrightClaim { id: string; status: ClaimStatus; createdAt: string } // thêm 2026-12-13
export interface AdminCopyrightClaim extends CopyrightClaim { story: { id: string; slug: string; title: string }; userId: string | null; name: string; email: string; description: string; evidenceUrl: string | null; decidedAt: string | null } // thêm 2026-12-13
export interface DuplicateCandidate { story: StorySummary; uploader: string; duplicateOf: StorySummary }

export interface ApiError { error: { code: string; message: string; fields?: Record<string, string> } }
```

## 4. Endpoint

### 4.1. Công khai

Truyện chưa được duyệt (`moderation` khác `approved`, thêm 2026-12-13) không có trong danh sách nào ở đây (`/home`, `/stories`, `/stories/{slug}/related`, `/authors`), và mọi đường dẫn `/stories/{slug}…` của nó trả 404 như truyện không tồn tại, trừ khi người gọi là chủ truyện hoặc admin.

Truyện 18+ (`adult: true`, thêm 2026-12-13) không có trong `/home` (mọi mục trừ "Đọc tiếp", kể cả bình luận gần đây), `/stories` và `/stories/{slug}/related` khi người gọi là khách hoặc chưa bật `Me.showAdult`. `/stories/{slug}…` của truyện 18+ vẫn trả dữ liệu như thường: màn chắn là việc của client (web chắn ở trang truyện, đọc, nghe). Tủ truyện (`/me/library`) không lọc.

Chặn người dùng (thêm 2026-12-23, spec app di động 6.10): với người gọi đã đăng nhập, `/home` (`recentComments`), `/stories/{slug}/comments` và `/stories/{slug}/reviews` bỏ bình luận, trả lời, đánh giá của người họ đã chặn (bình luận gốc bị ẩn thì ẩn cả nhánh trả lời). Lọc trước khi phân trang, nên `total`, `hasMore` và `Chapter.commentCount` khớp với danh sách họ thấy. `commentCount`, `rating`, `ratingCount` của truyện không đổi. Phản hồi vì vậy phụ thuộc người gọi: không lưu cache dùng chung.

| Method | Đường dẫn | Quyền | Trả về | FE |
|---|---|---|---|---|
| GET | `/home` | guest | `HomeFeed` | Chỉ hàm |
| GET | `/stories` | guest | `Paginated<StorySummary>`; query theo `StoryQuery`, `genres` là chuỗi cách nhau bằng dấu phẩy. `sort=views&period=day|week|month`: xếp theo lượt đọc trong khoảng, bằng nhau thì theo `views`; truyện 0 lượt trong khoảng vẫn có, xếp sau; mỗi item có `periodViews`. `period` sai giá trị → 400 (thêm 2026-12-13) | Có (cuộn tải thêm) |
| GET | `/stories/{slug}` | guest | `StoryDetail` (`viewer` có khi đã đăng nhập) | Chỉ hàm |
| GET | `/stories/{slug}/related` | guest | `StorySummary[]` tối đa 10, cùng tác giả trước rồi cùng thể loại | Chỉ hàm |
| GET | `/stories/{slug}/chapters` | guest | `Paginated<ChapterListItem>`; query `q` (số hoặc tên, không dấu), `sort=asc|desc` (mặc định asc), `page`, `pageSize` (mặc định 50) | Có |
| GET | `/stories/{slug}/chapters/{n}` | guest | `Chapter`; chương VIP chưa mở khóa trả 403 `FORBIDDEN` (P2) | Có (nối chương khi cuộn) |
| GET | `/stories/{slug}/chapters/{n}/audio` | guest | `ChapterAudioWithNav` = `ChapterAudio` + `title`, `prevN`, `nextN` (chương trước/sau có audio; thêm 2026-12-20, client mặc định `''`, `null`, `null` khi thiếu); 404 nếu chương không có audio | Chỉ hàm |
| GET | `/genres` | guest | `Genre[]` | Chỉ hàm |
| GET | `/authors?q=` | guest | `AuthorRef[]` tối đa 10, gợi ý ô Tác giả | Có |
| GET | `/auth-providers` | guest | `AuthProviders`: máy chủ nhận đăng nhập bằng `idToken` của bên nào; thiếu khóa thì `false` và app không hiện nút (thêm 2026-12-29) | Không (app) |
| GET | `/tags?q=` | guest | `Tag[]` tối đa 10: tag đang có truyện dùng mà slug chứa slug của `q`, nhiều truyện dùng trước; `q` rỗng → `[]` (thêm 2026-12-19) | Có |
| GET | `/stories/{slug}/comments` | guest | `CommentPage`; query `chapter`, `sort=new|top`, `page`. `commentCount` (thêm 2026-12-25) đếm cả trả lời của danh sách đang xin (một chương hoặc cả truyện), bớt phần người gọi đã chặn, là số ở đầu trang bình luận của web; `total` chỉ đếm bình luận gốc | Có |
| GET | `/stories/{slug}/reviews` | guest | `Paginated<Review>`, `updatedAt` mới trước, 20 mỗi trang; query `page` (thêm 2026-12-13) | Có |

Tìm kiếm `q` không phân biệt dấu và hoa thường (`kiem tam` khớp "Kiếm Tâm"), khớp tên truyện và tên tác giả.

`sort=rating`: truyện có từ 3 review xếp trước, trong nhóm theo `rating` giảm dần rồi `views`; truyện dưới 3 review xếp sau, cùng thứ tự (từ 2026-12-13).

### 4.2. Người dùng đã đăng nhập

| Method | Đường dẫn | Quyền | Body / trả về | FE |
|---|---|---|---|---|
| GET | `/me` | reader | `Me` | Có |
| PATCH | `/me` | reader | body `ProfileInput` → `Me`. Tên sai độ dài → 400 `fields.name`; `avatarKey` phải là ảnh `avatar` vừa tải lên, vuông 256×256, khác → 400 `fields.avatarKey`. Ảnh cũ được giải phóng khi đổi hoặc gỡ. Đổi tên không đổi bút danh trên truyện (thêm 2026-12-19) | Có |
| DELETE | `/me` | reader | Tự xóa tài khoản, không khôi phục được: body `{ confirmEmail: string; appleCode?: string }` → 204; mọi phiên mất ngay, gọi lần hai → 401. `confirmEmail` so sau trim, không kể hoa thường; khác email tài khoản → 400 `fields.confirmEmail`. Admin → 409 `CONFLICT`. Xóa cả truyện của mình; khiếu nại bản quyền đã gửi được giữ với `userId` null. 429 khi quá 5 lần mỗi giờ (thêm 2026-12-23). `appleCode` (thêm 2026-12-29, không bắt buộc, tối đa 1024 ký tự): `authorizationCode` mà app vừa xin của Apple; máy chủ dùng nó để gỡ liên kết ở phía Apple sau khi đã xóa. Mã sai, hết hạn hoặc Apple không trả lời thì vẫn 204, chậm thêm tối đa 5 giây | Có |
| GET | `/me/delete-preview` | reader | `{ stories: number }`: số truyện sẽ bị xóa cùng tài khoản (thêm 2026-12-23) | Chỉ hàm |
| PUT | `/me/settings` | reader | body `{ showAdult: boolean }` (bắt buộc, sai → 400) → `{ showAdult: boolean }`. Lưu theo tài khoản; giao diện hỏi "Tôi đã đủ 18 tuổi" trước khi bật. Tách khỏi cài đặt đọc (thêm 2026-12-13) | Có |
| PUT | `/me/reader-settings` | reader | body `ReaderSettings` → `ReaderSettings` đang lưu. Bản sửa sau cùng thắng, so riêng từng phần `text`, `comic` (từ 2026-12-19; trước đó so cả bản): giờ sửa của phần gửi lên (`textUpdatedAt`/`comicUpdatedAt`, thiếu thì `updatedAt`) cũ hơn giờ phần đó đang lưu thì phần đó không ghi; luôn trả bản đang lưu; `updatedAt` ở tương lai được lưu thành giờ server. Thiếu `text` hoặc `comic` thì giữ phần đang lưu. Giá trị lạ trong `text`/`comic` về mặc định; thiếu hoặc sai `updatedAt` (ISO 8601) → 400. Không giới hạn tốc độ riêng, như `/me/progress`. Tách khỏi `/me/settings` (thêm 2026-12-13) | Có |
| GET | `/me/library?tab=reading|following` | reader | `LibraryItem[]`; reading xếp theo `lastReadAt` mới trước, following theo `story.updatedAt` mới trước | Chỉ hàm |
| PUT | `/me/follows/{slug}` | reader | → `{ following: true }` | Có |
| DELETE | `/me/follows/{slug}` | reader | → `{ following: false }` | Có |
| PUT | `/me/progress/{slug}` | reader | body `{ mode: ReadMode, n: number, positionSec?: number, offset?: number, page?: number }` → 204. Chỉ ghi khi `n` lớn hơn hoặc bằng giá trị cũ, trừ khi body có `force: true`. `offset` (0–1, làm tròn 2 chữ số) và `page` (nguyên ≥ 1) chỉ dùng với `mode: 'read'`: chỗ đang đọc trong chương `n`, ghi cùng `n` (không gửi là null, tức đầu chương), đọc ra ở `StoryDetail.viewer.readOffset`/`readPage`; ngoài phạm vi → 400 `fields.offset`/`fields.page` (thêm 2026-12-19) | Có |
| POST | `/stories/{slug}/comments` | reader | body `{ body: string (1–2000 ký tự), chapterN?: number, parentId?: string }` → `Comment` 201. Người đang bị khóa bình luận → 403 `FORBIDDEN` `Bạn tạm thời không bình luận được tới {giờ}` (thêm 2026-12-13) | Có |
| PUT / DELETE | `/comments/{id}/like` | reader | → `{ likes: number, likedByViewer: boolean }` | Có |
| POST | `/comments/{id}/report` | reader | body `{ reason: string }` → 204 | Có |
| POST | `/stories/{slug}/chapters/{n}/reports` | reader | body `ChapterReportInput` → 204. Chỉ chương đã đăng (khác → 404). Mỗi người một báo cáo đang mở cho mỗi chương: báo lại khi chưa đóng → 409 `CONFLICT`. Chủ truyện nhận tối đa một thông báo `system` mỗi chương mỗi ngày (giờ Việt Nam), trỏ tới `/tac-gia/truyen/{id}?baoloi={chapterId}`; chủ truyện tự báo thì không có thông báo. 429 khi quá 10 lần/giờ (thêm 2026-12-19) | Có |
| PUT | `/me/reviews/{slug}` | reader | body `{ stars: number (nguyên 1–5), body?: string (tối đa 2000 ký tự sau trim) }` → `Review`. Tạo hoặc sửa review của mình. Chống spam như bình luận (xem 5; nhận xét của chính truyện này không tính là trùng, thêm 2026-12-19). 403 `FORBIDDEN` khi là tác giả của truyện hoặc chưa đọc/nghe chương nào (thông báo khác nhau); 400 `VALIDATION_ERROR` với `fields.stars` / `fields.body`; 429 khi quá 5 lần/phút; người đang bị khóa bình luận → 403 như khi gửi bình luận (thêm 2026-12-13) | Có |
| DELETE | `/me/reviews/{slug}` | reader | → 204, kể cả khi chưa có review (thêm 2026-12-13) | Có |
| POST | `/reviews/{id}/report` | reader | body `{ reason: string }` → 204, như báo cáo bình luận (thêm 2026-12-13) | Có |
| POST | `/stories/{slug}/report` | reader | body `StoryReportInput` → 204; báo lần nữa cũng 204 và không đổi gì. Truyện không mở được → 404; truyện của mình, hoặc truyện 18+ khi chưa bật hiện 18+ → 403; 429 khi quá 10 báo cáo mỗi giờ, tính chung bình luận, đánh giá, truyện và người (thêm 2026-12-29) | Có |
| POST | `/users/{id}/report` | reader | body `UserReportInput` → 204; báo lần nữa cũng 204 và không đổi gì. Không có người dùng → 404; chính mình → 403; 429 như trên (thêm 2026-12-29) | Có |
| POST | `/stories/{slug}/copyright-claims` | reader | body `CopyrightClaimInput` → `CopyrightClaim` 201 (`open`). Sai → 400 với `fields.name` / `fields.email` / `fields.description` / `fields.evidenceUrl` / `fields.confirm`; truyện không mở được → 404; 429 khi quá 5 lần/phút (thêm 2026-12-13) | Có |
| GET | `/me/blocks` | reader | `BlockedUser[]` người mình đã chặn, mới trước, tối đa 500 (thêm 2026-12-23) | Không |
| PUT | `/me/blocks/{userId}` | reader | → 204, gọi lại vẫn 204 và giữ `blockedAt` cũ. Tự chặn mình → 400 `VALIDATION_ERROR`; không có người này → 404 `NOT_FOUND`; đã chặn 500 người → 409 `CONFLICT`; 429 khi quá 30 lần/phút (tính chung với DELETE). Người bị chặn không được báo; trả lời của họ không tạo thông báo cho người chặn (thêm 2026-12-23) | Không |
| DELETE | `/me/blocks/{userId}` | reader | Bỏ chặn → 204, kể cả khi chưa chặn (thêm 2026-12-23) | Không |
| GET | `/me/notifications` | reader | `NotificationPage` (P1; trường `unreadCount` thêm 2026-12-13) | Chỉ hàm |
| PUT | `/me/notifications/{id}/read` | reader | → 204, gọi lại vẫn 204. Id không có hoặc của người khác → 404 `NOT_FOUND` (thêm 2026-12-13) | Có |
| PUT | `/me/notifications/read` | reader | Đánh dấu mọi thông báo của người đang đăng nhập đã đọc → 204 (thêm 2026-12-13) | Có |
| GET | `/me/notify-settings` | reader | `NotifySettings` (thêm 2026-12-22; trường `emailAvailable` và `appPushAvailable` thêm 2026-12-26) | Có |
| PUT | `/me/notify-settings` | reader | body `NotifySettingsInput` → `NotifySettings`. Bật `emailDigest` khi email chưa xác minh → 409 `EMAIL_UNVERIFIED` (thêm 2026-12-22) | Có |
| PUT | `/me/push` | reader | body `{ endpoint, keys: { p256dh, auth } }` của Web Push → 204; gắn với phiên hiện tại, mỗi người giữ 10 thiết bị mới nhất. `endpoint` phải thuộc Google, Mozilla, Apple hoặc Microsoft → khác thì 400; 429 khi quá 60 lần/giờ (thêm 2026-12-22) | Có |
| DELETE | `/me/push` | reader | body `{ endpoint }` → 204, kể cả khi không có (thêm 2026-12-22) | Có |
| PUT | `/me/push-devices` | reader | Điện thoại của app. Body `{ token, platform: 'android' \| 'ios' }` → 204; `token` là Expo push token (`ExponentPushToken[…]`), gắn với phiên hiện tại, đăng ký lại thì chuyển sang người và phiên mới, mỗi người giữ 10 máy mới nhất (không tính trình duyệt). Sai dạng → 400; 429 khi quá 60 lần/giờ, tính chung với `PUT /me/push`. Thông báo tới app có `data: { id, href }`; `href` là `/thong-bao` khi không được lộ tên truyện (18+) (thêm 2026-12-26) | Không |
| DELETE | `/me/push-devices` | reader | body `{ token }` → 204, kể cả khi không có hoặc máy đang gắn với người khác (thêm 2026-12-26) | Không |
| POST | `/email/unsubscribe?u=…&t=…` | khách | Tắt email tóm tắt bằng chữ ký trong link của email, body bỏ qua → 204, gọi lại vẫn 204. Chữ ký sai → 400 (thêm 2026-12-22) | Có |
| GET | `/me/author-application` | reader | `AuthorApplication` gần nhất của mình, hoặc `null` (thêm 2026-12-13) | Có |
| POST | `/me/author-application` | reader | body `AuthorApplicationInput` → `AuthorApplication` 201 (`pending`). Bút danh 2–50, giới thiệu 10–1000 ký tự sau trim, `sampleUrl` rỗng là không có, khác thì phải là URL `http`/`https` tối đa 500 ký tự; sai → 400 với `fields.penName` / `fields.intro` / `fields.sampleUrl`. 409 `CONFLICT` khi đã là tác giả hoặc admin (theo phiên), khi có đơn đang chờ, khi đơn gần nhất bị từ chối chưa đủ 7 ngày. 429 khi quá 5 lần/phút (thêm 2026-12-13) | Có |

### 4.3. Tác giả

Chỉ chủ truyện (hoặc admin) sửa được truyện đó; sai chủ → 403.

| Method | Đường dẫn | Body / trả về | FE |
|---|---|---|---|
| GET | `/author/dashboard` | `AuthorDashboard` | Chỉ hàm |
| GET | `/author/same-title?title=&type=text\|comic` | `StorySummary[]` tối đa 5, cũ trước: truyện trùng cả tên (không phân biệt dấu, hoa thường) và cùng loại mà người gọi được xem. Chỉ để cảnh báo trước khi tạo (thêm 2026-12-30) | Có |
| POST | `/author/stories` | `StoryInput` → `StoryDetail` 201. Truyện mới ở trạng thái `pending` (admin tạo thì `approved`) và chỉ hiện công khai sau khi admin duyệt (thêm 2026-12-13) | Có |
| GET / PATCH | `/author/stories/{id}` | `StoryInput` (PATCH nhận một phần) → `StoryDetail`. Chủ truyện PATCH truyện `rejected` thì truyện quay về `pending` (thêm 2026-12-13). Admin dùng PATCH này với `{ adult }` để gắn nhãn 18+ ở bảng duyệt (thêm 2026-12-13). Đổi `type` khi truyện đã có chương (kể cả nháp) → 400 `fields.type` (thêm 2026-12-19) | Có |
| GET | `/author/stories/{id}/chapters?status=draft|published|scheduled&page=` | `Paginated<AuthorChapter>`; chương chưa đăng (nháp, hẹn giờ) trước, rồi số chương giảm dần (`scheduled` thêm 2026-12-13) | Chỉ hàm |
| POST | `/author/stories/{id}/chapters` | `ChapterInput` → `AuthorChapter` 201 (trạng thái `draft`); trùng `n` → 409 | Có |
| GET / PATCH | `/author/chapters/{chapterId}` | `ChapterInput` → `AuthorChapter` | Có |
| POST | `/author/chapters/{chapterId}/publish` | → `AuthorChapter` (`published`); chương đang hẹn cũng đăng ngay được | Có |
| POST | `/author/chapters/{chapterId}/schedule` | body `{ at }` (ISO 8601 có múi giờ) → `AuthorChapter` (`scheduled`); gọi lại để đổi giờ. Giờ không đọc được, sớm hơn hiện tại + 5 phút hoặc xa hơn 90 ngày → 400 `fields.at`; chương đã đăng → 409 (thêm 2026-12-13) | Có |
| DELETE | `/author/chapters/{chapterId}/schedule` | → `AuthorChapter` (`draft`); chương nháp trả nguyên trạng; chương đã đăng (kể cả vừa tự đăng) → 409 (thêm 2026-12-13) | Có |
| PUT | `/author/chapters/{chapterId}/audio` | body `{ key, durationSec, sizeBytes }` → `ChapterAudio`; chỉ chương của truyện chữ | Có |
| DELETE | `/author/chapters/{chapterId}/audio` | → 204, trả lại dung lượng vào hạn mức | Có |
| DELETE | `/author/stories/{id}` | → 204; xóa hẳn truyện, chương, bình luận, review, tag gắn và giải phóng tệp. Giao diện bắt gõ đúng tên truyện trước khi gọi (thêm 2026-12-19) | Có |
| DELETE | `/author/chapters/{chapterId}` | → 204; xóa chương (mọi trạng thái), tính lại `chapterCount` và `hasAudio` của truyện, xóa thông báo `new_chapter` của chương đó, giải phóng ảnh và audio (thêm 2026-12-19) | Có |
| GET | `/author/stories/{id}/chapter-reports` | `AuthorChapterReport[]`: chương có báo lỗi đang mở, báo gần nhất mới trước rồi số chương (thêm 2026-12-19) | Chỉ hàm |
| POST | `/author/chapters/{chapterId}/reports/close` | → 204; "Đã sửa": đóng (xóa) mọi báo lỗi đang mở của chương. Không còn báo lỗi nào → 409 (thêm 2026-12-19) | Có |
| POST | `/uploads/presign` | `PresignRequest` → `PresignResponse` | Có (trả URL giả) |

Quy tắc upload (backend kiểm, giao diện kiểm trước để báo sớm):
- `cover`: `image/webp`, tối đa 2MB. `page`: `image/webp`, tối đa 1MB/ảnh. `audio`: `audio/mpeg`, tối đa 30MB.
- `banner` (thêm 2026-12-19): `image/webp`, tối đa 1MB, chỉ admin (khác → 403), bắt buộc `storyId` (thiếu → 400); tính vào hạn mức ảnh của chủ truyện. Giao diện cắt giữa về 3:1, rộng tối đa 1500px; server đo ảnh khi gắn và từ chối tỉ lệ lệch quá 2% khỏi 3:1.
- `avatar` (thêm 2026-12-19): `image/webp`, tối đa 100KB, mọi người đã đăng nhập, bỏ qua `storyId`; không tính vào hạn mức tác giả (vẫn tính vào tổng R2 của hệ thống). Giao diện cắt giữa thành ảnh vuông 256×256; server đo ảnh khi gắn.
- Vượt hạn mức của tác giả (ảnh hoặc audio tính riêng) → 413 `QUOTA_EXCEEDED`. Hệ thống đã chặn loại đó → 503 `UPLOAD_BLOCKED`.
- Giao diện chuyển ảnh sang WebP và audio sang MP3 64kbps mono trên trình duyệt trước khi xin presign; `sizeBytes` là cỡ sau khi nén.

### 4.4. Quản trị

| Method | Đường dẫn | Quyền | Body / trả về | FE |
|---|---|---|---|---|
| GET | `/admin/overview` | admin | `AdminOverview` | Chỉ hàm |
| GET | `/admin/users?q=&role=&page=` | mod (2026-12-19; trước là admin) | `Paginated<AdminUser>` | Chỉ hàm |
| PATCH | `/admin/users/{id}` | admin | body `{ role?, imageQuotaBytes?, audioQuotaBytes? }` → `AdminUser` | Có |
| GET | `/admin/duplicates` | mod | `DuplicateCandidate[]` | Chỉ hàm |
| POST | `/admin/stories/{id}/merge` | admin | Đã gỡ 2026-12-30: không còn gộp truyện; app chưa bao giờ gọi | Không |
| DELETE | `/admin/stories/{id}` | admin | → 204 | Có |
| GET | `/admin/author-applications?status=pending|approved|rejected&page=&pageSize=` | admin | `Paginated<AdminAuthorApplication>`, cũ trước; mặc định `pending` (thêm 2026-12-13) | Chỉ hàm |
| POST | `/admin/author-applications/{id}/approve` | admin | → 204; người gửi thành `author` (tên hiển thị không đổi; `penName` thành bút danh ở hồ sơ nếu chưa có, thêm 2026-12-30) và nhận thông báo `system`. Đơn không còn `pending` → 409 (thêm 2026-12-13) | Có |
| POST | `/admin/author-applications/{id}/reject` | admin | body `{ note: string }` (1–500 ký tự sau trim) → 204; người gửi nhận thông báo `system` kèm lý do, gửi lại được sau 7 ngày. Không còn `pending` → 409 (thêm 2026-12-13) | Có |
| GET | `/admin/stories?moderation=pending|approved|rejected&page=&pageSize=` | mod (2026-12-19; trước là admin) | `Paginated<AdminStory>`, cũ trước; mặc định `pending`, `pageSize` mặc định 20, tối đa 50 (thêm 2026-12-13) | Chỉ hàm |
| POST | `/admin/stories/{id}/approve` | mod (2026-12-19; trước là admin) | → 204; chủ truyện nhận thông báo `system`. Truyện không còn `pending` → 409 `CONFLICT` (thêm 2026-12-13) | Có |
| POST | `/admin/stories/{id}/reject` | mod (2026-12-19; trước là admin) | body `{ note: string }` (1–500 ký tự sau trim, sai → 400 `fields.note`) → 204; chủ truyện nhận thông báo `system` kèm lý do. Không còn `pending` → 409 (thêm 2026-12-13) | Có |
| GET | `/admin/reports?page=&pageSize=&kinds=` | mod (2026-12-19; trước là admin) | `Paginated<AdminReport>`: nội dung có lượt báo cáo nhiều trước, rồi báo cáo gần nhất mới trước (thêm 2026-12-13). `kinds` (thêm 2026-12-19, không bắt buộc): danh sách `ReportKind` cách nhau dấu phẩy, ví dụ `comment,review,chapter`; giá trị lạ → 400. Không gửi `kinds` thì chỉ có `comment` và `review` như trước, để app cũ không gặp `kind` lạ; chương bị báo lỗi (`kind: 'chapter'`) chỉ có khi `kinds` chứa `chapter` (trang /quan-tri xin mọi loại). `story` và `user` (thêm 2026-12-29) cũng chỉ có khi `kinds` chứa chúng. `total` chỉ đếm các loại được lọc | Chỉ hàm |
| POST | `/admin/reports/{kind}/{id}/hide` | mod (2026-12-19; trước là admin) | `kind` = `comment|review|story|user`; body `{ mute?: boolean }` (gửi `{}` khi không khóa) → 204. Xóa hẳn nội dung (bình luận gốc kéo theo trả lời) và các báo cáo của nó; `commentCount`, `rating`, `ratingCount` của truyện tính lại. `mute: true` khóa người viết gửi bình luận và review 7 ngày (khóa dài hơn đang có thì giữ). Nội dung không có hoặc `kind` lạ → 404; không còn báo cáo nào → 409 `CONFLICT` (thêm 2026-12-13). `mute` chỉ có nghĩa với `comment` và `review`. `story` (thêm 2026-12-29): chỉ admin, mod → 403; gỡ truyện (`rejected` với lý do `Gỡ do vi phạm quy định nội dung`), đóng các báo cáo về truyện, chủ truyện nhận thông báo `system` không nói có người báo cáo. `user` (thêm 2026-12-29): luôn khóa người đó 7 ngày, bất kể `mute`, và đóng các báo cáo về họ | Có |
| GET | `/admin/copyright-claims?status=open|removed|dismissed&page=&pageSize=` | admin | `Paginated<AdminCopyrightClaim>`, cũ trước; mặc định `open` (thêm 2026-12-13) | Chỉ hàm |
| POST | `/admin/copyright-claims/{id}/remove` | admin | → 204; truyện thành `rejected` với lý do `Gỡ do khiếu nại bản quyền` (biến mất khỏi site như truyện bị từ chối), mọi khiếu nại mở khác của truyện cũng thành `removed`, chủ truyện nhận thông báo `system`. Khiếu nại không còn `open` → 409 (thêm 2026-12-13) | Có |
| POST | `/admin/copyright-claims/{id}/dismiss` | admin | → 204; truyện giữ nguyên. Không còn `open` → 409 (thêm 2026-12-13) | Có |
| POST | `/admin/reports/{kind}/{id}/dismiss` | mod (2026-12-19; trước là admin) | → 204; xóa các báo cáo, nội dung giữ nguyên. `kind` = `chapter` (thêm 2026-12-19): đóng báo lỗi của chương như nút "Đã sửa" của tác giả; `hide` với `chapter` → 400. Không còn báo cáo → 409, không có nội dung → 404 (thêm 2026-12-13) | Có |
| DELETE | `/admin/users/{id}/mute` | mod | → 204; gỡ khóa bình luận và review. Người dùng không tồn tại → 404 (thêm 2026-12-19) | Có |
| PUT | `/admin/users/{id}/ban` | admin | → 204; khóa tài khoản tới khi mở lại: mất mọi phiên và đăng ký thông báo đẩy, không đăng nhập được, không nhận email tóm tắt; các báo cáo đang mở về người đó được đóng. Nội dung đã đăng giữ nguyên, chương hẹn giờ ngừng tự đăng (mục 5). Khóa lại → 204, giữ mốc cũ. Chính mình → 403; đang là admin → 409 `CONFLICT` "Hãy hạ vai trò quản trị viên trước khi khóa"; không có người dùng → 404 (thêm 2026-12-29) | Có |
| DELETE | `/admin/users/{id}/ban` | admin | → 204, cả khi không bị khóa; người dùng không tồn tại → 404 (thêm 2026-12-29) | Có |
| PATCH | `/admin/stories/{id}` | admin | body `{ editorPick?: boolean; bannerKey?: string \| null }` → `AdminStory`. `bannerKey` là khóa `banner` vừa tải lên; `null` gỡ banner và giải phóng tệp cũ. Ảnh không đúng 3:1 (lệch quá 2%) → 400 `fields.bannerKey`. Không có truyện → 404 (thêm 2026-12-19) | Có |
| POST | `/admin/stories/{id}/restore` | admin | → 204; chỉ truyện bị gỡ (`rejected` với lý do `Gỡ do khiếu nại bản quyền`, hoặc `Gỡ do vi phạm quy định nội dung` từ 2026-12-29): thành `approved`, xóa lý do, chủ truyện nhận thông báo `system`. Truyện khác trạng thái đó → 409 `CONFLICT`; không có truyện → 404 (thêm 2026-12-19) | Có |
| POST | `/admin/genres` | admin | body `{ name }` (2–40 ký tự sau trim) → `Genre` 201; slug sinh từ tên lúc tạo và không đổi về sau. Tên sai độ dài hoặc không có chữ/số → 400 `fields.name`; slug hay tên đã có → 409 (thêm 2026-12-19) | Có |
| PUT | `/admin/genres` | admin | body `{ slugs: string[] }` → 204; thứ tự mới của mọi thể loại. Không đúng là hoán vị các slug hiện có → 409 (thêm 2026-12-19) | Có |
| PATCH | `/admin/genres/{slug}` | admin | body `{ name }` → `Genre`; đổi tên, giữ slug, kiểm tên như khi tạo. Không có → 404 (thêm 2026-12-19) | Có |
| DELETE | `/admin/genres/{slug}` | admin | → 204; còn truyện (mọi trạng thái duyệt) dùng thể loại → 409 `Thể loại đang có {n} truyện`; không có → 404 (thêm 2026-12-19) | Có |

## 5. Ghi chú cho backend

- `views`, `followers`, `commentCount` có thể là số đếm lưu sẵn, cập nhật trễ vài phút.
- `hasAudio` của truyện = có ít nhất một chương đã đăng có audio.
- `coverUrl`, `pages[].url`, `ChapterAudio.url` trỏ tới Worker trên `*.workers.dev`; Worker phải hỗ trợ `Range` cho audio.
- Mọi route có ghi phải giới hạn tốc độ (P1) và kiểm quyền ở server, không tin giao diện.
- Chống cào (2026-12-19): nội dung chương (`GET /stories/{slug}/chapters/{n}`, `.../audio`, cùng trang đọc và trang nghe) giới hạn theo người đọc, khách tính theo IP: 60 chương mỗi phút, 600 mỗi giờ; vượt → 429 `RATE_LIMITED` "Bạn đọc quá nhanh, thử lại sau ít phút". Một chương đã trả cho cùng người trong cửa sổ 10 phút không tính lại (prefetch chương sau rồi mở, tải lại, đọc rồi nghe). Khách (không có cookie phiên) gọi `GET /api/v1/*`: 120 mỗi phút mỗi IP (`x-forwarded-for`, rồi `x-real-ip`). App nên lùi lại khi nhận 429, không thử lại ngay.
- Chống spam (2026-12-19): `POST /stories/{slug}/comments` và `PUT /me/reviews/{slug}` (nhận xét khác rỗng) → 400 `VALIDATION_ERROR` với `fields.body` khi có quá 2 đường link (`http://`, `https://`, `www.`), hoặc trùng nguyên văn (sau trim) một bình luận của chính người đó trong 10 phút hay một nhận xét người đó sửa trong 10 phút ở truyện khác. `message` là lý do, hiện thẳng cho người dùng.
- Chương hẹn giờ (2026-12-13): không có tác vụ chạy dày. Lượt đọc truyện công khai đầu tiên sau giờ hẹn (trang chủ, Khám phá, trang truyện, chương, `/stories*`) đăng chương, tối đa một lần kiểm mỗi 60 giây mỗi tiến trình; `cron/cleanup` hằng ngày kiểm thêm một lượt. Chương tự đăng có `publishedAt` = giờ hẹn, cập nhật `chapterCount`, `updatedAt` của truyện (không lùi) và báo người theo dõi như bấm đăng (truyện chưa duyệt không báo). Chủ truyện đang bị khóa thì chương ở lại trạng thái hẹn giờ, không đăng và không báo ai; sau khi mở khóa, lượt kiểm kế tiếp đăng các chương đã quá giờ, `publishedAt` vẫn là giờ hẹn (thêm 2026-12-29). Endpoint công khai chỉ thấy chương `published`.
