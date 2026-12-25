import { useLocalSearchParams } from 'expo-router'
import { AllComments } from '@/comments/AllComments'
import { SubHeader } from '@/nav/SubHeader'
import { StoryGate } from '@/story/StoryGate'

export default function CommentsPage() {
  const { slug, chapter = '', sort } = useLocalSearchParams<{ slug: string; chapter?: string; sort?: string }>()
  const n = /^[1-9]\d*$/.test(chapter) ? Number(chapter) : null
  return (
    <>
      <SubHeader title="Bình luận" />
      <StoryGate slug={slug}>{(story) => <AllComments key={n} story={story} n={n} sort={sort === 'top' ? 'top' : 'new'} />}</StoryGate>
    </>
  )
}
