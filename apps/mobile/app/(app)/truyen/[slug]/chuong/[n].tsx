import { useKeepAwake } from 'expo-keep-awake'
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { SubHeader } from '@/nav/SubHeader'
import { ComicReader } from '@/reader/ComicReader'
import { ReadTooFast } from '@/reader/ReadTooFast'
import { TextReader } from '@/reader/TextReader'
import { useChain } from '@/reader/use-chain'
import { useSavedPlace, type SavedPlace } from '@/reader/use-saved-place'
import { StoryGate } from '@/story/StoryGate'
import { StoryNotFound } from '@/story/StoryNotFound'
import { GUTTER } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { Skeleton } from '@/ui/Skeleton'

/** Behind every page: a reader takes the last one it has. */
const LAST_PAGE: SavedPlace = { offset: null, page: Infinity, known: true }

export default function ChapterPage() {
  const { slug, n, tiep } = useLocalSearchParams<{ slug: string; n: string; tiep?: string }>()
  const [openedAt] = useState(Date.now)
  if (!/^[1-9]\d*$/.test(n)) return <><SubHeader title="Đọc truyện" /><StoryNotFound slug={slug} /></>
  return (
    <StoryGate slug={slug} header={<SubHeader title={`Chương ${n}`} />}>
      {() => <Reader slug={slug} n={Number(n)} resume={tiep === '1'} openedAt={openedAt} />}
    </StoryGate>
  )
}

/** One visit: it keeps the chapters it loaded, also when `n` changes to one that is not next to them. */
function Reader({ slug, n, resume, openedAt }: { slug: string; n: number; resume: boolean; openedAt: number }) {
  const router = useRouter()
  const focused = useIsFocused()
  const { chapters, loadNext, status } = useChain(slug, n)
  const saved = useSavedPlace(slug, n, resume, openedAt)
  // Turning back from the first page of a comic opens the chapter before on its last one.
  const [atEndOf, setAtEndOf] = useState<number | null>(null)
  const open = (to: number, onLastPage = false) => {
    setAtEndOf(onLastPage ? to : null)
    router.setParams({ n: String(to), tiep: undefined })
  }

  if (chapters.length === 0 && status === 'too-fast') return <ReadTooFast slug={slug} />
  if (chapters.length === 0 || !saved) {
    return (
      <>
        <SubHeader title={`Chương ${n}`} />
        {status === 'missing' ? <StoryNotFound slug={slug} /> : status === 'failed' ? <View style={styles.failed}><ErrorState onRetry={loadNext} /></View> : <Loading />}
      </>
    )
  }
  return (
    <>
      {focused && <KeepAwake />}
      {chapters[0].kind === 'text'
        ? <TextReader key={n} slug={slug} chapters={chapters} status={status} loadNext={loadNext} saved={saved} onOpen={open} />
        : <ComicReader key={n} slug={slug} chapters={chapters} status={status} loadNext={loadNext} saved={atEndOf === n ? LAST_PAGE : saved} onOpen={open} />}
    </>
  )
}

/** The phone may sleep again when this goes away. */
function KeepAwake() {
  useKeepAwake()
  return null
}

function Loading() {
  return (
    <View accessible accessibilityLabel="Đang tải" style={styles.loading}>
      <Skeleton style={styles.title} />
      {[100, 92, 97, 60, 100, 95, 40].map((width, i) => <Skeleton key={i} style={{ height: 16, width: `${width}%` }} />)}
    </View>
  )
}

const styles = StyleSheet.create({
  failed: { flex: 1, justifyContent: 'center', padding: GUTTER },
  loading: { gap: 16, paddingHorizontal: GUTTER, paddingVertical: 24 },
  title: { height: 24, width: '60%' },
})
