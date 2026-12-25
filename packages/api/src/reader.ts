// Rules and texts that the readers of the web and the app share.

// The API (429) and the readers show it when the chapter-read limit is hit (spec 2026-12-19 D1).
export const READ_TOO_FAST = 'Bạn đọc quá nhanh, thử lại sau ít phút'
export const READ_TOO_FAST_WHY = 'Để bảo vệ truyện của tác giả khỏi công cụ sao chép tự động, mỗi tài khoản chỉ mở được một số chương nhất định mỗi phút.'

// A second tap within this time makes a double tap, which shows or hides the tools.
export const DOUBLE_TAP_MS = 350
export const DOUBLE_TAP_HINT = 'Chạm 2 lần để mở menu'

// Where in the chapter the reader is: a 0–1 share of its height (scrolling), or the page (comic page mode).
export interface Place { offset?: number; page?: number }

// The place goes to the server at most once in this time.
export const PROGRESS_GAP_MS = 2000

// Two decimals, as the server keeps it.
export const placeShare = (share: number): number => Math.round(Math.min(1, Math.max(0, share)) * 100) / 100

// What stands below the last chapter that is loaded.
export const CHAIN_TEXT = {
  end: 'Bạn đã đọc tới chương mới nhất',
  loading: 'Đang tải chương tiếp theo…',
  failed: 'Không tải được chương tiếp theo.',
}

export const progressText = (n: number, total: number): string => `Chương ${n}/${total} · ${Math.round((n / total) * 100)}%`
