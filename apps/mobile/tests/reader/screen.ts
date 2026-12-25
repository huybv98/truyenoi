import { json, on, requests } from '../server'
import type { Chapter } from '@truyenoi/api/types'
import { PAGE, STORY } from '../story/screen'

type TextChapter = Extract<Chapter, { kind: 'text' }>

/** Chapters 1 to `TOTAL` are published, unless a test says otherwise. */
export const TOTAL = 8
export const at = (n: number, query = '') => `${PAGE}/chuong/${n}${query}`
export const GET = (n: number) => `${STORY}/chapters/${n}`

export const text = (n: number, own: Partial<TextChapter> = {}): TextChapter => ({
  kind: 'text', story: { slug: 'mua-ha', title: 'Mưa hạ', type: 'text', chapterCount: TOTAL }, n, title: `Tên ${n}`,
  prevN: n > 1 ? n - 1 : null, nextN: n < TOTAL ? n + 1 : null, commentCount: 0,
  paragraphs: Array.from({ length: 20 }, (_, i) => `Đoạn ${i + 1} của chương ${n}.`), ...own,
})

export const refused = (status: number, message = 'Lỗi') => () => json({ error: { code: 'X', message } }, status)

/** Puts these chapters on the server. */
export const publish = (...chapters: Chapter[]): void => chapters.forEach((chapter) => on(GET(chapter.n), () => json(chapter)))
/** The chapters that were asked for, in order: the server counts each of them as a read. */
export const reads = (): number[] => requests.flatMap(({ route }) => Number(/\/chapters\/(\d+)$/.exec(route)?.[1] ?? NaN) || [])

export const PROGRESS = 'PUT /api/v1/me/progress/mua-ha'
export const saved = () => new Response(null, { status: 204 })
/** The places that went to the server, as [chapter, offset]. */
export const progress = () => requests.filter(({ route }) => route === PROGRESS).map(({ body }) => {
  const { mode, n, offset } = body as { mode: string; n: number; offset: number }
  if (mode !== 'read') throw new Error(`mode ${mode}`)
  return [n, offset]
})
