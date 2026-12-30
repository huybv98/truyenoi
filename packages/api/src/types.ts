export type StoryType = 'text' | 'comic';
export type StoryStatus = 'ongoing' | 'completed';
export type Role = 'reader' | 'author' | 'mod' | 'admin';
export type SortKey = 'updated' | 'newest' | 'views' | 'rating';
export type Period = 'day' | 'week' | 'month'; // hôm nay, 7 ngày, 30 ngày gần nhất (giờ Việt Nam, tính cả hôm nay)
export type ReadMode = 'read' | 'listen';
export type Moderation = 'pending' | 'approved' | 'rejected'; // truyện tác giả tạo chờ admin duyệt mới hiện công khai

export interface Paginated<T> { items: T[]; page: number; pageSize: number; total: number; hasMore: boolean }

export interface Genre { slug: string; name: string }
export interface Tag { slug: string; name: string } // tag tự do của tác giả: name chữ thường, slug không dấu (thêm 2026-12-19)
export interface AuthorRef { id: string; name: string }
// Tên tác giả như người đăng nhập (thêm 2026-12-30): nhóm thì name không có chữ "Nhóm", người đọc thấy "Nhóm " + name; name 2–50 ký tự
export interface StoryAuthor { kind: 'person' | 'group'; name: string }

export interface StorySummary {
  id: string; slug: string; title: string; type: StoryType; status: StoryStatus;
  coverUrl: string; author: AuthorRef; genres: Genre[];
  chapterCount: number; views: number; followers: number;
  rating: number; ratingCount: number; // rating = trung bình các review, 0 khi ratingCount = 0
  hasAudio: boolean; translated: boolean; editorPick: boolean;
  adult: boolean;             // nội dung 18+: chỉ có trong danh sách khi người xem bật showAdult
  summary: string;            // giới thiệu ngắn, giao diện tự cắt dòng
  periodViews?: number;       // lượt đọc trong khoảng `period`; chỉ có khi danh sách xếp theo views và có period
  createdAt: string; updatedAt: string; // updatedAt = lúc đăng chương mới nhất
}

