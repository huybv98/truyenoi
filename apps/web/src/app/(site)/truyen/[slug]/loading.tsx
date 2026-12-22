import { Skeleton, StoryCardSkeleton } from '@/components/common/Skeleton'

export default function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="container-page flex flex-col gap-4 py-4">
      <div className="flex gap-4">
        <Skeleton className="h-40 w-28 flex-none rounded-xl" />
        <div className="flex-1 space-y-3"><Skeleton className="h-6 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>
      </div>
      <Skeleton className="h-11 w-full rounded-lg md:max-w-sm" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6 md:gap-4">
        {Array.from({ length: 3 }, (_, i) => <StoryCardSkeleton key={i} />)}
      </div>
    </div>
  )
}
