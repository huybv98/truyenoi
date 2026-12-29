import { STORY_REPORT_REASONS, USER_REPORT_REASONS } from '../src/content-report'
import { chapterReportInputSchema, reportKindSchema, storyReportInputSchema, userReportInputSchema } from '../src/schemas'

it('lý do báo cáo truyện và người dùng: đủ, đúng thứ tự, đúng nhãn', () => {
  expect(STORY_REPORT_REASONS.map((r) => `${r.value}: ${r.label}`)).toEqual([
    'sexual: Nội dung khiêu dâm', 'rating: Truyện 18+ không gắn nhãn', 'violence: Bạo lực, thù ghét', 'illegal: Vi phạm pháp luật', 'spam: Spam, quảng cáo', 'other: Khác',
  ])
  expect(USER_REPORT_REASONS.map((r) => `${r.value}: ${r.label}`)).toEqual([
    'harass: Quấy rối, xúc phạm', 'spam: Spam, quảng cáo', 'profile: Tên hoặc ảnh không phù hợp', 'impersonate: Giả mạo người khác', 'other: Khác',
  ])
})
it('schema nhận đúng những lý do có trong danh sách, ghi chú không bắt buộc', () => {
  expect(storyReportInputSchema.shape.reason.options).toEqual(STORY_REPORT_REASONS.map((r) => r.value))
  expect(userReportInputSchema.shape.reason.options).toEqual(USER_REPORT_REASONS.map((r) => r.value))
  expect(storyReportInputSchema.safeParse({ reason: 'harass' }).success).toBe(false)
  expect(userReportInputSchema.safeParse({ reason: 'sexual' }).success).toBe(false)
  for (const note of [undefined, null, 'x']) expect(userReportInputSchema.safeParse({ reason: 'spam', note }).success).toBe(true)
  // Postgres refuses a NUL character.
  expect(storyReportInputSchema.parse({ reason: 'spam', note: 'a\u0000b' }).note).toBe('ab')
  expect(userReportInputSchema.parse({ reason: 'spam', note: 'a\u0000b' }).note).toBe('ab')
  expect(chapterReportInputSchema.parse({ reason: 'typo', note: 'a\u0000b' }).note).toBe('ab')
})
it('hàng đợi có thêm hai loại', () => {
  expect(reportKindSchema.options).toEqual(['comment', 'review', 'chapter', 'story', 'user'])
})
