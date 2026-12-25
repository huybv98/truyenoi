import { lenientPage, storySummarySchema } from '@truyenoi/api/schemas'
import { toSearchParams } from '@truyenoi/api/story-query'
import type { StoryQuery } from '@truyenoi/api/types'
import { api } from '@/api/client'

export const pageSchema = lenientPage(storySummarySchema)

/** How many stories match. */
export const countStories = async (query: StoryQuery, signal: AbortSignal): Promise<number> =>
  (await api(`/api/v1/stories?${toSearchParams({ ...query, page: 1, pageSize: 1 })}`, pageSchema, { signal })).total
