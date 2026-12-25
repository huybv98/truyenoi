import { useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { chapterSchema } from '@truyenoi/api/schemas'
import type { Chapter } from '@truyenoi/api/types'
import { useEffect, useState } from 'react'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

/**
 * `more`: another chapter follows. `end`: none does. `missing`: there is no first chapter.
 * `failed` and `too-fast` (the limit against scraping): the chapter after the loaded ones, or the first, did not come.
 */
export type ChainStatus = 'loading' | 'more' | 'end' | 'missing' | 'failed' | 'too-fast'

/** Stable, so that the result keeps its identity until a chapter changes. */
const combine = (results: UseQueryResult<Chapter>[]) => {
  const { error, refetch } = results[results.length - 1]
  return { chapters: results.flatMap(({ data }) => data ?? []), error, refetch }
}

/**
 * The chapters of one visit to the reader, from `firstN` on. The server counts every load as a read, so each is loaded once
 * and stays until this hook goes away; nothing loads again by itself. Only `loadNext` asks for more: the next chapter, or
 * again the one that failed. Another `firstN` begins a new chain.
 */
export function useChain(slug: string, firstN: number): { chapters: Chapter[]; loadNext(): void; status: ChainStatus } {
  const queries = useQueryClient()
  const [chain, setChain] = useState({ firstN, ns: [firstN] })
  if (chain.firstN !== firstN) setChain({ firstN, ns: [firstN] })

  const { chapters, error, refetch } = useQueries({
    queries: chain.ns.map((n) => ({
      queryKey: qk.chapter(slug, n),
      queryFn: ({ signal }: { signal: AbortSignal }) => api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters/${n}`, chapterSchema, { signal }),
      staleTime: Infinity,
      gcTime: Infinity,
      // A lost answer may have been counted already: only the person asks again.
      retry: false,
    })),
    combine,
  })
  // After the observers above are gone; a chapter that another open reader shows stays.
  useEffect(() => () => queries.removeQueries({ queryKey: qk.openChapters(slug), type: 'inactive' }), [queries, slug])

  const last = chapters.length === chain.ns.length ? chapters[chapters.length - 1] : undefined
  const status = error ? failure(error, chapters.length === 0) : !last ? 'loading' : last.nextN === null ? 'end' : 'more'

  const loadNext = () => {
    if (status === 'failed' || status === 'too-fast') void refetch()
    const next = status === 'more' ? last?.nextN : null
    if (next != null) setChain((now) => (now.ns.includes(next) ? now : { ...now, ns: [...now.ns, next] }))
  }
  return { chapters, loadNext, status }
}

function failure(error: Error, first: boolean): ChainStatus {
  const status = error instanceof ApiClientError ? error.status : 0
  if (status === 404) return first ? 'missing' : 'end'
  return status === 429 ? 'too-fast' : 'failed'
}
