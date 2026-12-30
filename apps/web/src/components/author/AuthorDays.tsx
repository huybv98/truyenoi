import { DailyTable } from '@/components/stats/DailyTable'

// Reads come first, so a phone shows them without scrolling the table sideways.
const COLUMNS = [['views', 'Lượt đọc'], ['follows', 'Theo dõi mới'], ['chapters', 'Chương đăng'], ['comments', 'Bình luận'], ['reviews', 'Đánh giá']] as const

// The heading and day table both author statistics pages open with.
export function AuthorDays({ days }: { days: ({ day: string } & Record<(typeof COLUMNS)[number][0], number>)[] }) {
  return (
    <>
      <h1 className="pt-2 text-xl font-extrabold tracking-tight md:text-2xl">Thống kê</h1>
      <p className="pt-1 text-body text-mu">{days.length} ngày gần nhất theo giờ Việt Nam, mới nhất ở trên.</p>
      <DailyTable days={days} columns={COLUMNS} />
      <p className="pt-2 text-xs text-mu">Mỗi lần mở một chương tính một lượt đọc, kể cả mở lại và chương sau được tải sẵn. Theo dõi mới không gồm người đã bỏ theo dõi.</p>
    </>
  )
}
