import Link from 'next/link'
import { Button } from '@/components/ui/button'

// Previous/next links for one table on an admin page. Each table owns one query parameter, so paging one table keeps the
// others (and filters such as q) where they are; page 1 drops the parameter for a clean URL.
export function QueuePager({ label, param, page, total, pageSize, params, path = '/quan-tri' }: {
  label: string; param: string; page: number; total: number; pageSize: number; params: Record<string, string>; path?: string
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  const href = (p: number) => {
    const q = new URLSearchParams(params)
    if (p > 1) q.set(param, String(p)); else q.delete(param)
    const s = q.toString()
    return s ? `${path}?${s}` : path
  }
  return (
    <nav aria-label={label} className="flex items-center justify-between pt-3 text-body">
      {page > 1 ? <Button asChild variant="outline" size="sm"><Link href={href(page - 1)}>Trước</Link></Button> : <span />}
      <span className="text-mu">Trang {page} / {pages}</span>
      {page < pages ? <Button asChild variant="outline" size="sm"><Link href={href(page + 1)}>Sau</Link></Button> : <span />}
    </nav>
  )
}
