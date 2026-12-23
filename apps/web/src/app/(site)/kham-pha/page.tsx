import type { Metadata } from 'next'
import { PAGE_SIZE, type View } from '@/components/explore/config'
import { ExploreView } from '@/components/explore/ExploreView'
import type { StoryQuery } from '@truyenoi/api/types'
import { PRESETS, parseStoryQuery, type ListKey } from '@truyenoi/api/story-query'
import { exploreCanonical } from '@/lib/explore-canonical'
import { listGenres, queryStories } from '@/server/services/stories'
import { getViewer } from '@/server/session'

type Params = Record<string, string | string[] | undefined>

const listKeyOf = (v: string | null): ListKey | undefined => (Object.keys(PRESETS) as ListKey[]).find((k) => k === v)

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const raw = (await searchParams).list
  const list = Array.isArray(raw) ? raw[0] : raw
  const title = (list && listKeyOf(list) ? PRESETS[listKeyOf(list)!].title : 'Khám phá') + ' · Truyện Ơi'
  return { title, alternates: { canonical: exploreCanonical(list) } }
}

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(raw)) if (v !== undefined) sp.set(k, Array.isArray(v) ? (v[0] ?? '') : v)

  const list = listKeyOf(sp.get('list'))
  const view: View = sp.get('view') === 'grid' ? 'grid' : 'list'
  // Explicit URL params override the preset; page and pageSize are decided here, not by the URL.
  const query: StoryQuery = { ...(list ? PRESETS[list].query : {}), ...parseStoryQuery(sp, 'lenient'), page: undefined, pageSize: undefined }
  const showAdult = (await getViewer())?.showAdult ?? false
  const [genres, initial] = await Promise.all([listGenres(), queryStories({ ...query, page: 1, pageSize: PAGE_SIZE[view] }, showAdult)])

  let title = 'Khám phá'
  const only = (k: keyof StoryQuery) => Object.entries(query).every(([key, v]) => key === k || v === undefined)
  if (list) title = PRESETS[list].title
  else if (query.genres?.length === 1 && only('genres')) title = genres.find((g) => g.slug === query.genres?.[0])?.name ?? title
  else if (query.author) title = query.author

  return <ExploreView initial={initial} query={query} list={list} title={title} view={view} genres={genres} now={new Date().toISOString()} />
}
