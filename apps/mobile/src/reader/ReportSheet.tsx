import { CHAPTER_REPORT_REASONS } from '@truyenoi/api/chapter-report'
import { Sheet } from '@/ui/Sheet'
import { useReportForm } from '@/ui/use-report-form'

/** "Báo lỗi chương" of every reader. Give it a new `key` for each opening, so that it starts empty. */
export function ReportSheet({ slug, n, open, onClose }: { slug: string; n: number; open: boolean; onClose: () => void }) {
  const { close, footer, content } = useReportForm({
    path: `/api/v1/stories/${encodeURIComponent(slug)}/chapters/${n}/reports`,
    question: `Chương ${n} gặp lỗi gì?`,
    reasons: CHAPTER_REPORT_REASONS,
    example: 'Ví dụ: đoạn 3 lặp lại đoạn 2',
    submit: 'Gửi báo lỗi',
    thanks: `Đã gửi báo lỗi chương ${n}. Cảm ơn bạn, tác giả sẽ xem và sửa.`,
    onClose,
  })
  return <Sheet open={open} title="Báo lỗi chương" onClose={close} footer={footer}>{content}</Sheet>
}
