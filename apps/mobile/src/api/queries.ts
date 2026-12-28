import { QueryClient } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import type { StoryQuery } from '@truyenoi/api/types'

/** Cache keys. A story does not nest what belongs to it: invalidating it must not reload its open chapter, each load of which counts as a read. */
export const qk = {
  home: ['home'],
  genres: ['genres'],
  story: (slug: string) => ['story', slug],
  related: (slug: string) => ['related', slug],
  /** Stories to offer for an address that leads nowhere. */
  similar: (words: string) => ['similar', words],
  chapters: (slug: string, page: number, sort: 'asc' | 'desc', q: string) => ['chapters', slug, page, sort, q],
  /** The contents in the reader, from page `start` on in both directions. */
  toc: (slug: string, start: number) => ['toc', slug, start],
  /** The beginning of every `chapter` key of a story. */
  openChapters: (slug: string) => ['chapter', slug],
  chapter: (slug: string, n: number) => ['chapter', slug, n],
  /** Where the sound of a chapter is. */
  audio: (slug: string, n: number) => ['audio', slug, n],
  /** The beginning of every key of `comments`, and of `reviews` below: a block reaches all of them. */
  allComments: ['comments'],
  /** n is null for all comments of the story, those on its chapters too. */
  comments: (slug: string, n: number | null, sort: 'new' | 'top') => ['comments', slug, n, sort],
  /** What this person wrote and liked there (src/comments/use-comments.ts). Not below `allComments`: there is nothing to load. */
  ownComments: (slug: string) => ['own-comments', slug],
  allReviews: ['reviews'],
  reviews: (slug: string) => ['reviews', slug],
  /** The beginning of every `shelf` key. */
  library: ['library'],
  shelf: (tab: 'reading' | 'following') => ['library', tab],
  notifications: ['notifications'],
  explore: (query: StoryQuery) => ['explore', query],
  /** How many stories match, without the stories. */
  storyCount: (query: StoryQuery) => ['story-count', query],
  authors: (q: string) => ['authors', q],
  search: (q: string) => ['search', q],
  me: ['me'],
  blocks: ['blocks'],
  notifySettings: ['notify-settings'],
  /** What goes with the account when it is deleted. */
  deletePreview: ['delete-preview'],
  /** Whom this person has blocked since sign-in, in order (src/comments/blocks.ts). Not below `blocks`: there is nothing to load. */
  justBlocked: ['just-blocked'],
} as const

/**
 * For a list that loads page by page: loading it again asks for page 1 only, and the pages it has stay until that one is here.
 * All of them again would take a call for each. To be spread: React Query passes `pages` on, but names it only in the types of
 * the client's own calls.
 */
export const FIRST_PAGE_AGAIN = { pages: 1 }

const ADULT_LISTS: unknown[] = ['home', 'explore', 'related', 'similar', 'search', 'story-count']
/**
 * Empties the lists that the server makes by "Hiện truyện 18+"; those on a screen load again. Emptied and not only marked as
 * old: stories that must not be seen any more go at once, also when the new list does not come. Not the shelves: what someone
 * has chosen to read stays there, as on the web. The stories that a list keeps on the screen while a new filter loads are not in
 * the cache: src/explore/use-explore.ts lets those go.
 */
export const dropAdultLists = (queries: QueryClient): void => void queries.resetQueries({ predicate: ({ queryKey }) => ADULT_LISTS.includes(queryKey[0]) })

/** What this person did here: no server call brings it back. */
const OWN: unknown[] = ['own-comments', 'just-blocked']
/** A screen without its story shows nothing else, so what is typed there would go; and each load of a chapter counts as a read. */
const STANDS: unknown[] = ['story', 'chapter']
/**
 * Forgets the answers of the server, one of which may be what a screen cannot draw. The screens below load them again, with
 * what is typed there and the open chapter as they are.
 */
export function forgetAnswers(queries: QueryClient): void {
  void queries.resetQueries({ predicate: (query) => !OWN.includes(query.queryKey[0]) && !(STANDS.includes(query.queryKey[0]) && query.isActive()) })
  void queries.invalidateQueries({ queryKey: ['story'] })
}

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
