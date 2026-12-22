import { cn } from '@/lib/utils'
import './skeleton.css'

// Decorative placeholder; the page-level loading wrapper carries the status role.
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('u439-bone rounded-sm', className)} />
}

// Same footprint as StoryGridItem: 3:4 cover, two-line title, one meta line.
export function StoryCardSkeleton() {
  return (
    <div aria-hidden className="min-w-0">
      <Skeleton className="aspect-[3/4] w-full rounded-xl" />
      <Skeleton className="mt-2 h-3.5 w-11/12" />
      <Skeleton className="mt-1.5 h-3 w-2/3" />
    </div>
  )
}

// Same footprint as StoryListItem: a card with a 96x128 cover and four text lines.
export function StoryRowSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 rounded-2xl border border-line bg-sf p-3 shadow-3">
      <Skeleton className="h-32 w-24 flex-none rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </div>
    </div>
  )
}

// Same footprint as a comment: 34px avatar, name line and two body lines.
export function CommentSkeleton() {
  return (
    <div aria-hidden className="flex gap-2.5 py-3">
      <Skeleton className="size-[34px] flex-none rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  )
}
