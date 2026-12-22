import { Hourglass } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { READ_TOO_FAST } from '@/lib/read-limit'

// The reader and listen pages when the anti-scraping limit is hit (spec 2026-12-19 D1).
export function ReadTooFast({ slug }: { slug: string }) {
  return (
    <div className="grid h-dvh place-items-center bg-bg px-4 text-center text-fg">
      <div className="max-w-sm">
        <Hourglass size={40} aria-hidden className="mx-auto text-mu" />
        <h1 className="mt-3 text-xl font-extrabold">{READ_TOO_FAST}</h1>
        <p className="mt-2 text-body text-mu">Để bảo vệ truyện của tác giả khỏi công cụ sao chép tự động, mỗi tài khoản chỉ mở được một số chương nhất định mỗi phút.</p>
        <Link href={`/truyen/${slug}`} className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-acb px-5 font-bold text-white shadow-btn focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">Về trang truyện</Link>
      </div>
    </div>
  )
}
