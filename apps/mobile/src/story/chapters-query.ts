import { queryOptions } from '@tanstack/react-query'
import { chapterListItemSchema, lenientPage } from '@truyenoi/api/schemas'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

export const CHAPTER_PAGE = 50
export const pageSchema = lenientPage(chapterListItemSchema)

/** One page of the chapters of a story, for the story page and the listen screen. */
export const chaptersQuery = (slug: string, page: number, sort: 'asc' | 'desc' = 'asc', q = '') => queryOptions({
  queryKey: qk.chapters(slug, page, sort, q),
  queryFn: ({ signal }) => {
    const params = new URLSearchParams({ sort, page: String(page), pageSize: String(CHAPTER_PAGE), ...(q && { q }) })
    return api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters?${params}`, pageSchema, { signal })
  },
  staleTime: 60_000,
})
