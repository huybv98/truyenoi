/* eslint-disable @next/next/no-img-element -- images are unoptimized by project rule */
import { initials } from '@truyenoi/api/format'
import { cn } from '@/lib/utils'

// The user's picture when they have one (uploaded or Google), else their initials. Decorative: the name is always shown beside it.
export function UserAvatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  if (url) return <img src={url} alt="" aria-hidden width={256} height={256} loading="lazy" className={cn('flex-none rounded-full bg-sf2 object-cover', className)} />
  return <div aria-hidden className={cn('flex flex-none items-center justify-center rounded-full bg-sf2 font-bold text-mu', className)}>{initials(name)}</div>
}
