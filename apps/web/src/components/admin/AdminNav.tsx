import Link from 'next/link'
import { cn } from '@/lib/utils'

const ITEMS = [
  ['/quan-tri', 'Tổng quan'],
  ['/quan-tri/truyen', 'Truyện'],
  ['/quan-tri/the-loai', 'Thể loại'],
  ['/quan-tri/thong-ke', 'Thống kê'],
] as const

const ITEM = 'inline-flex min-h-11 items-center rounded-full px-3.5 text-body font-semibold focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11'

// Admin-only screens; a mod sees just the /quan-tri queues, so the page leaves this out for them.
export function AdminNav({ current }: { current: (typeof ITEMS)[number][0] }) {
  return (
    <nav aria-label="Khu quản trị" className="flex flex-wrap gap-1.5 pt-3.5">
      {ITEMS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}
          className={cn(ITEM, href === current ? 'bg-acs text-ac' : 'text-mu hover:text-fg')}>{label}</Link>
      ))}
    </nav>
  )
}
