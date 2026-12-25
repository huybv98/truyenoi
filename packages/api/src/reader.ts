// Rules and texts that the readers of the web and the app share.

// The API (429) and the readers show it when the chapter-read limit is hit (spec 2026-12-19 D1).
export const READ_TOO_FAST = 'Bạn đọc quá nhanh, thử lại sau ít phút'
export const READ_TOO_FAST_WHY = 'Để bảo vệ truyện của tác giả khỏi công cụ sao chép tự động, mỗi tài khoản chỉ mở được một số chương nhất định mỗi phút.'

// A second tap within this time makes a double tap, which shows or hides the tools.
export const DOUBLE_TAP_MS = 350
export const DOUBLE_TAP_HINT = 'Chạm 2 lần để mở menu'
// Comic page mode takes taps its own way, see page-gestures.ts.
export const PAGE_TAP_HINT = 'Chạm hai bên để lật trang, chạm giữa để mở menu'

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

export const pageText = (page: number, count: number): string => `Trang ${page} / ${count}`
export const pageProgressText = (page: number, count: number, n: number, total: number): string => `${pageText(page, count)} · Chương ${n}/${total}`
export const pageLabel = (n: number, page: number): string => `Chương ${n}, trang ${page}`

// What a comic loads before it is needed; the data saver loads none of it. Page mode: the pictures of the next `pages`. Both
// modes: the next chapter and its first `nextPages` pictures, once one of the `lastPages` of the last loaded one is open
// (page mode) or less than `within` px below the screen (scroll mode).
export const COMIC_AHEAD = { pages: 2, lastPages: 2, within: 800, nextPages: 3 }
