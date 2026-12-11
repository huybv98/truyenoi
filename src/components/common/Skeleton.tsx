import { cn } from '@/lib/utils'

// Decorative placeholder; the page-level loading wrapper carries the status role.
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-sf2', className)} />
}
