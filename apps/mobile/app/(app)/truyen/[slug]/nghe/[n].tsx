import { useLocalSearchParams } from 'expo-router'
import { ListenScreen } from '@/listen/ListenScreen'
import { useBottomBar } from '@/listen/room'
import { SubHeader } from '@/nav/SubHeader'
import { StoryGate } from '@/story/StoryGate'
import { StoryNotFound } from '@/story/StoryNotFound'

export default function ListenPage() {
  const { slug, n } = useLocalSearchParams<{ slug: string; n: string }>()
  useBottomBar({ hidden: true })
  if (!/^[1-9]\d*$/.test(n)) return <><SubHeader title="Đang nghe" /><StoryNotFound slug={slug} /></>
  return <StoryGate slug={slug} header={<SubHeader title="Đang nghe" />}>{(story) => <ListenScreen story={story} n={Number(n)} />}</StoryGate>
}
