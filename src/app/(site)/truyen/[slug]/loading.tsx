import { Skeleton } from '@/components/common/Skeleton'

export default function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="container-page flex flex-col gap-4 py-4">
      <div className="flex gap-4">
        <Skeleton className="h-40 w-28 flex-none" />
        <div className="flex-1 space-y-3"><Skeleton className="h-6 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>
      </div>
      <Skeleton className="h-24 w-full" />
    </div>
  )
}
