import { QueryClient } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import type { StoryQuery } from '@truyenoi/api/types'

/** Cache keys. They do not nest: invalidating a story must not reload its open chapter, each load of which counts as a read. */
export const qk = {
  home: ['home'],
  genres: ['genres'],
  story: (slug: string) => ['story', slug],
  related: (slug: string) => ['related', slug],
  /** Stories to offer for an address that leads nowhere. */
  similar: (words: string) => ['similar', words],
  chapters: (slug: string, page: number, sort: 'asc' | 'desc', q: string) => ['chapters', slug, page, sort, q],
  chapter: (slug: string, n: number) => ['chapter', slug, n],
  /** n is null for the comments on the story itself. */
  comments: (slug: string, n: number | null) => ['comments', slug, n],
  reviews: (slug: string) => ['reviews', slug],
  library: ['library'],
  notifications: ['notifications'],
  explore: (query: StoryQuery) => ['explore', query],
  /** How many stories match, without the stories. */
  storyCount: (query: StoryQuery) => ['story-count', query],
  authors: (q: string) => ['authors', q],
  search: (q: string) => ['search', q],
  me: ['me'],
  blocks: ['blocks'],
} as const

/** One per session (src/api/auth.ts). SessionProvider gives it to the screens and mounts them anew with the next one. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Asking again does not change a 4xx, and after a full time limit the person has waited long enough.
        retry: (failures, error) => failures < 3 && !(error instanceof ApiClientError && (error.code === 'TIMEOUT' || (error.status >= 400 && error.status < 500))),
        // Coming back to the app must not reload a chapter: each load counts as a read.
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  })
}