export interface StoryDetail extends StorySummary {
  description: string;        // giới thiệu đầy đủ
  bannerUrl: string | null;   // ảnh carousel trang chủ
  commentCount: number;
  latestChapters: ChapterListItem[]; // 5 chương mới nhất, mới trước
  firstAudioN: number | null; // chương đã đăng có audio đầu tiên, null khi không có
  tags: Tag[];                // tag tự do theo thứ tự tác giả nhập (thêm 2026-12-19)
  viewer: {
    following: boolean; readChapter: number | null; listenChapter: number | null; listenPositionSec: number | null
    readOffset: number | null; readPage: number | null // chỗ đang đọc trong readChapter: tỉ lệ 0–1 hoặc số trang (truyện tranh lật trang) (thêm 2026-12-19)
    review: Review | null; canReview: boolean // canReview: false khi là tác giả hoặc chưa đọc/nghe chương nào
    isOwner: boolean // người xem là chủ truyện (tác giả không tự chấm điểm)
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
// GET /stories/{slug}/chapters/{n}/audio (thêm 2026-12-20): tên chương và chương trước/sau có audio, để trình phát tự sang chương
export interface ChapterAudioWithNav extends ChapterAudio { title: string; prevN: number | null; nextN: number | null }

export interface Comment {
  id: string; user: { id: string; name: string; avatarUrl: string | null };
  body: string; chapterN: number | null; likes: number; likedByViewer: boolean;
  createdAt: string; replies: Comment[]; // trả lời chỉ 1 cấp
}
// GET /stories/{slug}/comments. commentCount (thêm 2026-12-25): số cạnh danh sách, tính cả trả lời, bớt phần người gọi đã chặn; total chỉ đếm bình luận gốc. Máy chủ cũ không gửi.
export interface CommentPage extends Paginated<Comment> { commentCount?: number }
export interface Review { id: string; user: { id: string; name: string; avatarUrl: string | null }; stars: number; body: string; createdAt: string; updatedAt: string } // stars 1–5, body '' khi không nhận xét
export interface RecentComment { id: string; userName: string; body: string; createdAt: string; story: { slug: string; title: string; coverUrl: string }; chapterN: number | null }

export interface HomeFeed {
  hero: (StorySummary & { bannerUrl: string | null })[]; // 5, theo lượt đọc
  editorPicks: StorySummary[]; // BTV đề cử
  updated: StorySummary[];     // 12
  recentComments: RecentComment[]; // 10
  newNovels: StorySummary[];   // 12 mỗi loại
  newComics: StorySummary[];
  newAudio: StorySummary[];
  continueReading: { story: StorySummary; readChapter: number }[]; // đang đọc, mới đọc trước; rỗng khi là khách
}

export interface StoryQuery {
  q?: string; type?: StoryType | 'audio'; status?: StoryStatus; genres?: string[]; // slug thể loại, AND
  sort?: SortKey; period?: Period; // period chỉ có tác dụng với sort 'views'
  minChapters?: number; maxChapters?: number; author?: string;
  translated?: boolean; editorPick?: boolean; page?: number; pageSize?: number; // pageSize 1–50, mặc định 20
  tag?: string; // slug một tag (thêm 2026-12-19)
}

// Reader settings (spec 2026-12-13-dong-bo-cai-dat-doc). Checked field by field: an unknown value falls back to its default.
export interface TextSettings { fontSize: number; font: 'serif' | 'sans'; lineHeight: 1.5 | 1.8 | 2.1; bg: 'white' | 'paper' | 'green' | 'gray' | 'black'; width: 'sm' | 'md' | 'lg' | 'full' } // fontSize 14–28
export interface ComicSettings { gap: boolean; quality: 'auto' | 'save'; bg: 'black' | 'gray' | 'white'; width: 'sm' | 'md' | 'lg'; mode: 'scroll' | 'page'; direction: 'ltr' | 'rtl' }
// updatedAt: ISO time of the edit; the older of two copies loses. A part not saved yet is absent.
// textUpdatedAt/comicUpdatedAt (added 2026-12-19): each part is ordered by its own edit time, so a comic edit cannot make a
// pending text edit look older. Absent in a request, the part takes updatedAt; in a response updatedAt is the newest part time.
export interface ReaderSettings { text?: TextSettings; comic?: ComicSettings; updatedAt: string; textUpdatedAt?: string; comicUpdatedAt?: string }
// showAdult: "Hiện truyện 18+", mặc định false; readerSettings: null until the user changes a reader setting while signed in
export interface Me { id: string; name: string; email: string; avatarUrl: string | null; role: Role; showAdult: boolean; readerSettings: ReaderSettings | null }
// GET /auth-providers (thêm 2026-12-29), không cần đăng nhập: máy chủ nhận đăng nhập bằng idToken của bên nào
export interface AuthProviders { google: boolean; apple: boolean }
// PATCH /me (thêm 2026-12-19): name 2–50 ký tự; avatarKey từ presign kind avatar, null gỡ ảnh (tài khoản Google quay về ảnh Google). Trường không gửi giữ nguyên.
// author (thêm 2026-12-30): bút danh, tức tên tác giả mặc định, cho truyện tạo sau này, null gỡ; không có trong Me trả về.
export interface ProfileInput { name?: string; avatarKey?: string | null; author?: StoryAuthor | null }
export interface BlockedUser { id: string; name: string; avatarUrl: string | null; blockedAt: string } // người mình đã chặn (thêm 2026-12-23)
export interface LibraryItem { story: StorySummary; readChapter: number | null; lastReadAt: string | null; newChapters: number }
export interface Notification { id: string; kind: 'new_chapter' | 'reply' | 'system'; text: string; href: string; read: boolean; createdAt: string }
// kinds: what push and email send; the bell always shows every kind. emailAvailable (thêm 2026-12-26): máy chủ có gửi được thư không; false thì ẩn dòng email. appPushAvailable (thêm 2026-12-26): máy chủ có gửi được thông báo đẩy tới app không; false thì app ẩn công tắc.
export interface NotifySettings { kinds: Notification['kind'][]; emailDigest: boolean; emailVerified: boolean; emailAvailable: boolean; appPushAvailable: boolean }
export interface NotifySettingsInput { kinds?: Notification['kind'][]; emailDigest?: boolean }
export interface NotificationPage extends Paginated<Notification> { unreadCount: number } // unreadCount covers every page, for the bell

export interface Quota { usedBytes: number; limitBytes: number }
export interface AuthorStory extends StorySummary { draftCount: number; moderation: Moderation; moderationNote: string | null } // moderationNote: lý do từ chối
export interface AuthorDashboard { storyCount: number; publishedChapters: number; totalViews: number; image: Quota; audio: Quota; stories: AuthorStory[] }
// scheduled and scheduledAt added 2026-12-13: scheduledAt is set only while status is scheduled.
export interface AuthorChapter { id: string; n: number; title: string; status: 'draft' | 'published' | 'scheduled'; updatedAt: string; publishedAt: string | null; scheduledAt: string | null; audio: ChapterAudio | null }
// genres 1–4; adult không gửi = giữ nguyên khi sửa, false khi tạo; tags (thêm 2026-12-19): tối đa 10 tên tag 1–30 ký tự, không gửi = giữ nguyên khi sửa, rỗng khi tạo
// author (thêm 2026-12-30): không gửi = giữ nguyên khi sửa; khi tạo thì dùng tên mặc định của tài khoản, chưa đặt thì tên hiển thị
export interface StoryInput { title: string; type: StoryType; translated: boolean; genres: string[]; status: StoryStatus; description: string; coverKey: string | null; adult?: boolean; tags?: string[]; author?: StoryAuthor }
export interface ChapterInput { n: number; title: string; paragraphs?: string[]; pageKeys?: string[] } // text: paragraphs; comic: pageKeys theo thứ tự

// banner: ảnh băng chuyền trang chủ 3:1; avatar: ảnh đại diện 256×256, không tính hạn mức tác giả (cả hai thêm 2026-12-19)
export type UploadKind = 'cover' | 'page' | 'audio' | 'banner' | 'avatar';
export interface PresignRequest { kind: UploadKind; contentType: string; sizeBytes: number; storyId?: string }
export interface PresignResponse { uploadUrl: string; key: string; expiresAt: string }

export interface StorageUsage { r2: { imageBytes: number; audioBytes: number; backupBytes: number; limitBytes: number }; db: { usedBytes: number; limitBytes: number }; workerRequestsToday: { used: number; limit: number }; blocked: UploadKind[] }
// pending: việc chờ admin = đơn tác giả + truyện chờ duyệt + nội dung bị báo cáo + khiếu nại mở
export interface AdminOverview { users: number; stories: number; chapters: number; authors: number; pending: number; storage: StorageUsage }
// mutedUntil: khóa bình luận còn hiệu lực tới lúc này (thêm 2026-12-19); null khi không khóa hoặc đã hết hạn.
// bannedAt: tài khoản bị khóa hẳn từ lúc này (thêm 2026-12-29); null khi không khóa.
export interface AdminUser { id: string; name: string; email: string; role: Role; imageQuotaBytes: number | null; audioQuotaBytes: number | null; mutedUntil: string | null; bannedAt: string | null }
export interface AuthorApplicationInput { penName: string; intro: string; sampleUrl?: string | null } // bút danh 2–50, giới thiệu 10–1000 ký tự, link http(s) không bắt buộc
export interface AuthorApplication { id: string; penName: string; intro: string; sampleUrl: string | null; status: Moderation; note: string | null; createdAt: string; decidedAt: string | null } // note: lý do từ chối
export interface AdminAuthorApplication extends AuthorApplication { user: { id: string; name: string; email: string } }
export interface AdminStory extends StorySummary { moderation: Moderation; moderationNote: string | null; bannerUrl: string | null } // bannerUrl thêm 2026-12-19
export type ReportKind = 'comment' | 'review' | 'chapter' | 'story' | 'user'; // chapter: báo lỗi chương (thêm 2026-12-19); story, user: báo cáo truyện, người dùng (thêm 2026-12-29)
// Lý do báo lỗi chương: typo sai chính tả, missing thiếu/lặp nội dung, order sai thứ tự, media ảnh/audio lỗi, other khác.
export type ChapterReportReason = 'typo' | 'missing' | 'order' | 'media' | 'other';
export interface ChapterReportInput { reason: ChapterReportReason; note?: string | null } // note tối đa 500 ký tự
// Báo cáo truyện và người dùng (thêm 2026-12-29); nhãn ở content-report.ts, note tối đa 500 ký tự.
export type StoryReportReason = 'sexual' | 'rating' | 'violence' | 'illegal' | 'spam' | 'other';
export type UserReportReason = 'harass' | 'spam' | 'profile' | 'impersonate' | 'other';
export interface StoryReportInput { reason: StoryReportReason; note?: string | null }
export interface UserReportInput { reason: UserReportReason; note?: string | null }
// Báo lỗi đang mở của một chương, cho chủ truyện; không kèm người báo. items mới nhất trước.
export interface AuthorChapterReport { chapterId: string; n: number; title: string; reportCount: number; lastReportedAt: string; items: { reason: ChapterReportReason; note: string | null; createdAt: string }[] }
// Một dòng cho mỗi nội dung bị báo cáo. body cắt 200 ký tự; stars chỉ có ở review; reasons: tối đa 3 lý do mới nhất.
export interface AdminReport { kind: ReportKind; id: string; body: string; stars: number | null; user: { id: string; name: string }; story: { slug: string; title: string } | null; reportCount: number; lastReportedAt: string; reasons: string[]; chapterN?: number } // kind chapter: body "Chương n: tên", user là tác giả, chapterN có; kind story: body là tên truyện, user là tác giả; kind user: body là tên người bị báo, story null (chỉ loại này)
export type ClaimStatus = 'open' | 'removed' | 'dismissed'; // removed: truyện đã bị gỡ
// họ tên 2–100, email, mô tả 10–2000 ký tự, link bằng chứng http(s) không bắt buộc, confirm phải true
export interface CopyrightClaimInput { name: string; email: string; description: string; evidenceUrl?: string | null; confirm: boolean }
export interface CopyrightClaim { id: string; status: ClaimStatus; createdAt: string }
export interface AdminCopyrightClaim extends CopyrightClaim { story: { id: string; slug: string; title: string }; userId: string | null; name: string; email: string; description: string; evidenceUrl: string | null; decidedAt: string | null }
export interface DuplicateCandidate { story: StorySummary; uploader: string; duplicateOf: StorySummary }

export interface ApiError { error: { code: string; message: string; fields?: Record<string, string> } }
