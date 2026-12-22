import type { ChapterReportReason } from '@/lib/api/types'

// Reasons a reader picks in "Báo lỗi chương" (spec 2026-12-19 B4), in menu order.
export const CHAPTER_REPORT_REASONS: { value: ChapterReportReason; label: string }[] = [
  { value: 'typo', label: 'Sai chính tả' },
  { value: 'missing', label: 'Thiếu hoặc lặp nội dung' },
  { value: 'order', label: 'Sai thứ tự chương' },
  { value: 'media', label: 'Ảnh hoặc audio lỗi' },
  { value: 'other', label: 'Khác' },
]
export const NOTE_MAX = 500

export const reasonLabel = (r: ChapterReportReason): string => CHAPTER_REPORT_REASONS.find((x) => x.value === r)?.label ?? r
