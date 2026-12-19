# Lỗi rà soát toàn bộ chức năng (2026-12-19)

Bốn lượt rà đọc code theo khu, trên `develop` tại `809f7fa`. Mỗi mục: mức độ, chỗ lỗi, cách sửa đề xuất. Mục "Đọc và nghe" số 2 trùng "Khám phá" số 1.

Quyết định sản phẩm (người viết chốt): truyện bị gỡ do khiếu nại bản quyền giữ nguyên trạng thái gỡ khi tác giả sửa, không quay lại hàng chờ duyệt; chỉ admin khôi phục.

## Khu tác giả

1. HIGH: changing story type (text<->comic) on edit empties all chapters. StoryForm.tsx:100,68; api author/stories/[id] partial schema; services/author.ts:88; repo stories.ts:144-149. Fix: 400 fields.type when story has chapters; lock toggle on edit.
2. MED: owner demoted from author still publishes/deletes audio. requireStoryAccess (services/shared.ts:388-394) checks only ownerId. Fix: require role author|admin there.
3. MED: admin attaching audio to another's chapter fails silently. AudioField.tsx:34 uploadFile without storyId -> payer mismatch in verifyNewKeys (uploads.ts:278). ChapterForm.tsx:175-178 drops unknown fields (key/audio). Fix: pass storyId; show unknown fields as form error.
4. MED: save/publish allowed while pages/audio still uploading. Fix: onBusyChange from PageUploader/AudioField into ChapterForm locked + save guard.
5. MED: PageUploader add() closes over stale pages (84-105); second drop / move / delete during upload lost. Fix: functional update + block drop/move/delete while busy.
6. LOW: after draft save with new audio, audio.existing stays false -> leave warning + re-PUT. ChapterForm.tsx:81,147. Fix: mark existing after PUT.
7. LOW: BulkImport.tsx:64 existing numbers not refreshed after create. Fix: add created numbers locally.
8. LOW: admin editing others' story uses admin quota for pre-check (tac-gia/truyen/[id]/sua, chuong/moi, chuong/[chapterId]/sua). Fix: authorQuotas(story.ownerId).

## Cộng đồng và quản trị

1. MED: author edit (even PATCH {}) after copyright takedown sends story back to pending, note cleared; admin may re-approve unknowingly. services/author.ts:93; repo/claims.ts:39; mock/moderation.ts:94. Fix: keep takedown (note TAKEDOWN_NOTE) rejected, or a `removed` state. (product rule: removed stays removed)
2. LOW-MED: comment like PUT/DELETE no rateLimit, no requireViewer. api/v1/comments/[id]/like/route.ts:7-8.
3. LOW: guest can fill copyright form, gets 401 text only. CopyrightClaimDialog.tsx:44-48, InfoTab.tsx:45. Fix: redirect to login.
4. LOW: chapter comment page heading counts roots only; reader link counts replies too. binh-luan/page.tsx:27.
5. LOW: approving application demotes mod to author. repo/applications.ts:46, mock/repo.ts:419; services/applications.ts:23.
6. LOW: owner sees "Đọc ít nhất 1 chương" hint. ReviewSection.tsx:74,95-96.
7. LOW: mock insertReport no dedupe (mock/repo.ts:331); mock insertComment no reply notification (315-320).
8. LOW: like/reply race after comment deleted -> 500 (TypeError / FK 23503). services/comments.ts:34-48; repo/comments.ts:57-66.

## Khám phá, đăng nhập, khung app

1. MED: removed/unapproved or 0-chapter story stays in home "Đang đọc" (dead 404). services/home.ts:14-24 (findStoriesByIds no filter); library.ts:9 checks only chapterCount. Fix: keep moderation approved && chapterCount>0.
2. MED: unbounded ints in query (minChapters/maxChapters/page; optInt chapter/page) -> Postgres 22003 -> 500. lib/story-query.ts:22-26; server/route.ts:47. Fix: cap chapter at MAX_CHAPTER_N, page ~1e6.
3. MED: listen-mode chapter tab links unnarrated chapters to /nghe/n -> 404. story-page/ChapterTab.tsx:28. Fix: link /chuong/n or disable when !hasAudio.
4. LOW-MED: ActiveChips.tsx:167 clear leaves genres [] -> `genres=` -> strict parse 400; EmptySearch drops genre suggestion. Fix: undefined when empty.
5. LOW: 18+ gated page generateMetadata leaks title/summary and chapter generateMetadata counts view. truyen/[slug]/page.tsx:12-22; (reader)/truyen/[slug]/chuong/[n]/page.tsx:12-21. Fix: return {} when gate not open.
6. LOW: touch targets <44px md+coarse: HeroCarousel.tsx:24 (size-10), Header.tsx:16 navLink py-1.5 + MegaMenu trigger.

## Đọc và nghe

1. MED (data loss): reader settings text and comic share one account updatedAt; comic edit makes pending text edit look older -> overwritten or never pushed. components/reader/readerSettings.ts:61,67; lib/api/types.ts:80; repo/users.ts:41-49; mock/repo.ts:450-455. Fix: per-part updatedAt (text.updatedAt, comic.updatedAt) client + both repos.
2. (same as discovery #1) library + home "Đọc tiếp" keep removed stories.
3. LOW-MED: ToolRail.tsx:10 buttons size-10, no md:pointer-coarse:size-11.
4. LOW: progress save read-then-write whole row; concurrent read/listen PUTs move progress back. services/library.ts:52-58; repo/library.ts:38-42. Fix: update only own mode columns with greatest() in one statement (+ mock).
5. LOW: web TOC pick of current chapter does not scroll to top: useChapterChain.ts:32-33 reset() uses sentinelRef which only exists on app. Fix: find [data-reader-body] scroller.
