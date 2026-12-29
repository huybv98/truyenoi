'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CHAPTER_REPORT_REASONS } from '@truyenoi/api/chapter-report'
import { ReportForm } from '@/components/common/ReportForm'

// "Báo lỗi chương" in the text, comic and listen views. The owner is told; the report stays open until they close it.
export function ChapterReportForm({ slug, n, isLoggedIn }: { slug: string; n: number; isLoggedIn: boolean }) {
  const next = usePathname()

  if (!isLoggedIn) {
    return <p className="text-body">Đăng nhập để báo lỗi chương. <Link href={`/dang-nhap?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-ac underline focus-visible:outline-2 focus-visible:outline-ac">Đăng nhập</Link></p>
  }
  return (
    <ReportForm
      url={`/api/v1/stories/${slug}/chapters/${n}/reports`} question={`Chương ${n} gặp lỗi gì?`} reasons={CHAPTER_REPORT_REASONS} example="Ví dụ: đoạn 3 lặp lại đoạn 2"
      submitLabel="Gửi báo lỗi" sent={`Đã gửi báo lỗi chương ${n}. Cảm ơn bạn, tác giả sẽ xem và sửa.`}
    />
  )
}
