import { PRESETS, parseStoryQuery, type ListKey } from '@truyenoi/api/story-query'
import { useLocalSearchParams } from 'expo-router'
import { ExploreScreen } from '@/explore/ExploreScreen'
import { SubHeader } from '@/nav/SubHeader'

/** Reads its address like the web's page: what it says explicitly wins over the preset, and rubbish is dropped. */
export default function ExplorePage() {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(useLocalSearchParams())) params.set(key, [value].flat()[0] ?? '')
  const list = (Object.keys(PRESETS) as ListKey[]).find((key) => key === params.get('list'))
  // The size and number of the page are decided by the list.
  const query = { ...(list && PRESETS[list].query), ...parseStoryQuery(params, 'lenient'), page: undefined, pageSize: undefined }
  return (
    <>
      <SubHeader title={PRESETS.all.title} />
      {/* A link from outside can bring a new address to the open screen. */}
      <ExploreScreen key={params.toString()} preset={list} query={query} />
    </>
  )
}
