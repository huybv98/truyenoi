import type { StoryReportReason, UserReportReason } from './types'

// Reasons a reader picks in "Báo cáo truyện" and "Báo cáo người này", in menu order. The note's limit is NOTE_MAX in chapter-report.
export const STORY_REPORT_REASONS: { value: StoryReportReason; label: string }[] = [
  { value: 'sexual', label: 'Nội dung khiêu dâm' },
  { value: 'rating', label: 'Truyện 18+ không gắn nhãn' },
  { value: 'violence', label: 'Bạo lực, thù ghét' },
  { value: 'illegal', label: 'Vi phạm pháp luật' },
  { value: 'spam', label: 'Spam, quảng cáo' },
  { value: 'other', label: 'Khác' },
]
export const USER_REPORT_REASONS: { value: UserReportReason; label: string }[] = [
  { value: 'harass', label: 'Quấy rối, xúc phạm' },
  { value: 'spam', label: 'Spam, quảng cáo' },
  { value: 'profile', label: 'Tên hoặc ảnh không phù hợp' },
  { value: 'impersonate', label: 'Giả mạo người khác' },
  { value: 'other', label: 'Khác' },
]
