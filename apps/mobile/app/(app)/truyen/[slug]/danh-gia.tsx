import { useLocalSearchParams } from 'expo-router'
import { SubHeader } from '@/nav/SubHeader'
import { ReviewList } from '@/story/ReviewList'
import { StoryGate } from '@/story/StoryGate'

export default function ReviewsPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return (
    <>
      <SubHeader title="Đánh giá" />
      <StoryGate slug={slug}>{(story) => <ReviewList story={story} />}</StoryGate>
    </>
  )
}
