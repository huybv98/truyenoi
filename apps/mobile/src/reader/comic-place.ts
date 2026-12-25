import { placeShare } from '@truyenoi/api/reader'

// Places in a comic chapter whose pages stand below each other, each as wide as the screen and with `gap` under it. All of it
// is known before a picture has loaded.

interface PageSize { width: number; height: number }
/** A page of a chapter (from 0), and how far down it (0–1), with the gap under it. */
export interface PageSpot { index: number; frac: number }

/** Whether the server knows how large a page is. */
export const isSized = (page: PageSize): boolean => page.width > 0 && page.height > 0
/** How high a page is that is `width` wide: an ordinary 2:3 page if nobody knows its size. */
export const pageHeight = (page: PageSize, width: number): number => width * (isSized(page) ? page.height / page.width : 1.5)

/** Where each page begins, and last where the final one ends. */
function tops(pages: PageSize[], viewW: number, gap: number): number[] {
  const all = [0]
  for (const page of pages) all.push(all[all.length - 1] + pageHeight(page, viewW) + gap)
  return all
}

/** How far below the top of the chapter a spot is. */
export function spotY(pages: PageSize[], viewW: number, gap: number, { index, frac }: PageSpot): number {
  const starts = tops(pages, viewW, gap)
  return index < pages.length ? starts[index] + frac * (starts[index + 1] - starts[index]) : starts[pages.length]
}

/** The 0–1 share of the chapter that lies above `y`. */
export function comicOffset(pages: PageSize[], viewW: number, gap: number, y: number): number {
  const total = tops(pages, viewW, gap)[pages.length]
  return total === 0 ? 0 : Math.min(1, Math.max(0, y / total))
}

/** Where that share of the chapter is. */
export function comicY(pages: PageSize[], viewW: number, gap: number, offset: number): number {
  return Math.min(1, Math.max(0, offset || 0)) * tops(pages, viewW, gap)[pages.length]
}

/**
 * The spot at a saved share of the chapter. A share has two decimals: if a page begins at the same two, that is the place
 * that was saved, or going from scrolling to turning pages would lead one page back.
 */
export function spotAt(pages: PageSize[], viewW: number, gap: number, offset: number): PageSpot {
  if (pages.length === 0) return { index: 0, frac: 0 }
  const starts = tops(pages, viewW, gap)
  const y = comicY(pages, viewW, gap, offset)
  const away = (index: number) => Math.abs(starts[index] - y)
  const same = pages.flatMap((_, index) => (placeShare(comicOffset(pages, viewW, gap, starts[index])) === placeShare(offset) ? index : []))
  if (same.length > 0) return { index: same.reduce((best, index) => (away(index) < away(best) ? index : best)), frac: 0 }
  // The end of the chapter lies behind every start.
  const after = starts.findIndex((start) => start > y)
  const index = (after === -1 ? pages.length : after) - 1
  return { index, frac: (y - starts[index]) / (starts[index + 1] - starts[index]) }
}

/** From page `page` (from 1) of `total` one on or back: the number of that page, or the chapter it is in. */
export function pageStep(page: number, total: number, dir: 1 | -1): number | 'prev' | 'next' {
  const to = page + dir
  return to < 1 ? 'prev' : to > total ? 'next' : to
}
